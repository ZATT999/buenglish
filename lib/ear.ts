"use client";
// Graba, limpia y evalúa la voz sin salir del equipo. El modelo corre en public/workers/ear.js.
import { useSyncExternalStore } from "react";
import { read, write } from "./device.ts";
import { EAR_MODEL, normalize } from "./ear-model.ts";
import { scoreSpeech } from "./ear-score.ts";
import type { SaidSentence } from "./types.ts";
import { voice } from "./voice.ts";

export type EarSnapshot = {
  /** «ready»: ya está descargado, de esta visita o de otra. Se abre al empezar a grabar. */
  model: "off" | "loading" | "ready" | "error";
  /** 0..1 mientras baja el modelo. En 1 y aún «loading»: ya bajó y se está abriendo. */
  progress: number;
  recording: boolean;
  /** Volumen de lo que entra, 0..1. */
  level: number;
  seconds: number;
  /** Preparando la grabación o evaluándola. */
  busy: boolean;
  /** Mensaje en español listo para mostrar. */
  error: string | null;
};
export type Recording = {
  /** Para reproducir y para enviar a Whisper. */
  wav: Blob;
  /** 16 kHz, un canal, sin los silencios de los extremos y con volumen parejo. */
  samples: Float32Array;
  seconds: number;
  /** Se puede evaluar, pero quedó mal grabada: aviso en español. */
  warning?: string;
};
/** Al llegar aquí se suelta el micrófono solo; lo grabado espera a `ear.stop()`. */
export const MAX_SECONDS = 30;

const RATE = 16000;
/** Quien para la grabación pulsa al terminar de hablar: sin esta cola se pierde la última consonante. */
const TAIL = 200;
/** Abierto, el modelo ocupa unos 300 MB. Sin uso se suelta, y vuelve de la caché en un par de segundos. */
const IDLE = 5 * 60_000;
const SAVED = "dic:oido";

let snap: EarSnapshot = { model: "off", progress: 0, recording: false, level: 0, seconds: 0, busy: false, error: null };
const server = snap;
const subs = new Set<() => void>();
const set = (p: Partial<EarSnapshot>) => { snap = { ...snap, ...p }; subs.forEach((f) => f()); };
let looked = false;
async function look() {
  if (looked) return;
  looked = true;
  if (read(SAVED) === EAR_MODEL.url && (await globalThis.caches?.has("oido").catch(() => false)) && snap.model === "off") set({ model: "ready" });
}
const subscribe = (f: () => void) => {
  subs.add(f);
  void look();
  return () => void subs.delete(f);
};
export function useEar(): EarSnapshot {
  return useSyncExternalStore(subscribe, () => snap, () => server);
}
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** Error con un mensaje que la persona puede leer. */
class Told extends Error {}
export const tell = (e: unknown, other: string) => (e instanceof Told ? e.message : (console.error(e), other));

// ---------- Micrófono ----------
// Muestras crudas con un AudioWorklet: MediaRecorder las comprime y Brave altera las que se leen de un AudioBuffer.
const MIC = `registerProcessor("mic", class extends AudioWorkletProcessor {
  b = new Float32Array(2048); n = 0;
  process([[x]]) {
    for (const v of x ?? []) { this.b[this.n++] = v; if (this.n === 2048) { this.port.postMessage(this.b); this.n = 0; } }
    return true;
  }
})`;
export type Mic = { rate: number; stream?: MediaStream; ctx?: AudioContext };
type Take = Mic & { chunks: Float32Array[]; length: number };
let take: Take | null = null;
/** «Practicar» está grabando. */
export const recording = () => take !== null;
export const LOST = "El micrófono se desconectó. Vuelve a intentarlo.";

