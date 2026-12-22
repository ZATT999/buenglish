"use client";
// Da la clase de «Escuchar»: dice cada paso con su voz, espera lo justo y deja lista la continuación mientras suena lo actual.
import { useSyncExternalStore } from "react";
import type { Said, Step } from "./lesson.ts";
import type { Link } from "./linked.ts";
import { voice, type Part } from "./voice.ts";

export type LessonSnapshot = {
  /** «preparing»: aún no suena nada porque el audio no está listo. */
  phase: "off" | "preparing" | "playing" | "paused" | "done";
  step: number;
  kind: Step["kind"] | null;
  /** El renglón del que se habla; en «stanza» y «all», el que va sonando. */
  line: number;
  /** Hasta qué renglón ya se reveló el texto (-1: ninguno). */
  shown: number;
  /** Lo que se está explicando. */
  link: Link | null;
  /** Lo que suena ahora, para mostrarlo como subtítulo. */
  saying: string;
  /** En español, listo para mostrar. */
  error: string | null;
};
const zero: LessonSnapshot = { phase: "off", step: 0, kind: null, line: 0, shown: -1, link: null, saying: "", error: null };
let snap = zero;
const subs = new Set<() => void>();
const set = (p: Partial<LessonSnapshot>) => { snap = { ...snap, ...p }; subs.forEach((f) => f()); };
export const useLesson = (): LessonSnapshot => useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), () => snap, () => zero);

/** Donde empieza algo nuevo: ahí llevan los botones de adelantar y volver. */
const START: ReadonlySet<Step["kind"]> = new Set(["intro", "listen", "stanza", "all", "end"]);
/** Pasos que se dejan listos por adelantado: dos renglones. Así un equipo lento aprovecha los ratos en que solo se repite o se piensa. */
const AHEAD = 12;

let steps: Step[] = [], at = 0, piece = 0, where = "", heard = false;
let turn = 0; // cada toque anula al anterior

/** Entre dos frases, una pausa; en medio de una, casi nada: «La te de… «get»… suena como…». */
const part = ({ lang, text, slow, ipa }: Said): Part => ({ key: "clase", text, slow, ipa, gap: /[.!?…:]["'”’»]*$/.test(text) ? 0.25 : /[,;]["'”’»]*$/.test(text) ? 0.15 : 0.05, ...(lang === "es" && { lang }) });
const near = (from: number, way: 1 | -1) => { let i = from; do i += way; while (steps[i] && !START.has(steps[i].kind)); return i; };
/** Dónde empezó lo que suena. */
const here = () => { const i = Math.min(at, steps.length - 1); return START.has(steps[i].kind) ? i : near(i, -1); };
/** Lo que se dirá después; lo segundo, lo que sonaría si se pulsa adelantar. */
const soon = () => [steps[at + 1], steps[near(at, 1)], ...steps.slice(at + 2, at + AHEAD)].flatMap((s) => s?.say.map(part) ?? []);

/** Sigue desde un paso (y desde un trozo suyo) hasta el final, o hasta que algo lo corte. */
async function play(step: number, from = 0): Promise<void> {
  const mine = ++turn;
  for (at = step, piece = from; at < steps.length; at++, piece = 0) {
    const { kind, line, say, wait, link } = steps[at], whole = kind === "stanza" || kind === "all", first = piece;
    const reveal = whole ? line! + say.filter((s) => s.lang === "en").length - 1 : line === undefined || kind === "listen" || kind === "think" ? -1 : line;
    set({ step: at, kind, line: line ?? snap.line, shown: Math.max(snap.shown, reveal), link: link ?? null, saying: "", error: null, ...(snap.phase !== "playing" && { phase: say.length ? "preparing" : "playing" }) });
    const late = say.length ? setTimeout(() => { if (mine === turn) set({ phase: "preparing" }); }, 400) : undefined;
    const done = await voice.read(say.slice(first).map(part), {
      rest: wait, next: soon(),
      onPart(i) {
        clearTimeout(late);
        heard = true;
        piece = first + i;
        set({ phase: "playing", saying: say[piece].text, ...(whole && say[piece].lang === "en" && { line: line! + say.slice(0, piece).filter((s) => s.lang === "en").length }) });
      },
    });
    clearTimeout(late);
    if (mine !== turn) return;
    if (done) continue;
    // Falló la voz, o se la llevó otro botón o la charla. Si además se cambió de pantalla, la clase terminó
    const { error } = voice.now();
    if (location.search !== where) return lesson.stop();
    turn++;
    set({ phase: heard ? "paused" : "off", error });
    return;
  }
  voice.stop(); // se adelantó hasta pasar el final
  set({ phase: "done", kind: null, saying: "", link: null });
}

export const lesson = {
  /** Se resuelve cuando la clase termina, se pausa o falla. Hay que llamarla dentro del toque: si no, el navegador no deja sonar. */
  start(list: Step[], fromLine = 0): Promise<void> {
    steps = list;
    where = location.search;
    heard = false;
    set({ ...zero, phase: "preparing", line: fromLine, shown: fromLine - 1 });
    return play(fromLine ? Math.max(0, list.findIndex((s) => s.line === fromLine && s.kind === "listen")) : 0);
  },
  pause(): void {
    if (snap.phase !== "playing" && snap.phase !== "preparing") return;
    turn++;
    voice.stop();
    set({ phase: "paused" });
  },
  /** Repite el trozo que quedó a medias. */
  resume(): void {
    if (snap.phase === "paused") void play(at, piece);
  },
  /** Otra vez desde que empezó este renglón, o esta parte. */
  repeat(): void {
    if (steps.length) void play(here());
  },
  next(): void {
    if (steps.length && snap.phase !== "done") void play(near(at, 1));
  },
  back(): void {
    if (steps.length) void play(Math.max(0, near(here(), -1)));
  },
  stop(): void {
    turn++;
    if (snap.phase === "playing" || snap.phase === "preparing") voice.stop();
    steps = [];
    set(zero);
  },
};
