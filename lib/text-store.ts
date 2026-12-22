"use client";
// El texto de la persona, lo que la IA ya explicó de él y cómo lo está viendo. Vive fuera de la pantalla: al volver de una ficha todo sigue igual.
import { useSyncExternalStore } from "react";
import { accessCode, drop, read, remember, write } from "./device.ts";
import { goText } from "./nav.ts";
import { MAX_TEXT, splitSentences } from "./sentences.ts";
import { looksSpanish } from "./text-spanish.ts";
import type { TextAnalysis } from "./types.ts";

export type Explained = TextAnalysis["sentences"][number];
export type Look = "both" | "said" | "text";
export type Script = "easy" | "ipa";
export type Part = "pieces" | "others" | "grammar" | "connected";
type Doc = { text: string; summary: string; explained: Record<number, Explained> };
type Open = { word?: number; part?: Part };
type Range = { from: number; to: number };
type State = {
  doc: Doc; lines: string[]; look: Look; script: Script; slow: boolean;
  /** Lo que está abierto en cada frase. */
  open: Record<number, Open>;
  /** Frases que se están explicando: de `from` a `to`, sin contarla. */
  asking?: Range;
  /** Las que se pidieron mientras tanto: esperan su turno. */
  queue: Range[];
  failed?: { at: number; count: number; error: string; /** Cuándo vuelve la cuota */ until?: number };
};

const LAST = "dic:texto", DONE = "dic:textos", LOOK = "dic:texto-vista", KEEP = 12;
/** Las que explica el servidor de una vez, como mucho. */
export const BATCH = 6;

const empty: State = { doc: { text: "", summary: "", explained: {} }, lines: [], look: "both", script: "easy", slow: false, open: {}, queue: [] };
let state: State | undefined;
const subs = new Set<() => void>();
const get = () => (state ??= load());
function set(p: Partial<State>) {
  state = { ...get(), ...p };
  subs.forEach((f) => f());
}
export const useText = () => useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), get, () => empty);

const isDoc = (d: Doc) => typeof d?.text === "string" && typeof d.summary === "string" && typeof d.explained === "object" && d.explained !== null;
const docs = () => { const all = read<Doc[]>(DONE); return Array.isArray(all) ? all.filter(isDoc) : []; };
const docOf = (text: string): Doc => docs().find((d) => d.text === text) ?? { text, summary: "", explained: {} };
function load(): State {
  const text = read<string>(LAST), saw = read<{ look: Look; script: Script }>(LOOK);
  const doc = docOf(typeof text === "string" ? text : "");
  return {
    ...empty, doc, lines: splitSentences(doc.text),
    look: saw?.look === "said" || saw?.look === "text" ? saw.look : "both", script: saw?.script === "ipa" ? "ipa" : "easy",
  };
}
function keep(doc: Doc) {
  const all = [doc, ...docs().filter((d) => d.text !== doc.text)].slice(0, KEEP);
  while (!write(DONE, all) && all.length > 1) all.pop(); // si no cabe, se sueltan los más antiguos
}

/** Guarda el texto y pasa a la pantalla «Texto». */
export function openText(text: string, replace = false) {
  const t = text.trim();
  if (t && t !== get().doc.text) {
    running?.abort();
    write(LAST, t);
    tried = "";
    set({ doc: docOf(t), lines: splitSentences(t), open: {}, asking: undefined, queue: [], failed: undefined });
  }
  if (get().lines.length) remember({ w: t, es: "", n: get().lines.length });
  goText(replace);
}
export function forgetTexts() {
  running?.abort();
  drop(LAST);
  drop(DONE);
  state = undefined;
  set({});
}

export function see(p: Partial<Pick<State, "look" | "script" | "slow">>) {
  set(p);
  write(LOOK, { look: get().look, script: get().script });
}
export const toggle = (i: number, p: Open) => set({ open: { ...get().open, [i]: { ...get().open[i], ...p } } });

/** El inglés de una frase: el que escribió la persona o, si escribió en español, el que dio la IA. `all`: el texto entero. */
export function englishOf(line: string, x: Explained | undefined, all: string[]) {
  const spanish = x ? x.es === line && x.en !== line : looksSpanish(line, all);
  return { spanish, en: spanish ? x?.en : line };
}

let running: AbortController | undefined;
let tried = "";
/** La primera tanda se pide sola, una vez por texto; las demás, cuando la persona quiera. */
export function explainFirst() {
  const { doc, lines } = get();
  if (tried === doc.text || !lines.length || Object.keys(doc.explained).length || doc.text.length > MAX_TEXT) return;
  tried = doc.text;
  void explain(0);
}

const FAILED = "No se pudo generar la explicación.";
export async function explain(from: number, count = BATCH, code?: string) {
  const { doc, lines, asking, queue } = get(), taken = (i: number) => [asking, ...queue].some((r) => r && i >= r.from && i < r.to);
  // Ni lo ya explicado o pedido ni más de lo que queda
  let to = from;
  while (to < lines.length && to - from < count && !doc.explained[to] && !taken(to)) to++;
  if (to === from) return;
  // De una en una: la que está en marcha ya gastó cuota y no se tira
  if (asking) return set({ queue: [...queue, { from, to }], failed: undefined });
  const { signal } = (running = new AbortController());
  set({ asking: { from, to }, failed: undefined });
  const fail = (error: string, wait = 0) => set({ asking: undefined, queue: [], failed: { at: from, count, error, until: wait ? Date.now() + wait * 1000 : undefined } });
  try {
    const r = await fetch("/api/text", {
      method: "POST", headers: { "Content-Type": "application/json" }, signal,
      body: JSON.stringify({ text: doc.text, from, count: to - from, code: code ?? accessCode.get() }),
    });
    const body = (await r.json().catch(() => null)) as { analysis?: TextAnalysis; error?: string } | null;
    if (signal.aborted) return;
    if (r.status === 401) accessCode.set("");
    else if (code) accessCode.set(code);
    const got = body?.analysis?.sentences;
    if (!r.ok || !got?.length) return fail(body?.error ?? FAILED, Number(r.headers.get("Retry-After")));
    const next = { ...doc, summary: doc.summary || body!.analysis!.summary_es, explained: { ...doc.explained, ...Object.fromEntries(got.map((x, i) => [from + i, x])) } };
    keep(next);
    const [first, ...rest] = get().queue;
    set({ doc: next, asking: undefined, queue: rest });
    if (first) void explain(first.from, first.to - first.from);
  } catch {
    if (!signal.aborted) fail(navigator.onLine ? FAILED : "No hay conexión.");
  }
}
