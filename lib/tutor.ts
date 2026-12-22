"use client";
// Preguntarle a la guía mientras se oye un texto: graba la pregunta, la pasa a letras, pide la respuesta y la lee, cada idioma con su voz.
import { useEffect, useSyncExternalStore } from "react";
import { accessCode, sends } from "./device.ts";
import { ear, MAX_SECONDS, useEar } from "./ear.ts";
import { languageOf } from "./language.ts";
import type { Reading } from "./reading.ts";
import { voice, type Part } from "./voice.ts";

export type Turn = { who: "yo" | "guía"; text: string };
export type TutorSnapshot = {
  phase: "off" | "recording" | "hearing" | "thinking" | "speaking";
  turns: Turn[];
  /** Volumen de lo que entra, 0..1. */
  level: number;
  /** Mensaje en español listo para mostrar. */
  error: string | null;
  /** Cuándo vuelve la cuota. */
  until?: number;
};
/** Cómo suena algo según la página. `why`: se junta al hablar de corrido, y por qué. */
export type Sound = { text: string; say: string; ipa: string; why?: string };

// ---------- De la respuesta a lo que se ve y lo que se oye ----------
/** Inglés que se escribe como suena: «going to» suena «gonna». */
const WRITTEN = /^(?:gonna|wanna|gotta|gotcha|lemme|gimme|kinda|sorta|dunno|whatcha|didja|dontcha|outta|lotta|hafta|(?:sh|w|c)oulda|musta|y'all|ya|'?em|'?cause|c'mon|ain't)$/i;
/** «suena», «suena más o menos como», «is pronounced like»: detrás no va una palabra inglesa, sino cómo se oye la anterior. */
const SOUNDS = /(?:suenan?|pronuncian?|sounds?|pronounced)(?: (?:así|casi|algo|más|menos|como|igual|parecido|o|a|que|like|something|as))*:? $/i;
/** Las letras que cita al explicar un sonido las nombra la voz española. La tilde les da fuerza: «te» sin ella es otra palabra. */
const LETTER = new Map("b bé|c cé|d dé|f éfe|g gé|h háche|j jóta|k cá|l éle|m éme|n éne|p pé|r érre|s ése|t té|v vé|w dóble ú|y yé|z zéta|ch ché|sh ése háche|th té háche|ng éne gé".split("|").map((s) => s.split(/ (.*)/) as [string, string]));
const key = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

/** Lo que la página sabe con certeza de cómo suena algo: cada palabra, y las que se juntan al hablar de corrido. */
async function heard(text: string) {
  const [{ sayText }, { linksOf }] = await Promise.all([import("./say.ts"), import("./linked.ts")]);
  const words = (await sayText(text)).flatMap((s) => s.words);
  return { words: words.filter((w) => w.ipa), links: linksOf(words) };
}
async function spell(text: string): Promise<Sound> {
  const { words } = await heard(text);
  // Las palabras se juntan dentro de una frase: «going to» solo suena «gonna» delante de un verbo
  const whole = words.length > 1 && (await heard(`I've ${text} be`)).links.find((l) => l.from === 1 && l.to === words.length);
  return whole || { text, say: words.map((w) => w.say).join(" "), ipa: words.map((w) => w.ipa).join(" ") };
}

/** Segundos hasta el trozo siguiente: cambiar de voz a media frase no es una pausa. */
const pause = (said: string) => (/[.!?…]$/.test(said) ? 0.35 : /[,;:]$/.test(said) ? 0.2 : 0.06);

/**
 * Lo que va entre «» lo dice la voz inglesa y el resto, la española. Cómo suena algo («though» suena «…») lo pone la página, no la IA:
 * se le pide que no lo invente y aun así escribía «thóu».
 */
export async function readable(answer: string, known: Sound[] = [], slow = false): Promise<{ text: string; parts: Part[] }> {
  const own = languageOf(answer.replace(/«[^»]*»/g, " ")) === "en" ? undefined : "es"; // si le preguntan en inglés, contesta en inglés
  const line = known.filter((s) => !s.why).map((s) => key(s.text)).join(""), parts: Part[] = [];
  const add = (raw: string, lang?: "es", ipa?: string) => {
    const text = raw.replace(/^[\s.,;:!?…)]+/, "").trim(), before = parts.at(-1);
    if (!/[\p{L}\p{N}]/u.test(text)) return;
    if (before && before.lang === lang && !before.ipa && !ipa) before.text += ` ${text}`;
    else parts.push({ key: `guía-${parts.length}`, text, ...(lang ? { lang } : slow && { slow }), ...(ipa && { ipa }) });
  };
  let text = "", last = "";
  for (const [, quote, sign, plain] of answer.matchAll(/«([^«»]*)»([.,;:!?…]*)|([^«»]+)/g)) {
    if (plain) { text += plain; add(plain, own); continue; }
    const letter = own && LETTER.get(quote.toLowerCase());
    if (letter) { text += `«${quote}»${sign}`; add(letter + sign, own); continue; }
    let sound: Sound | undefined;
    if (last && SOUNDS.test(text)) {
      const find = (what: "say" | "text", s: string) => known.find((x) => key(x[what]) === key(s));
      sound = find("say", quote);
      if (!sound && !WRITTEN.test(quote) && !(key(quote) && line.includes(key(quote)))) sound = find("text", last) ?? (await spell(last).catch(() => ({ text: last, say: last, ipa: "" })));
    }
    const spanish = !sound && languageOf(quote) === "es"; // a veces también pone entre «» la traducción
    text += (spanish ? quote : `«${sound?.say ?? quote}»`) + sign;
    if (sound) add(sound.text, undefined, sound.ipa && sound.ipa + sign);
    else add(quote + (/[.!?…]$/.test(quote) ? "" : sign), spanish ? "es" : undefined);
    if (!sound && !spanish) last = quote;
  }
  return { text, parts: parts.map((p) => ({ ...p, gap: pause(p.ipa ?? p.text) })) };
}

