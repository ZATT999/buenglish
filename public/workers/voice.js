// Voz natural de la página: Kokoro-82M (Apache-2.0) fuera del hilo principal. Recibe sonidos (AFI) y devuelve audio.
// No usa la librería kokoro-js: su ONNX Runtime tarda casi el doble que este y su espeak lee «she read it» en presente.
import { env, InferenceSession, Tensor } from "/vendor/ort.wasm.bundle.min.mjs";

const WASM = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/ort-wasm-simd-threaded.wasm";
const REPO = "https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/1939ad2a8e416c0acfeecc08a694d14ef25f2231/";
// La mejor calificada de cada acento. En español, la que mejor se entendió de tres: la inglesa dice «caro» por «carro» y «cana» por «caña»
const VOICES = { us: "af_heart", uk: "bf_emma", es: "ef_dora" };
const LOUDER = 1.12; // la española viene 1 dB más baja que la inglesa, y al alternarlas se nota
const RATE = 24000;
const PART = 8 << 20; // por trozos de 8 MB: lo ya bajado sobrevive a un corte y a cerrar la página
env.wasm.wasmPaths = { wasm: WASM };
// Con más hilos genera hasta el doble de rápido, y la clase no se queda esperando. Brave dice menos núcleos de los que hay: de 4 no se baja
if (self.crossOriginIsolated) env.wasm.numThreads = Math.min(8, Math.max(4, navigator.hardwareConcurrency / 2 | 0));

// ---------- Descarga ----------
let online = false; // si puede descargar el modelo y las voces en inglés, o solo usar lo que ya está guardado
let saved = true;
let cache;

/** Insiste con esperas cada vez más largas. Sin conexión se rinde pronto: lo bajado queda guardado para seguir después. */
async function retry(task) {
  for (let fails = 0; ; ) {
    try {
      return await task(() => (fails = 0));
    } catch {
      if (++fails >= (navigator.onLine ? 6 : 3)) throw new Error("red");
      await new Promise((ok) => setTimeout(ok, 500 * 2 ** fails));
    }
  }
}

/** Baja un trozo. Si la red se corta, o se queda 20 segundos quieta, sigue donde iba. */
function pull(url, from, out, report) {
  let got = 0;
  return retry(async (alive) => {
    const ctl = new AbortController();
    let quiet;
    const wait = () => {
      clearTimeout(quiet);
      quiet = setTimeout(() => ctl.abort(), 20000);
    };
    wait();
    try {
      const r = await fetch(url, { signal: ctl.signal, cache: "no-store", headers: { Range: `bytes=${from + got}-${from + out.length - 1}` } });
      if (r.status !== 206) throw new Error(`HTTP ${r.status}`);
      for (const reader = r.body.getReader(); got < out.length; ) {
        const { done, value } = await reader.read();
        if (done) throw new Error("respuesta incompleta");
        wait();
        alive();
        out.set(value, got);
        got += value.length;
        report(value.length);
      }
    } finally {
      clearTimeout(quiet);
    }
  });
}

async function file(name, bytes, report = () => {}, may = online) {
  const all = new Uint8Array(bytes);
  for (let from = 0; from < bytes; from += PART) {
    const out = all.subarray(from, from + PART), key = `${REPO}${name}?desde=${from}`;
    const old = await cache?.match(key).then((r) => r?.arrayBuffer());
    if (old?.byteLength === out.length) {
      out.set(new Uint8Array(old));
      report(out.length);
      continue;
    }
    if (!may) throw new Error("falta");
    await pull(REPO + name, from, out, report);
    // Sin espacio se usa igual, solo que no queda guardado
    if (!(await cache?.put(key, new Response(out)).then(() => true, () => false))) saved = false;
  }
  return all;
}
const voice = async (accent, may) => new Float32Array((await file(`voices/${VOICES[accent]}.bin`, 522240, undefined, may)).buffer);

