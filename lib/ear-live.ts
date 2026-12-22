"use client";
// El oído en vivo: el micrófono sigue abierto de renglón en renglón y las palabras se marcan según se dicen. Nada de lo que se oye sale del equipo.
// Aquí solo están el micrófono, el modelo y el estado que ve la pantalla; qué se dijo y si estuvo bien lo decide ear-follow.ts.
import { useSyncExternalStore } from "react";
import { ear, levelOf, listen, LOST, micError, openMic, openModel, recording, release, resample, tell, useEar, type Mic } from "./ear.ts";
import { Follower, type Hint, type Mark, type Miss } from "./ear-follow.ts";
import { normalize } from "./ear-model.ts";
import type { SaidWord } from "./types.ts";
import { voice } from "./voice.ts";

export type { Hint, Mark, Miss };
export type LiveSnapshot = {
  /** «held»: en pausa. */
  phase: "off" | "opening" | "listening" | "checking" | "held";
  /** Renglón que toca. */
  line: number;
  /** Una por palabra del renglón que toca. «good»: ya aprobada, aunque fuera en otro intento. */
  marks: Mark[];
  /** Veces que ya lo dijo sin pasar. */
  tries: number;
  /** Lo que salió mal en el último intento, de lo más grave a lo menos. */
  misses: Miss[];
  /** Renglones ya dichos, y los intentos fallidos que costó cada uno. */
  passed: Record<number, { tries: number; skipped?: true }>;
  /** Volumen, 0..1. */
  level: number;
  /** Descarga del modelo, 0..1; null si ya está. */
  model: number | null;
  /** No se oye nada; hay mucho ruido; dice algo que no es el texto. */
  hint: Hint | null;
  /** En español, listo para mostrar. */
  error: string | null;
  finished: boolean;
};

const RATE = 16000;
/** Lo que la página acaba de decir en voz alta sigue sonando un instante en el cuarto. */
const ECHO = 250;

type State = Omit<LiveSnapshot, "model">;
const zero: State = { phase: "off", line: 0, marks: [], tries: 0, misses: [], passed: {}, level: 0, hint: null, error: null, finished: false };
let snap = zero;
const subs = new Set<() => void>();
const set = (p: Partial<State>) => { snap = { ...snap, ...p }; subs.forEach((f) => f()); };
const subscribe = (f: () => void) => (subs.add(f), () => void subs.delete(f));
export function useLive(): LiveSnapshot {
  const now = useSyncExternalStore(subscribe, () => snap, () => zero), { model, progress } = useEar();
  return { ...now, model: model === "ready" ? null : progress };
}

type Session = Mic & { reader: Follower; held: boolean; /** Hasta cuándo no cuenta lo que entra */ deaf: number; wake: () => void };
let now: Session | null = null;
let last: SaidWord[][] = [];

function show(me: Session, level = snap.level) {
  const { line, marks, tries, misses, passed, hint, finished, checking } = me.reader;
  if (finished) quit({ finished, line, passed, tries });
  else set({ phase: me.held ? "held" : checking ? "checking" : "listening", line, marks, tries, misses, passed, hint, level });
}
function quit(p: Partial<State> = {}) {
  if (now) release(now);
  now?.wake();
  now = null;
  set({ phase: "off", marks: [], misses: [], level: 0, hint: null, ...p });
}
function broken(me: Session, e: unknown) {
  if (now === me) quit({ error: tell(e, "No se pudo revisar tu voz. Vuelve a intentarlo.") });
}
/** Con la página oculta nadie ve que el micrófono sigue abierto. */
function away() {
  if (document.hidden && now) quit({ error: "La lectura se detuvo porque saliste de la página. Toca un renglón para seguir desde ahí." });
}