// ---------- El servidor ----------
/** Un fallo con un mensaje que la persona puede leer. */
class Told extends Error {
  until?: number;
  constructor(message: string, until?: number) {
    super(message);
    this.until = until;
  }
}
async function post(url: string, body: FormData | object, signal: AbortSignal) {
  const r = await fetch(url, { method: "POST", signal, ...(body instanceof FormData ? { body } : { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }) });
  const got = await r.json().catch(() => null), wait = Number(r.headers.get("Retry-After"));
  if (r.ok && got) return got;
  if (r.status === 401) accessCode.set("");
  throw new Told(got?.error ?? "No pude contestarte. Pregunta otra vez.", wait ? Date.now() + wait * 1000 : undefined);
}

// ---------- Lo que está pasando ----------
/** `mic`: el micrófono está en manos de la guía. Lo que le pase lo cuenta `ear`, y solo con su hook. */
type State = Omit<TutorSnapshot, "level"> & { mic?: boolean };
let snap: State = { phase: "off", turns: [], error: null };
const server = snap;
const subs = new Set<() => void>();
const set = (p: Partial<State>) => { snap = { ...snap, ...p }; subs.forEach((f) => f()); };
const subscribe = (f: () => void) => (subs.add(f), () => void subs.delete(f));

export function useTutor(): TutorSnapshot {
  const { mic, ...now } = useSyncExternalStore(subscribe, () => snap, () => server), e = useEar(), recording = now.phase === "recording";
  // Si no se pudo abrir, se desconectó, la página quedó oculta o no se oyó nada, `ear` ya lo soltó y dejó el motivo
  const lost = mic && !e.recording && (recording || now.phase === "off");
  useEffect(() => { if (recording && e.seconds >= MAX_SECONDS) void tutor.send(); }, [recording, e.seconds]);
  return { ...now, phase: lost ? "off" : now.phase, level: recording ? e.level : 0, error: now.error ?? (lost ? e.error : null) };
}

let subject: { reading: Reading; line: number } | undefined;
function place() {
  const { reading, line } = subject!, lines = reading.stanzas.flatMap((s) => s.lines), at = Math.max(0, Math.min(line, lines.length - 1));
  return { title: reading.title, lines, at, now: lines[at] };
}
let job: AbortController | undefined;
/** Cada cosa nueva anula la que estuviera en curso. */
function begin(phase: State["phase"], mic = false): AbortSignal {
  job?.abort();
  job = new AbortController();
  set({ phase, mic, error: null, until: undefined });
  return job.signal;
}
function fail(e: unknown, signal: AbortSignal) {
  if (signal.aborted) return;
  if (e instanceof Told) return set({ phase: "off", error: e.message, until: e.until });
  console.error("guía", e);
  set({ phase: "off", error: navigator.onLine ? "No pude contestarte. Pregunta otra vez." : "No hay conexión. Pregunta de nuevo cuando vuelva." });
}