async function open() {
  cache = await self.caches?.open("voz").catch(() => undefined);
  for (const old of (await cache?.keys()) ?? []) if (!old.url.startsWith(REPO)) await cache.delete(old);
  let loaded = 0, shown = 0;
  const report = (n) => {
    const percent = Math.floor(((loaded += n) / 92361116) * 100);
    if (percent > shown) postMessage({ progress: (shown = percent) / 100 });
  };
  const [vocab, us, uk, model] = await Promise.all([
    file("tokenizer.json", 3497),
    voice("us"),
    voice("uk"),
    file("onnx/model_quantized.onnx", 92361116, report),
    // El motor (3 MB) lo guarda la caché normal del navegador; se pide ya para que no espere al modelo
    retry(async () => {
      const r = await fetch(WASM, { signal: AbortSignal.timeout(300000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      await r.arrayBuffer();
    }),
  ]);
  const session = await InferenceSession.create(model, { executionProviders: ["wasm"], logSeverityLevel: 3 });
  postMessage({ ready: true, saved });
  return { session, vocab: JSON.parse(new TextDecoder().decode(vocab)).model.vocab, styles: { us, uk } };
}

// ---------- Audio ----------
/** Del AFI que muestra la página al alfabeto con que se entrenó Kokoro. Sin esto también habla, pero pronuncia peor. */
function adapt(ipa, uk) {
  const p = ipa.replace(/([ˈˌ])([^\saæɑɒɔəɚɛɜɝeiɪoʊuʌ]*)/g, "$2$1").replace(/[ˈˌ](?![aæɑɒɔəɚɛɜɝeiɪoʊuʌ])/g, "") // el acento va pegado a la vocal
    .replace(/aɪ/g, "I").replace(/aʊ/g, "W").replace(/eɪ/g, "A").replace(/ɔɪ/g, "Y").replace(/dʒ/g, "ʤ").replace(/tʃ/g, "ʧ")
    .replace(/əl(?![ˈˌa-zæɑɒɔəɚɛɜɝɪʊʌAIOQWY])/g, "ᵊl").replace(/\.{2,}/g, "…").replace(/[–-]+/g, "—");
  return uk
    ? p.replace(/eə/g, "ɛː").replace(/iə/g, "ɪə").replace(/əʊ/g, "Q").replace(/æ/g, "a")
    : p.replace(/oʊ/g, "O").replace(/ɚ/g, "əɹ").replace(/ɝ|ɜːɹ?/g, "ɜɹ").replace(/ː/g, "").replace(/ɾ/g, "T").replace(/tən(?![ˈˌaæɑɔəɛɜiɪʊuʌAIOWY])/g, "tᵊn");
}

async function say({ session, vocab, styles }, { ipa, accent, slow }) {
  const spanish = accent === "es"; // sus sonidos ya vienen en el alfabeto de Kokoro (lib/say-es.ts)
  if (spanish) styles.es ??= await voice("es", true); // 510 KB que solo se bajan al oír a la guía
  const ids = Array.from(spanish ? ipa : adapt(ipa, accent === "uk"), (c) => vocab[c]).filter(Boolean).slice(0, 510);
  const row = Math.min(ids.length, 509) * 256; // cada voz trae un estilo por cada largo de frase
  const speed = !slow ? 1 : ids.length > 20 ? 0.6 : 0.7; // una palabra suelta, más estirada, se deforma
  const { waveform } = await session.run({
    input_ids: new Tensor("int64", BigInt64Array.from([0, ...ids, 0], BigInt), [1, ids.length + 2]),
    style: new Tensor("float32", styles[accent].slice(row, row + 256), [1, 256]),
    speed: new Tensor("float32", [speed], [1]),
  });
  return trim(waveform.data, spanish ? LOUDER : 1);
}

/** Kokoro deja 0,4 s de silencio en cada extremo: sin ellos suena en cuanto está listo. */
function trim(pcm, gain) {
  const peak = pcm.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  if (!(peak > 0.01 && peak < 2)) throw new Error("audio dañado"); // un modelo roto da ruido a todo volumen
  const loud = (v) => Math.abs(v) > peak / 100;
  const cut = pcm.slice(Math.max(0, pcm.findIndex(loud) - RATE * 0.04), pcm.findLastIndex(loud) + RATE * 0.12), up = Math.min(gain, 0.98 / peak);
  return gain > 1 ? cut.map((v) => v * up) : cut;
}

let engine;
onmessage = async ({ data }) => {
  try {
    if (!data.ipa) {
      online = data.online;
      await (engine = open());
    } else {
      const pcm = await say(await engine, data);
      postMessage({ pcm }, [pcm.buffer]);
    }
  } catch (e) {
    postMessage({ error: String(e?.message ?? e) });
  }
};