/** Pasa a 16 kHz lo que va entrando. El filtro mira a los dos lados: entre un trozo y otro se guarda lo que necesita. */
function resampler(rate: number) {
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a), step = rate / gcd(rate, RATE), pad = rate === RATE ? 0 : Math.ceil(rate / 280 / step) * step;
  let rest = new Float32Array(pad);
  return (x: Float32Array) => {
    const all = new Float32Array(rest.length + x.length);
    all.set(rest);
    all.set(x, rest.length);
    const n = Math.max(0, Math.floor((all.length - 2 * pad) / step)) * step;
    rest = all.slice(n);
    return resample(all.subarray(0, n + 2 * pad), rate).slice((pad * RATE) / rate, ((pad + n) * RATE) / rate);
  };
}

/** Mientras el micrófono esté abierto: lo que entra, al modelo, y lo que oye, a la pantalla. */
async function run(me: Session) {
  try {
    await openModel(); // la primera vez baja mientras la persona ya lee: lo que diga se guarda
    while (now === me) {
      const job = me.reader.next();
      if (!job) { await new Promise<void>((ok) => { me.wake = ok; }); continue; }
      const { logits, frames } = await listen(normalize(job.samples));
      if (now !== me) return;
      me.reader.take(job, logits!, frames!);
      show(me);
    }
  } catch (e) {
    broken(me, e);
  }
}

export const live = {
  /** Pide el micrófono y empieza a escuchar. Se resuelve cuando ya escucha; si no se pudo, el motivo queda en `error`. */
  async start(lines: SaidWord[][], from = 0): Promise<void> {
    quit();
    ear.cancel();
    voice.stop();
    const me: Session = (now = { rate: 0, reader: new Follower(lines, from), held: false, deaf: 0, wake() {} });
    // Al retomar el mismo texto, lo ya dicho sigue dicho
    if (from && lines.length === last.length && lines.every((l, i) => l === last[i])) me.reader.passed = snap.passed;
    last = lines;
    set({ ...zero, phase: "opening", line: me.reader.line, marks: me.reader.marks, passed: me.reader.passed });
    document.addEventListener("visibilitychange", away); // repetirlo no lo duplica
    let convert: ReturnType<typeof resampler> | undefined;
    try {
      await openMic(me, () => now === me, (x) => {
        if (now !== me) return;
        const mute = me.held || recording() || performance.now() < me.deaf;
        try {
          if (!mute) me.reader.push((convert ??= resampler(me.rate))(x));
        } catch (e) {
          return broken(me, e);
        }
        if (snap.phase !== "opening") show(me, mute ? 0 : levelOf(x, snap.level));
        me.wake();
      }, () => quit({ error: LOST }));
    } catch (e) {
      if (now === me) quit({ error: micError(e) });
    }
    if (now !== me) return release(me); // se canceló mientras se abría
    show(me);
    void run(me);
  },
  /** Mientras la página lee en voz alta, lo que entre no cuenta. */
  hold(): void {
    if (!now) return;
    now.held = true;
    if (snap.phase !== "opening") show(now, 0);
  },
  resume(): void {
    if (!now?.held) return;
    now.held = false;
    now.deaf = performance.now() + ECHO;
    if (snap.phase !== "opening") show(now);
  },
  /** Da por visto el renglón y pasa al siguiente. */
  skip(): void {
    now?.reader.skip();
    if (now) show(now);
  },
  /** Empieza desde ese renglón. */
  jump(line: number): void {
    now?.reader.jump(line);
    if (now) show(now);
  },
  /** Reproduce lo que dijo la persona en esa palabra. */
  hear(miss: Miss): void {
    const { samples, at } = now?.reader.heard ?? {}, [from, to] = at?.get(miss.word) ?? [0, 0];
    if (!now || !samples || to <= from) return;
    now.deaf = performance.now() + (to - from + 0.1) * 1000 + ECHO;
    ear.play({ samples, seconds: samples.length / RATE }, from, to);
  },
  /** Suelta el micrófono. */
  stop(): void {
    quit();
  },
};