/** Apaga el micrófono: es lo que quita el indicador del navegador. */
export function release(t: Mic) {
  t.stream?.getTracks().forEach((k) => k.stop());
  if (t.ctx && t.ctx.state !== "closed") void t.ctx.close();
}
/** Con la página oculta nadie ve que el micrófono sigue abierto. */
function away() {
  if (!document.hidden || !take) return;
  ear.cancel();
  set({ error: "La grabación se detuvo porque saliste de la página. Vuelve a intentarlo." });
}
export function micError(e: unknown): string {
  const { name, message } = e as DOMException;
  if (name === "SecurityError") return "El micrófono solo funciona en páginas seguras: abre esta con https.";
  if (name === "NotAllowedError" && /system/i.test(message)) return "Tu equipo no deja que el navegador use el micrófono. Actívalo en los ajustes de privacidad del sistema.";
  if (name === "NotAllowedError") return "No hay permiso para usar el micrófono. Toca el icono que está junto a la dirección de la página, permítelo y vuelve a intentarlo.";
  if (name === "NotFoundError") return "No encontramos ningún micrófono. Conecta uno y vuelve a intentarlo.";
  if (name === "NotReadableError" || name === "AbortError") return "Otro programa está usando el micrófono. Ciérralo (una videollamada, por ejemplo) y vuelve a intentarlo.";
  return tell(e, "No se pudo abrir el micrófono. Vuelve a intentarlo.");
}
/** Volumen de un trozo, 0..1. Sube de golpe y baja despacio. */
export const levelOf = (x: Float32Array, last: number) => Math.max(0, Math.min(1, (10 * Math.log10(x.reduce((s, v) => s + v * v, 0) / x.length + 1e-9) + 60) / 50), last * 0.8);
/** `live`: aún interesa. `hear`: cada trozo, de unos 40 ms. `lost`: se desconectó. */
export async function openMic(t: Mic, live: () => boolean, hear: (x: Float32Array) => void, lost: () => void) {
  if (!navigator.mediaDevices?.getUserMedia) throw new DOMException("", "SecurityError");
  // Sin limpieza de ruido ni eco: borran justo los sonidos suaves (th, s, f) que hay que evaluar.
  t.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, noiseSuppression: false, echoCancellation: false, autoGainControl: false } });
  if (!live()) return;
  // Se crea después del permiso: al abrir el micrófono puede cambiar la frecuencia del equipo (pasa con audífonos Bluetooth).
  const ctx = (t.ctx = new AudioContext());
  t.rate = ctx.sampleRate;
  const url = URL.createObjectURL(new Blob([MIC], { type: "text/javascript" }));
  await ctx.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url));
  if (!live()) return;
  const node = new AudioWorkletNode(ctx, "mic", { channelCount: 1, channelCountMode: "explicit" });
  const first = new Promise<boolean>((ok) => {
    node.port.onmessage = ({ data }: { data: Float32Array }) => { hear(data); ok(true); };
  });
  t.stream.getAudioTracks()[0].onended = () => { if (live()) lost(); };
  ctx.createMediaStreamSource(t.stream).connect(node).connect(ctx.destination); // el nodo no emite nada: conectarlo hace que corra en todos los navegadores
  void ctx.resume();
  if (!(await Promise.race([first, sleep(4000)]))) throw new Told("El micrófono no responde. Revisa que esté encendido y vuelve a intentarlo.");
}

// ---------- De lo grabado a lo que se evalúa ----------
/** El filtro de cada frecuencia: en vivo se usa 23 veces por segundo, y hacerlo cada vez se llevaría un 10 % del procesador. */
const banks = new Map<number, Float32Array[]>();
/** A 16 kHz con filtro propio, igual en todos los navegadores: Chrome y Brave no filtran al bajar la frecuencia y los agudos de «s», «sh» y «f» caen encima de la voz. */
export function resample(x: Float32Array, from: number): Float32Array {
  if (from === RATE) return x;
  const cut = Math.min(1, RATE / from) * 0.94, half = Math.ceil(24 / cut);
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  // Las posiciones se repiten cada tantas muestras: basta un filtro por cada una
  const bank = banks.get(from) ?? Array.from({ length: RATE / gcd(from, RATE) }, (_, p) => {
    const frac = ((p * from) % RATE) / RATE;
    const h = Float32Array.from({ length: 2 * half }, (_, k) => {
      const t = k - half + 1 - frac, a = Math.PI * t;
      return (t ? Math.sin(a * cut) / (a * cut) : 1) * (0.42 + 0.5 * Math.cos(a / half) + 0.08 * Math.cos((2 * a) / half));
    });
    const sum = h.reduce((s, v) => s + v, 0);
    return h.map((v) => v / sum);
  });
  banks.set(from, bank);
  const pad = new Float32Array(x.length + 2 * half), y = new Float32Array(Math.floor((x.length * RATE) / from));
  pad.set(x, half);
  for (let i = 0; i < y.length; i++) {
    const h = bank[i % bank.length], at = Math.floor((i * from) / RATE) + 1;
    let s = 0;
    for (let k = 0; k < h.length; k++) s += pad[at + k] * h[k];
    y[i] = s;
  }
  return y;
}

