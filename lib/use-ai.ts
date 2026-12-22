"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { AiEntry } from "./ai-schema.ts";
import { accessCode, drop, keysOf, read, write } from "./device.ts";
import type { AiSpanish } from "./types.ts";
import { useGet } from "./use-get.ts";

type Context = AiEntry["contexts"][number];
/** Lo mismo que `AiEntry`, ya revisado: lo guardado o recibido puede venir incompleto. */
export type AiView = Omit<AiEntry, "contexts"> & { contexts: (Omit<Context, "frequency" | "register"> & Partial<Pick<Context, "frequency" | "register">>)[] };
/** `again`: se repite después de un fallo, y lo del diccionario ya se está leyendo: se queda hasta que llegue lo nuevo. */
type Ai<T> = { url: string; phase: "writing" | "again" | "done" | "cut"; view?: T; error?: string; /** Cuándo vuelve la cuota */ until?: number };

// --- Nada se da por hecho: cada campo se comprueba, venga del servidor o de lo guardado.
type Obj = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : "");
const list = <T,>(v: unknown, f: (o: Obj) => T | undefined): T[] =>
  Array.isArray(v) ? v.flatMap((o) => (o && typeof o === "object" ? (f(o as Obj) ?? []) : [])) : [];
const oneOf = <T extends string>(v: unknown, all: readonly T[]) => all.find((x) => x === v);
const FREQUENCY = ["muy común", "común", "menos común"] as const;
const REGISTER = ["neutro", "formal", "informal", "jerga", "vulgar", "técnico"] as const;

const pairs = (v: unknown) => list(v, (e) => (str(e.en) ? { en: str(e.en), es: str(e.es) } : undefined));
const phrases = (v: unknown) => list(v, (p) => (str(p.en) ? { en: str(p.en), es: str(p.es), note_es: str(p.note_es) } : undefined));
const tips = (v: unknown) => list(v, (t) => (str(t.title_es) ? { title_es: str(t.title_es), body_es: str(t.body_es) } : undefined));

/** `undefined` si no trae nada que enseñar. */
export function viewOf(raw: unknown): AiView | undefined {
  const o = (raw && typeof raw === "object" ? raw : {}) as Obj;
  const view: AiView = {
    overview_es: str(o.overview_es),
    overview_en: str(o.overview_en),
    contexts: list(o.contexts, (c) => str(c.label_es) ? {
      label_es: str(c.label_es), label_en: str(c.label_en), frequency: oneOf(c.frequency, FREQUENCY), register: oneOf(c.register, REGISTER),
      translations: Array.isArray(c.translations) ? c.translations.filter((t): t is string => typeof t === "string" && t !== "") : [],
      meaning_es: str(c.meaning_es), meaning_en: str(c.meaning_en),
      examples: pairs(c.examples),
    } : undefined),
    phrases: phrases(o.phrases),
    tips: tips(o.tips),
    mistakes: list(o.mistakes, (m) => (str(m.wrong) ? { wrong: str(m.wrong), right: str(m.right), why_es: str(m.why_es) } : undefined)),
    confusables: list(o.confusables, (c) => (str(c.word) ? { word: str(c.word), difference_es: str(c.difference_es) } : undefined)),
    others: phrases(o.others),
  };
  return view.contexts.length ? view : undefined;
}
export function waysOf(raw: unknown): AiSpanish | undefined {
  const o = (raw && typeof raw === "object" ? raw : {}) as Obj;
  const view: AiSpanish = {
    means_es: str(o.means_es),
    ways: list(o.ways, (w) => (str(w.en) ? { en: str(w.en), when_es: str(w.when_es), note_es: str(w.note_es), register: oneOf(w.register, REGISTER) ?? "neutro", examples: pairs(w.examples) } : undefined)),
    phrases: phrases(o.phrases),
  };
  return view.ways.length ? view : undefined;
}

// --- Respuestas terminadas, guardadas para no pagarlas dos veces. Subir VERSION descarta las viejas.
const PREFIX = "dic:ia:", VERSION = 4, LIMIT = 150;
const mine = `${PREFIX}${VERSION}:`;
type Saved = { at: number; entry: unknown };
// Por si el dispositivo no deja guardar. La dirección que se pide es la clave: «?w=actual» y «?es=actual» son dos fichas
const session = new Map<string, unknown>();

const recall = <T,>(url: string, parse: (raw: unknown) => T | undefined) => parse(session.get(url)) ?? parse(read<Saved>(mine + url)?.entry);
function keep(url: string, entry: unknown) {
  session.set(url, entry);
  const keys = keysOf(PREFIX);
  keys.filter((k) => !k.startsWith(mine)).forEach(drop);
  const old = keys.filter((k) => k.startsWith(mine) && k !== mine + url).map((k) => ({ k, at: read<Saved>(k)?.at ?? 0 })).sort((a, b) => a.at - b.at);
  while (old.length >= LIMIT) drop(old.shift()!.k);
  // Si no cabe, se sueltan las más antiguas; si está bloqueado, no quedará ninguna y no pasa nada
  while (!write(mine + url, { at: Date.now(), entry }) && old.length) drop(old.shift()!.k);
}