/**
 * Sin decir nada: el permiso para sonar solo se da dentro del toque, y abrir la voz tarda unos segundos que así no se esperan después.
 * De paso queda lista la respuesta más común: «Dijo «el renglón»».
 */
const warm = () => void voice.read([], { next: [{ key: "", text: "Dijo", lang: "es" }, { key: "", text: place().now.en }] });

async function answer(question: string, signal: AbortSignal): Promise<void> {
  const { title, lines, at, now } = place();
  // La que se quedó sin respuesta se cambia por la nueva: así, reintentar no la repite
  const before = snap.turns.at(-1)?.who === "yo" ? snap.turns.slice(0, -1) : snap.turns, turns = [...before, { who: "yo" as const, text: question }];
  set({ phase: "thinking", turns });
  // Va con la pregunta para que no se lo invente. Sin eso también puede contestar
  const known = await heard(now.en).then(({ words, links }): Sound[] => [...links, ...words.map(({ text, word, say, ipa }) => ({ text: word || text, say, ipa }))], () => []);
  const got = await post("/api/tutor", {
    question, title, lines: lines.map((l) => l.en), line: at, es: now.es, turns: before.slice(-4), code: accessCode.get(),
    sounds: known.slice(0, 16).map(({ text, say, why }) => ({ text, say, why })),
  }, signal);
  const { text, parts } = await readable(got.answer, known, /\b(?:despac|lent[oa]|slow)/i.test(question));
  if (signal.aborted) return;
  set({ phase: "speaking", turns: [...turns, { who: "guía", text }] });
  // Citado entero, el renglón va con su texto exacto: ese audio ya está hecho. No lanza: si no hay voz, la respuesta queda escrita
  await voice.read(parts.map((p) => (!p.lang && !p.ipa && key(p.text) === key(now.en) ? { ...p, text: now.en } : p)), {});
  if (!signal.aborted) set({ phase: "off" });
}

export const tutor = {
  /** De qué se habla. `line`: el renglón, contando todos seguidos. Con otro texto, la conversación empieza de cero. */
  about(reading: Reading, line: number): void {
    const words = (r: Reading) => r.title + r.stanzas.flatMap((s) => s.lines.map((l) => l.en)).join();
    if (subject && subject.reading !== reading && words(subject.reading) !== words(reading)) tutor.clear();
    subject = { reading, line };
  },
  /** Empieza a oír la pregunta. Hace falta el permiso de `sends`: para pasarla a letras, la grabación sale del equipo. */
  async record(): Promise<void> {
    tutor.stop();
    if (!subject) return;
    if (!sends.get()) return set({ error: "Para preguntar con la voz hay que permitir que tu grabación se envíe a Groq, que la pasa a texto. También puedes escribir la pregunta." });
    const signal = begin("recording");
    warm();
    await ear.start(); // esto calla la voz: hay que volver a prepararla
    if (signal.aborted) return;
    set({ mic: true });
    warm();
  },
  /** Termina de oír y contesta. */
  async send(): Promise<void> {
    if (snap.phase !== "recording") return;
    if (!sends.get()) return tutor.stop(); // retiró el permiso mientras hablaba
    const signal = begin("hearing", true);
    try {
      const rec = await ear.stop().catch(() => {}); // el motivo lo tiene `ear`
      if (signal.aborted) return;
      if (!rec) return set({ phase: "off" });
      set({ mic: false });
      const form = new FormData();
      form.set("audio", rec.wav, "voz.wav");
      form.set("lang", "auto");
      form.set("code", accessCode.get());
      const { text } = await post("/api/listen", form, signal);
      if (!text) throw new Told("No te entendí. Acércate al micrófono y pregunta otra vez.");
      await answer(text, signal);
    } catch (e) {
      fail(e, signal);
    }
  },
  /** Lo mismo con una pregunta escrita. */
  async ask(text: string): Promise<void> {
    tutor.stop();
    if (!text.trim() || !subject) return;
    const signal = begin("thinking");
    warm();
    await answer(text.trim(), signal).catch((e) => fail(e, signal));
  },
  /** Se calla y suelta el micrófono. Lo ya dicho queda escrito. */
  stop(): void {
    job?.abort();
    if (snap.phase === "recording") ear.cancel();
    if (snap.phase === "speaking") voice.stop();
    if (snap.phase !== "off" || snap.error || snap.mic) set({ phase: "off", mic: false, error: null, until: undefined });
  },
  clear(): void {
    tutor.stop();
    if (snap.turns.length) set({ turns: [] });
  },
};