const peakOf = (x: Float32Array) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

/** Quita los silencios de los extremos, empareja el volumen y avisa si no quedó bien. Sin nada que evaluar, lanza el motivo. */
export function clean(raw: Float32Array, rate: number): Recording {
  if (raw.length < rate / 2) throw new Told("La grabación quedó muy corta. Pulsa, di la frase completa y vuelve a pulsar.");
  const y = resample(raw, rate), offset = y.reduce((s, v) => s + v, 0) / y.length; // algunos micrófonos traen un desfase fijo
  const x = y.map((v) => v - offset), n = RATE / 100;
  // Volumen de cada 10 ms, tal cual y realzando los agudos: en uno de los dos asoma hasta una consonante suave
  const tracks = [0, 0.95].map((k) => {
    const db: number[] = [];
    for (let i = 1; i + n <= x.length; i += n) {
      let e = 0;
      for (let j = i; j < i + n; j++) e += (x[j] - k * x[j - 1]) ** 2;
      db.push(10 * Math.log10(e / n + 1e-12));
    }
    // La mediana de 5 borra los golpes cortos: el clic con que se para la grabación no es voz
    const calm = db.map((_, i) => db.slice(Math.max(0, i - 2), i + 3).sort((a, b) => a - b)).map((w) => w[w.length >> 1]);
    const sorted = [...calm].sort((a, b) => a - b), noise = sorted[Math.floor(calm.length * 0.1)], top = sorted[Math.floor(calm.length * 0.95)];
    return { calm, over: top - noise, least: Math.max(noise + 5, top - 40) };
  });
  const over = Math.max(...tracks.map((t) => t.over)), noisy = over < 20; // por debajo de 20 el modelo empieza a equivocarse; con solo ruido no pasa de 9
  const spoken = tracks[0].calm.map((_, i) => tracks.some((t) => t.calm[i] > t.least));
  if (over < 9 || spoken.filter(Boolean).length < 8) throw new Told("No se oyó nada. Revisa que el micrófono esté encendido y habla más cerca.");
  // Margen amplio: la «th» o la «f» con que empieza o termina una palabra apenas se distingue del silencio
  const margin = (noisy ? 0.8 : 0.3) * RATE;
  const from = Math.max(0, spoken.indexOf(true) * n - margin), to = Math.min(x.length, (spoken.lastIndexOf(true) + 1) * n + margin);
  const cut = x.subarray(from, to), gain = Math.min(30, 0.9 / peakOf(cut));
  const samples = cut.map((v) => v * gain);
  // Saturada: muchas muestras aplastadas contra el mismo tope
  const loud = raw.subarray((from * rate) / RATE, (to * rate) / RATE), limit = peakOf(loud) * 0.985;
  const flat = loud.reduce((k, v) => k + +(Math.abs(v) > limit), 0) / loud.length;
  const warning = flat > 0.03 ? "El sonido quedó saturado: aléjate un poco del micrófono y vuelve a grabar."
    : noisy ? "Se oye muy bajito o con mucho ruido: acércate al micrófono para que la evaluación sea justa." : undefined;
  return { wav: toWav(samples), samples, seconds: samples.length / RATE, warning };
}