const FAILED = "No se pudo generar la explicación. Intenta de nuevo.";
/** Pinta lo que llegó sin mover lo que la persona está leyendo. Se queda a la misma altura lo que acaba de tocar («Formas», que abrió mientras esperaba) o, si ya bajó,
    lo primero que siga ahí en la mitad de arriba: mejor si está dentro de un renglón abierto. Si solo hay renglones por llegar, es que los está esperando: aparecen en su sitio. */
function still(paint: () => void) {
  const top = (e: Element) => e.getBoundingClientRect().top, bar = 60;
  const inView = (css: string, end: number) => [...document.querySelectorAll(css)].map((e) => ({ e, y: top(e) })).filter(({ y }) => y > bar && y < end);
  const seen = ["main :focus", ...(scrollY > 0 ? ["main [open] .inside :is(h3, h4, p, li, dt)", "main :is(h1, h2, h3, p, li, summary)"] : [])].flatMap((css, i) => inView(css, i ? innerHeight / 2 : innerHeight));
  flushSync(paint);
  const same = seen.find(({ e }) => e.isConnected && e.getClientRects().length > 0);
  if (same) scrollBy({ top: top(same.e) - same.y, behavior: "instant" });
}
/** Dice si la IA está disponible. */
export const AI_STATUS = "/api/ai";

/** `parse` tiene que ser siempre la misma función. `ready` es falso si la IA no está configurada: entonces no se menciona. */
function useAsk<T>(url: string, parse: (raw: unknown) => T | undefined) {
  const { data: status, error: unknown } = useGet<{ enabled?: boolean; needsCode?: boolean }>(AI_STATUS);
  const ready = status?.enabled === true;
  const code = accessCode.use();
  const [ai, setAi] = useState<Ai<T>>();
  const known = useMemo(() => (ready ? recall(url, parse) : undefined), [url, ready, parse]);
  const running = useRef<AbortController>(undefined);
  useEffect(() => () => running.current?.abort(), [url]); // al cambiar de palabra se deja de pagar por la anterior

  const ask = useCallback(async (withCode?: string) => {
    running.current?.abort();
    const ctl = (running.current = new AbortController());
    const { signal } = ctl;
    const set = (a: Omit<Ai<T>, "url">) => { if (!signal.aborted) still(() => setAi({ url, ...a })); };
    setAi((was) => ({ url, phase: was?.url === url && was.phase === "cut" ? "again" : "writing" }));
    try {
      const r = await fetch(`/api/ai${url}`, { headers: { "x-code": withCode ?? accessCode.get() }, signal });
      const body = (await r.json().catch(() => null)) as Obj | null;
      const view = parse(body);
      if (!r.ok || !view) {
        if (r.status === 401) accessCode.set("");
        return set({ phase: "cut", error: str(body?.error) || FAILED, until: Date.now() + Number(r.headers.get("Retry-After")) * 1000 });
      }
      if (withCode) accessCode.set(withCode);
      keep(url, body);
      set({ phase: "done", view });
    } catch {
      set({ phase: "cut", error: navigator.onLine ? FAILED : "No hay conexión. Intenta de nuevo cuando vuelva." });
    }
  }, [url, parse]);

  // Se pide sola si la persona se queda en la palabra; al pasar rápido de una a otra no se gasta la cuota del día
  const auto = ready && !known && ai?.url !== url && !(status?.needsCode && !code);
  useEffect(() => {
    if (!auto) return;
    const t = setTimeout(() => void ask(), 900);
    return () => clearTimeout(t);
  }, [auto, ask]);

  // Si solo faltaba cupo en el minuto, llega sola en cuanto lo haya
  const until = ai?.url === url && ai.phase === "cut" ? ai.until : undefined;
  useEffect(() => {
    const wait = (until ?? 0) - Date.now();
    if (!(wait > 0 && wait <= 120_000)) return;
    const t = setTimeout(() => void ask(), wait + 400);
    return () => clearTimeout(t);
  }, [until, ask]);

  const stop = useCallback(() => {
    running.current?.abort();
    setAi({ url, phase: "cut" });
  }, [url]);

  // Mientras no se sepa si hay IA se cuenta con ella: así no aparece lo del diccionario para quitarlo enseguida
  const now = ai?.url === url ? ai : { phase: known ? ("done" as const) : auto || (!status && !unknown) ? ("writing" as const) : ("idle" as const), view: known, error: undefined, until: undefined };
  return { ready, needsCode: status?.needsCode === true && !code, phase: now.phase, view: now.view, error: now.error, until: now.until, ask, stop };
}
/** Explicación de una palabra o frase corta en inglés. «I love it» y «I love it!» son la misma: se piden, y se pagan, una vez. */
export const useAi = (word: string) => useAsk(`?w=${encodeURIComponent(word.replace(/(?<=.)[\s.!?…]+$/, ""))}`, viewOf);
/** Cómo se dice en inglés una palabra o frase corta en español. */
export const useAiSpanish = (text: string) => useAsk(`?es=${encodeURIComponent(text)}`, waysOf);
export type AiState = ReturnType<typeof useAi>;
