// Oído de la página: corre el modelo de sonidos con ONNX Runtime Web, fuera del hilo principal.
// Con WebGPU una frase de 4 s tarda unos 50 ms. Con WebAssembly, unos 2,4 s; si la página está aislada (COOP + COEP) usa 4 hilos y baja a 0,8 s.
const CDN = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/";
const PART = 8 << 20; // por trozos de 8 MB: lo ya bajado sobrevive a un corte y a cerrar la página
const HOP = 320, FIELD = 400; // muestras que avanza y que mira el modelo en cada cuadro de 20 ms
let ort, session, device, model;
let saved = true;

/** Baja lo que falta de un trozo. Si la red se corta o se queda quieta, sigue donde iba. */
async function pull(url, from, out, report) {
  for (let got = 0, fails = 0; got < out.length; ) {
    const ctl = new AbortController();
    let quiet = setTimeout(() => ctl.abort(), 10000);
    try {
      const r = await fetch(url, { signal: ctl.signal, cache: "no-store", headers: { Range: `bytes=${from + got}-${from + out.length - 1}` } });
      if (r.status !== 206) throw new Error("HTTP " + r.status);
      for (const reader = r.body.getReader(); ; ) {
        const { done, value } = await reader.read();
        if (done) break;
        clearTimeout(quiet);
        quiet = setTimeout(() => ctl.abort(), 10000);
        out.set(value, got);
        got += value.length;
        fails = 0;
        report(value.length);
      }
      if (got < out.length) throw new Error("respuesta incompleta");
    } catch {
      if (++fails >= (navigator.onLine ? 6 : 3)) throw new Error("red"); // sin conexión se rinde pronto: lo bajado queda guardado
      await new Promise((ok) => setTimeout(ok, 500 * 2 ** fails));
    } finally {
      clearTimeout(quiet);
    }
  }
}

async function download({ url: path, bytes }) {
  const url = new URL(path, location).href, all = new Uint8Array(bytes), cache = await self.caches?.open("oido").catch(() => undefined);
  for (const old of (await cache?.keys()) ?? []) if (!old.url.startsWith(url)) await cache.delete(old);
  let loaded = 0, shown = 0, next = 0;
  const report = (n) => {
    const percent = Math.floor(((loaded += n) / bytes) * 100);
    if (percent > shown) postMessage({ progress: (shown = percent) / 100 });
  };
  const lane = async () => {
    while (next < bytes) {
      const from = next, out = all.subarray(from, (next += PART)), key = `${url}?desde=${from}`;
      const old = await cache?.match(key).then((r) => r?.arrayBuffer());
      if (old?.byteLength === out.length) {
        out.set(new Uint8Array(old));
        loaded += out.length; // solo se anuncia lo que de verdad se descarga
        continue;
      }
      await pull(url, from, out, report);
      // Sin espacio o en modo privado se usa igual, solo que no queda guardado
      if (!(await cache?.put(key, new Response(out)).then(() => true, () => false))) saved = false;
    }
  };
  await Promise.all([lane(), lane()]);
  return all;
}

async function build(ep, bytes) {
  await session?.release().catch(() => {});
  session = await ort.InferenceSession.create(bytes, { executionProviders: [ep], logSeverityLevel: 3 });
  device = ep;
}
async function run(samples) {
  const out = (await session.run({ [session.inputNames[0]]: new ort.Tensor("float32", samples, [1, samples.length]) }))[session.outputNames[0]];
  const logits = await out.getData();
  if (!logits.every(Number.isFinite)) throw new Error("salida inválida");
  return { logits, frames: out.dims[1] };
}
/** Lo largo, por ventanas de 8 s con 1 s de contexto a cada lado: 30 s de una vez ocupan más de 1 GB. */
async function infer(samples) {
  const frames = Math.floor((samples.length - FIELD) / HOP) + 1;
  if (frames <= 600) return run(samples);
  let logits;
  for (let at = 0; at < frames; at += 400) {
    const before = at && 50, keep = Math.min(400, frames - at);
    const part = await run(samples.subarray((at - before) * HOP, (at + keep + 50) * HOP + FIELD - HOP)), wide = part.logits.length / part.frames;
    logits ??= new Float32Array(frames * wide);
    logits.set(part.logits.subarray(before * wide, (before + keep) * wide), at * wide);
  }
  return { logits, frames };
}

async function open(m) {
  model = m;
  const bytes = download(m);
  bytes.catch(() => {}); // se atiende más abajo, al usarlos
  const adapter = "Suspending" in WebAssembly && (await navigator.gpu?.requestAdapter().catch(() => null));
  const gpu = adapter && !adapter.info?.isFallbackAdapter && adapter.features.has("shader-f16"); // los pesos vienen en media precisión
  ort = await import(`/vendor/ort.${gpu ? "jspi" : "wasm"}.bundle.min.mjs`);
  if (self.crossOriginIsolated) ort.env.wasm.numThreads = Math.min(4, Math.max(2, navigator.hardwareConcurrency - 1)); // Brave dice menos núcleos de los que hay
  ort.env.wasm.wasmPaths = { wasm: `${CDN}ort-wasm-simd-threaded${gpu ? ".jspi" : ""}.wasm` };
  if (gpu) {
    try {
      await build("webgpu", await bytes);
      const probe = Float32Array.from({ length: 32000 }, (_, i) => Math.sin((i * i) / 9e5)); // 2 s
      await infer(probe); // la primera vez compila los programas de la GPU
      const t = performance.now();
      await infer(probe);
      if (performance.now() - t < 2000) return;
    } catch {}
  }
  await build("wasm", await bytes);
}

async function listen(samples) {
  try {
    return await infer(samples);
  } catch (e) {
    if (device === "wasm") throw e;
    await build("wasm", await download(model)); // la GPU se perdió (el equipo se suspendió) o devolvió basura
    return infer(samples);
  }
}

let last = Promise.resolve();
onmessage = ({ data }) => {
  last = last.then(async () => {
    if (data.url) {
      await open(data);
      postMessage({ ready: device, saved });
    } else {
      const { logits, frames } = await listen(data.samples);
      postMessage({ logits, frames, device }, [logits.buffer]);
    }
  }).catch((e) => postMessage({ error: String(e?.message ?? e) }));
};