function toWav(x: Float32Array): Blob {
  const v = new DataView(new ArrayBuffer(44 + x.length * 2));
  const text = (at: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(at + i, s.charCodeAt(i)); };
  text(0, "RIFF"); v.setUint32(4, 36 + x.length * 2, true); text(8, "WAVEfmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); // PCM, un canal
  v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  text(36, "data"); v.setUint32(40, x.length * 2, true);
  x.forEach((s, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 32767, true));
  return new Blob([v], { type: "audio/wav" });
}

// ---------- Modelo ----------
type Reply = { progress?: number; ready?: string; saved?: boolean; logits?: Float32Array; frames?: number; error?: string };
let opened: Promise<Worker> | undefined;
let close = () => {};
let waiting: { ok: (r: Reply) => void; no: (e: Error) => void }[] = []; // el worker responde en orden
let idle: ReturnType<typeof setTimeout> | undefined;

export function openModel(): Promise<Worker> {
  return (opened ??= new Promise<Worker>((ok, no) => {
    const w = new Worker("/workers/ear.js", { type: "module" });
    if (snap.model !== "ready") set({ model: "loading", progress: 0, error: null });
    close = () => { w.terminate(); clearTimeout(idle); opened = undefined; };
    const fail = (why: string) => {
      close(); // el siguiente intento empieza de cero, con lo ya descargado
      const e = why !== "red" ? new Error(why) : new Told("Se cortó la descarga. Revisa tu conexión y vuelve a intentarlo: sigue donde iba.");
      no(e);
      waiting.forEach((p) => p.no(e));
      waiting = [];
    };
    w.onerror = (e) => fail(e.message || "red");
    w.onmessage = ({ data }: { data: Reply }) => {
      if (data.progress !== undefined) set({ model: "loading", progress: data.progress });
      else if (data.ready) {
        if (data.saved) write(SAVED, EAR_MODEL.url);
        ok(w);
      } else if (data.error) fail(data.error);
      else waiting.shift()?.ok(data);
    };
    w.postMessage({ url: EAR_MODEL.url, bytes: EAR_MODEL.bytes });
  }).then(
    (w) => { set({ model: "ready", progress: 1 }); rest(); return w; },
    (e) => {
      opened = undefined;
      set({ model: "error", error: tell(e, "Este navegador no pudo abrir el evaluador de pronunciación. Cierra otras pestañas para liberar memoria o prueba con la última versión de Chrome, Brave, Edge o Firefox.") });
      throw new Told(snap.error!);
    },
  ));
}
function rest() {
  clearTimeout(idle);
  // Sin conexión o sin copia guardada no se suelta: puede que no se pueda volver a abrir
  idle = setTimeout(() => (navigator.onLine && read(SAVED) && !waiting.length ? close() : rest()), IDLE);
}
export async function listen(samples: Float32Array): Promise<Reply> {
  const w = await openModel();
  try {
    return await new Promise<Reply>((ok, no) => {
      waiting.push({ ok, no });
      w.postMessage({ samples }, [samples.buffer]);
    });
  } finally {
    if (opened) rest();
  }
}

// ---------- Reproducir ----------
let player: AudioContext | undefined, sounding: { node: AudioBufferSourceNode; gain: GainNode } | undefined;
function hush() {
  if (!sounding || !player) return;
  sounding.gain.gain.setTargetAtTime(0, player.currentTime, 0.008); // bajar de golpe suena a chasquido
  sounding.node.stop(player.currentTime + 0.05);
  sounding = undefined;
}

let jobs = 0;
export const ear = {
  /** Descarga el modelo y lo abre. No lanza: si falla queda en `model` y `error`. */
  async prepare(): Promise<void> {
    await openModel().catch(() => {}); // el motivo ya quedó en `error`
  },
  /** Pide el micrófono y empieza. Se resuelve cuando ya está grabando; si no se pudo, el motivo queda en `error`. */
  async start(): Promise<void> {
    ear.cancel();
    voice.stop();
    const t: Take = (take = { chunks: [], length: 0, rate: 0 });
    set({ error: null });
    document.addEventListener("visibilitychange", away); // repetirlo no lo duplica
    if (snap.model === "ready") void ear.prepare(); // si se soltó por falta de uso, vuelve mientras se habla
    try {
      await openMic(t, () => take === t, (data) => {
        t.chunks.push(data);
        t.length += data.length;
        if (take !== t) return;
        const seconds = Math.min(MAX_SECONDS, t.length / t.rate), full = seconds === MAX_SECONDS;
        if (full) release(t);
        set({ recording: true, seconds, level: full ? 0 : levelOf(data, snap.level) });
      }, () => { ear.cancel(); set({ error: LOST }); });
    } catch (e) {
      if (take === t) { ear.cancel(); set({ error: micError(e) }); }
    }
    if (take !== t) release(t); // se canceló mientras se abría
  },
  /** Termina y entrega la grabación lista. Lanza (y deja en `error`) el motivo si no hay nada que evaluar. */
  async stop(): Promise<Recording> {
    const t = take;
    if (!t?.length) { ear.cancel(); throw new Told("No hay ninguna grabación en curso."); }
    take = null;
    set({ recording: false, level: 0, busy: ++jobs > 0 });
    try {
      if (t.ctx?.state === "running") await sleep(TAIL);
      release(t);
      const raw = new Float32Array(t.length);
      t.chunks.reduce((at, c) => (raw.set(c, at), at + c.length), 0);
      return clean(raw, t.rate);
    } catch (e) {
      set({ error: tell(e, "No se pudo procesar la grabación. Vuelve a intentarlo.") });
      throw e;
    } finally {
      set({ busy: --jobs > 0 });
    }
  },
  /** Descarta lo que se esté grabando, suelta el micrófono y calla la reproducción. */
  cancel(): void {
    hush();
    if (take) release(take);
    take = null;
    if (snap.recording || snap.seconds) set({ recording: false, level: 0, seconds: 0 });
  },
  async score(rec: Recording, sentence: SaidSentence): Promise<ReturnType<typeof scoreSpeech>> {
    set({ busy: ++jobs > 0, error: null });
    try {
      const { logits, frames } = await listen(normalize(rec.samples));
      return scoreSpeech({ logits: logits!, frames: frames!, vocab: EAR_MODEL.vocab, secondsPerFrame: EAR_MODEL.secondsPerFrame, words: sentence.words });
    } catch (e) {
      if (snap.model !== "error") set({ error: tell(e, "No se pudo evaluar la grabación. Vuelve a intentarlo.") });
      throw e;
    } finally {
      set({ busy: --jobs > 0 });
    }
  },
  /** Reproduce la grabación o un tramo (segundos), con entrada y salida suaves y 50 ms de más a cada lado: justo en el borde se pierde el arranque de la palabra. */
  play(rec: Pick<Recording, "samples" | "seconds">, from = 0, to = rec.seconds): void {
    hush();
    voice.stop();
    player ??= new AudioContext({ sampleRate: RATE });
    void player.resume();
    const x = rec.samples.slice(Math.max(0, Math.round((from - 0.05) * RATE)), Math.round((to + 0.05) * RATE)), fade = Math.min(RATE / 125, x.length / 2);
    if (!x.length) return;
    for (let i = 0; i < fade; i++) { x[i] *= i / fade; x[x.length - 1 - i] *= i / fade; }
    const buffer = player.createBuffer(1, x.length, RATE);
    buffer.copyToChannel(x, 0);
    const node = new AudioBufferSourceNode(player, { buffer }), gain = new GainNode(player);
    node.connect(gain).connect(player.destination);
    // Sin suspenderlo, el equipo de sonido queda encendido; de inmediato, se come el final
    node.onended = () => setTimeout(() => { if (!sounding || sounding.node === node) void player!.suspend(); }, 500);
    node.start();
    sounding = { node, gain };
  },
};
