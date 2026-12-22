// Graba la voz de los textos de la biblioteca, para que el celular no tenga que generarla.
//   node scripts/grabar.ts            graba lo que falte y arma public/audio (la primera vez, un par de horas)
//   node scripts/grabar.ts --revisar  solo dice qué falta
// Lo grabado queda en ~/.cache/buenglish-voz: si se interrumpe, sigue donde iba, y al cambiar un texto solo se graba lo nuevo. Necesita ffmpeg con libmp3lame.
import { fork, spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir, setPriority } from "node:os";
import { join } from "node:path";
import { clipId, inBreaths, sounds, type Breath } from "../lib/breaths.ts";
import { lessonOf } from "../lib/lesson.ts";
import type { Reading } from "../lib/reading.ts";
import { READINGS } from "../lib/readings.ts";
import { brief, tapeOf } from "../lib/recorded.ts";
import { sayText } from "../lib/say.ts";
import type { Part } from "../lib/voice.ts";
import { plan, REPO, trim, VOICES } from "../public/workers/voice-kit.js";

const ROOT = join(import.meta.dirname, ".."), OUT = join(ROOT, "public/audio"), CACHE = join(homedir(), ".cache/buenglish-voz"), CLIPS = join(CACHE, "clips");
const WASM = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/ort-wasm-simd-threaded.wasm";
const AT_ONCE = +(process.env.A_LA_VEZ ?? 6); // cada uno ocupa unos 600 MB
/** Una frase que sale en tantos textos va en el archivo común. */
const SHARED = 5;
const FORMAT = "mp3-32k-1"; // si cambia cómo se guarda, se graba otra vez

type Clip = { file: string; ipa: string; accent: "us" | "es"; slow: boolean };
const fileOf = (name: string) => join(CLIPS, `${name}.mp3`);

/** Todo lo que puede sonar de un texto, con su nombre: la clase entera y sus renglones, normales y despacio. */
async function clipsOf(reading: Reading): Promise<Map<string, Clip>> {
  const lines = reading.stanzas.flatMap((s) => s.lines), said = [];
  for (const l of lines) said.push((await sayText(l.en, "us")).flatMap((s) => s.words));
  const cut = (parts: Omit<Part, "key">[]) => inBreaths(parts.map((p) => ({ key: "", ...p })), "us", false), out = new Map<string, Clip>();
  const add = async (b: Breath, as = b) => {
    const id = brief(clipId(as)), ipa = await sounds(b);
    if (ipa && !out.has(id)) out.set(id, { file: brief([FORMAT, b.as, b.slow, ipa].join("|")), ipa, accent: b.as as Clip["accent"], slow: b.slow });
  };
  const steps = lessonOf(reading, said);
  for (const b of cut(steps.flatMap((s) => s.say).map(({ lang, ...x }) => ({ ...x, ...(lang === "es" && { lang }) })))) await add(b);
  // En «Leer» el renglón se pide sin sus sonidos: es la misma grabación, salvo que se diga en varios trozos
  const whole = steps.find((s) => s.kind === "all")!.say.filter((s) => s.lang === "en");
  for (const [i, { en }] of lines.entries()) {
    const plain = cut([{ text: en }]), [same] = cut([{ text: en, ipa: whole[i].ipa }]);
    for (const b of plain) await add(plain.length === 1 && whole[i].ipa ? same : b, b);
    for (const b of cut([{ text: en, slow: true }])) await add(b);
  }
  return out;
}

const get = async (url: string, name: string) => {
  const path = join(CACHE, name);
  if (!existsSync(path)) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    writeFileSync(`${path}.tmp`, new Uint8Array(await r.arrayBuffer()));
    renameSync(`${path}.tmp`, path);
  }
  return new Uint8Array(readFileSync(path));
};
const MODEL = [["onnx/model_quantized.onnx", "modelo.onnx"], ["tokenizer.json", "letras.json"], [`voices/${VOICES.us}.bin`, "us.bin"], [`voices/${VOICES.es}.bin`, "es.bin"]].map(([a, b]) => [REPO + a, b]);

/** Un proceso que graba: pide un trozo, lo dice, lo guarda y pide otro. */
async function work() {
  setPriority(19); // que el equipo se pueda seguir usando
  const { env, InferenceSession, Tensor } = await import("../public/vendor/ort.wasm.bundle.min.mjs" as string);
  env.wasm.wasmBinary = await get(WASM, "ort.wasm");
  env.wasm.numThreads = 1;
  const [model, letters, us, es] = await Promise.all(MODEL.map(([url, name]) => get(url, name)));
  const vocab = JSON.parse(new TextDecoder().decode(letters)).model.vocab, styles = { us: new Float32Array(us.buffer), es: new Float32Array(es.buffer) };
  const session = await InferenceSession.create(model, { executionProviders: ["wasm"], logSeverityLevel: 3 });
  process.on("message", async ({ file, ipa, accent, slow }: Clip) => {
    try {
      const { ids, row, speed } = plan(vocab, ipa, accent, slow);
      const { waveform } = await session.run({ input_ids: new Tensor("int64", ids, [1, ids.length]), style: new Tensor("float32", styles[accent].slice(row, row + 256), [1, 256]), speed: new Tensor("float32", [speed], [1]) });
      const pcm: Float32Array = trim(waveform.data, accent), path = fileOf(file);
      await new Promise<void>((ok, no) => {
        const f = spawn("ffmpeg", ["-v", "error", "-y", "-f", "f32le", "-ar", "24000", "-ac", "1", "-i", "-", "-c:a", "libmp3lame", "-b:a", "32k", "-map_metadata", "-1", "-id3v2_version", "0", "-f", "mp3", `${path}.tmp`], { stdio: ["pipe", "inherit", "inherit"] });
        f.on("error", no).on("close", (code) => (code ? no(new Error(`ffmpeg ${code}`)) : ok()));
        f.stdin.end(Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength));
      });
      renameSync(`${path}.tmp`, path);
      process.send!({ seconds: pcm.length / 24000 });
    } catch (e) {
      process.send!({ error: `${ipa}: ${e}` });
    }
  });
  process.send!({ ready: true });
}

