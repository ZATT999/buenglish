"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { AiEntry } from "./ai-schema.ts";
import { accessCode, drop, keysOf, read, write } from "./device.ts";
import { useGet } from "./use-get.ts";

type Context = AiEntry["contexts"][number];
/** Lo mismo que `AiEntry`, ya revisado: lo guardado o recibido puede venir incompleto. */
export type AiView = Omit<AiEntry, "contexts"> & { contexts: (Omit<Context, "frequency" | "register"> & Partial<Pick<Context, "frequency" | "register">>)[] };
type Ai = { word: string; phase: "writing" | "done" | "cut"; view?: AiView; error?: string; /** Cuándo vuelve la cuota */ until?: number };

// --- Nada se da por hecho: cada campo se comprueba, venga del servidor o de lo guardado.
type Obj = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : "");
const list = <T,>(v: unknown, f: (o: Obj) => T | undefined): T[] =>
  Array.isArray(v) ? v.flatMap((o) => (o && typeof o === "object" ? (f(o as Obj) ?? []) : [])) : [];
const oneOf = <T extends string>(v: unknown, all: readonly T[]) => all.find((x) => x === v);
const FREQUENCY = ["muy común", "común", "menos común"] as const;
const REGISTER = ["neutro", "formal", "informal", "jerga", "vulgar", "técnico"] as const;

export function viewOf(raw: unknown): AiView {
  const o = (raw && typeof raw === "object" ? raw : {}) as Obj;
  return {
    overview_es: str(o.overview_es),
    overview_en: str(o.overview_en),
    contexts: list(o.contexts, (c) => str(c.label_es) ? {
      label_es: str(c.label_es), label_en: str(c.label_en), frequency: oneOf(c.frequency, FREQUENCY), register: oneOf(c.register, REGISTER),
      translations: Array.isArray(c.translations) ? c.translations.filter((t): t is string => typeof t === "string" && t !== "") : [],
      meaning_es: str(c.meaning_es), meaning_en: str(c.meaning_en),
      examples: list(c.examples, (e) => (str(e.en) ? { en: str(e.en), es: str(e.es) } : undefined)),
    } : undefined),
    phrases: list(o.phrases, (p) => (str(p.en) ? { en: str(p.en), es: str(p.es), note_es: str(p.note_es) } : undefined)),
    tips: list(o.tips, (t) => (str(t.title_es) ? { title_es: str(t.title_es), body_es: str(t.body_es) } : undefined)),
    mistakes: list(o.mistakes, (m) => (str(m.wrong) ? { wrong: str(m.wrong), right: str(m.right), why_es: str(m.why_es) } : undefined)),
    confusables: list(o.confusables, (c) => (str(c.word) ? { word: str(c.word), difference_es: str(c.difference_es) } : undefined)),
  };
}

// --- Respuestas terminadas, guardadas para no pagarlas dos veces. Subir VERSION descarta las viejas.
const PREFIX = "dic:ia:", VERSION = 2, LIMIT = 150;
const mine = `${PREFIX}${VERSION}:`;
type Saved = { at: number; entry: unknown };
const session = new Map<string, AiView>(); // por si el dispositivo no deja guardar

function recall(word: string): AiView | undefined {
  const s = read<Saved>(mine + word);
  const view = session.get(word) ?? (s && viewOf(s.entry));
  return view?.contexts.length ? view : undefined;
}
function keep(word: string, view: AiView, entry: unknown) {
  session.set(word, view);
  const keys = keysOf(PREFIX);
  keys.filter((k) => !k.startsWith(mine)).forEach(drop);
  const old = keys.filter((k) => k.startsWith(mine) && k !== mine + word).map((k) => ({ k, at: read<Saved>(k)?.at ?? 0 })).sort((a, b) => a.at - b.at);
  while (old.length >= LIMIT) drop(old.shift()!.k);
  // Si no cabe, se sueltan las más antiguas; si está bloqueado, no quedará ninguna y no pasa nada
  while (!write(mine + word, { at: Date.now(), entry }) && old.length) drop(old.shift()!.k);
}

const FAILED = "No se pudo generar la explicación. Intenta de nuevo.";

/** Explicación con IA de `word`. `ready` es falso si no está configurada: entonces no se menciona. */
export function useAi(word: string) {
  const { data: status } = useGet<{ enabled?: boolean; needsCode?: boolean }>("/api/ai");
  const ready = status?.enabled === true;
  const code = accessCode.use();
  const [ai, setAi] = useState<Ai>();
  const known = useMemo(() => (ready ? recall(word) : undefined), [word, ready]);
  const running = useRef<AbortController>(undefined);
  useEffect(() => () => running.current?.abort(), [word]); // al cambiar de palabra se deja de pagar por la anterior

  const ask = useCallback(async (withCode?: string) => {
    running.current?.abort();
    const ctl = (running.current = new AbortController());
    const { signal } = ctl;
    const set = (a: Omit<Ai, "word">) => { if (!signal.aborted) setAi({ word, ...a }); };
    set({ phase: "writing" });
    try {
      const r = await fetch(`/api/ai?w=${encodeURIComponent(word)}`, { headers: { "x-code": withCode ?? accessCode.get() }, signal });
      const body = (await r.json().catch(() => null)) as Obj | null;
      const view = viewOf(body);
      if (!r.ok || !view.contexts.length) {
        if (r.status === 401) accessCode.set("");
        return set({ phase: "cut", error: str(body?.error) || FAILED, until: Date.now() + Number(r.headers.get("Retry-After")) * 1000 });
      }
      if (withCode) accessCode.set(withCode);
      if (r.headers.has("X-Provisional")) session.set(word, view);
      else keep(word, view, body);
      set({ phase: "done", view });
    } catch {
      set({ phase: "cut", error: navigator.onLine ? FAILED : "No hay conexión. Intenta de nuevo cuando vuelva." });
    }
  }, [word]);

  // Se pide sola si la persona se queda en la palabra; al pasar rápido de una a otra no se gasta la cuota del día
  const auto = ready && !known && !(status?.needsCode && !code);
  useEffect(() => {
    if (!auto) return;
    const t = setTimeout(() => void ask(), 900);
    return () => clearTimeout(t);
  }, [auto, ask]);

  const stop = useCallback(() => {
    running.current?.abort();
    setAi((a) => a && { ...a, phase: "cut", error: undefined });
  }, []);

  const now = ai?.word === word ? ai : { phase: known ? ("done" as const) : auto ? ("writing" as const) : ("idle" as const), view: known, error: undefined, until: undefined };
  return { ready, needsCode: status?.needsCode === true && !code, phase: now.phase, view: now.view, error: now.error, until: now.until, ask, stop };
}
export type AiState = ReturnType<typeof useAi>;