function record(todo: Clip[]) {
  const began = Date.now();
  let next = 0, done = 0, seconds = 0, failed = 0;
  return Promise.all(Array.from({ length: Math.min(AT_ONCE, todo.length) }, () => new Promise<void>((ok, no) => {
    const w = fork(import.meta.filename, ["--obrero"]);
    w.on("message", (m: { seconds?: number; error?: string }) => {
      if (m.error) { failed++; console.error("  falló", m.error); }
      if (m.seconds) { seconds += m.seconds; if (++done % 100 === 0) { const min = (Date.now() - began) / 60000; console.log(`${done} de ${todo.length} · ${(seconds / 60).toFixed(0)} min de voz en ${min.toFixed(0)} min · faltan ~${((min / done) * (todo.length - done)).toFixed(0)} min`); } }
      if (next < todo.length) w.send(todo[next++]);
      else w.disconnect(), ok();
    });
    w.on("error", no).on("exit", (code) => { if (code) no(new Error(`un proceso terminó con ${code}`)); });
  }))).then(() => { if (failed) throw new Error(`fallaron ${failed}: vuelve a correrlo`); });
}

/** Índice y MP3 en un solo archivo, con un nombre que cambia si cambia lo que lleva. */
function pack(clips: [id: string, clip: Clip][]): string {
  const index: Record<string, [number, number]> = {}, at = new Map<string, [number, number]>(), parts: Buffer[] = [];
  let size = 0;
  for (const [id, { file }] of clips) {
    if (!at.has(file)) { const b = readFileSync(fileOf(file)); at.set(file, [size, b.length]); parts.push(b); size += b.length; }
    index[id] = at.get(file)!;
  }
  const head = Buffer.from(JSON.stringify(index)), long = Buffer.alloc(4), name = brief(clips.map(([id, { file }]) => id + file).join());
  long.writeUInt32LE(head.length);
  writeFileSync(join(OUT, `${name}.bin`), Buffer.concat([long, head, ...parts]));
  return name;
}

async function main() {
  mkdirSync(CLIPS, { recursive: true });
  const library = JSON.parse(readFileSync(join(ROOT, "data/lecturas.json"), "utf8")) as { reading: Reading }[];
  const texts = [...READINGS, ...library].slice(0, +(process.env.TEXTOS ?? Infinity)).map((t) => t.reading), all: Map<string, Clip>[] = [];
  for (const t of texts) all.push(await clipsOf(t));
  const wanted = new Map(all.flatMap((m) => [...m.values()].map((c) => [c.file, c])));
  const todo = [...wanted.values()].filter((c) => !existsSync(fileOf(c.file)));
  console.log(`${texts.length} textos, ${wanted.size} trozos; faltan ${todo.length}`);
  if (process.argv.includes("--revisar")) return;
  await Promise.all([...MODEL, [WASM, "ort.wasm"]].map(([url, name]) => get(url, name)));
  await record(todo);

  mkdirSync(OUT, { recursive: true });
  const times = new Map<string, number>();
  for (const m of all) for (const id of m.keys()) times.set(id, (times.get(id) ?? 0) + 1);
  const common = new Map(all.flatMap((m) => [...m].filter(([id]) => times.get(id)! >= SHARED))), guide = pack([...common]);
  const tapes = Object.fromEntries(texts.map((t, i) => [tapeOf(t), pack([...all[i]].filter(([id]) => !common.has(id)))]));
  writeFileSync(join(ROOT, "lib/recorded-list.ts"), `// Lo escribe scripts/grabar.ts: qué textos tienen su voz grabada y en qué archivo de public/audio.
export const GUIDE = "${guide}";
export const TAPES: Record<string, string> = {
${Object.entries(tapes).map(([k, v]) => `  "${k}": "${v}",`).join("\n")}
};
`);
  const used = new Set([guide, ...Object.values(tapes)].map((n) => `${n}.bin`));
  for (const f of readdirSync(OUT)) if (f.endsWith(".bin") && !used.has(f)) rmSync(join(OUT, f));
  console.log("Listo:", used.size, "archivos");
}

await (process.argv.includes("--obrero") ? work() : main());
