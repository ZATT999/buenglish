"use client";
// Los textos de «Leer»: cómo son, de dónde salen y cuáles guarda este dispositivo.
import { useCallback, useEffect, useReducer } from "react";
import { accessCode, saved } from "./device.ts";

/** De A2 a C1. */
export type Level = "facil" | "medio" | "dificil";
/** Un renglón se dice de un solo aire, como en la letra de una canción. */
export type Line = { en: string; es: string };
/** `plain`: lo que dice la estrofa, en inglés más sencillo. */
export type Stanza = { plain: string; lines: Line[] };
export type Reading = { title: string; title_es: string; stanzas: Stanza[] };

export const LEVELS: [Level, string][] = [["facil", "Fácil"], ["medio", "Medio"], ["dificil", "Difícil"]];
export const levelOf = (v: unknown): Level => LEVELS.find(([id]) => id === v)?.[0] ?? "facil";

/** Lo que se pidió leer. `n`: 0 el primero; con «otro del mismo tema», 1, 2… */
export type Asked = { topic: string; level: Level; n: number };
/** Qué se hace con el texto. */
export type Mode = "leer" | "hablar" | "escuchar";
export const modeOf = (v: unknown): Mode => (v === "hablar" || v === "escuchar" ? v : "leer");
const suffix = (mode: Mode) => (mode === "leer" ? "" : `&modo=${mode}`);
/** Donde se elige de qué. */
export const menuHref = (mode: Mode) => `/?leer${suffix(mode)}`;
export const readingHref = ({ topic, level, n }: Asked, mode: Mode = "leer") => `/?leer=${encodeURIComponent(topic)}&nivel=${level}${n ? `&otro=${n}` : ""}${suffix(mode)}`;
const same = (a: Asked, b: Asked) => a.topic.toLowerCase() === b.topic.toLowerCase() && a.level === b.level && a.n === b.n;

const text = (v: unknown) => typeof v === "string" && v !== "";
/** Lo guardado o recibido puede venir incompleto. */
const isReading = (r: Reading): r is Reading => text(r?.title) && Array.isArray(r.stanzas) && r.stanzas.length > 0 && r.stanzas.every((s) => Array.isArray(s?.lines) && s.lines.length > 0 && s.lines.every((l) => text(l?.en) && typeof l.es === "string"));

// ---------- Lo que queda en el dispositivo ----------
export const level = saved<Level>("dic:nivel", "facil", levelOf);
/** Qué se ve debajo de cada renglón. */
export type Look = { sound: boolean; es: boolean; plain: boolean };
export const look = saved<Look>("dic:leer-vista", { sound: true, es: true, plain: true }, (v) => ({ sound: true, es: true, plain: true, ...(v && typeof v === "object" ? v : {}) }));
/** `said`: renglones que ya dijo en voz alta. */
export type Kept = Asked & { reading: Reading; said: number };
export const kept = saved<Kept[]>("dic:lecturas", [], (v) => (Array.isArray(v) ? v.filter((k: Kept) => text(k?.topic) && isReading(k.reading)) : []));
export function keep(asked: Asked, reading: Reading, said: number) {
  const before = kept.get().find((k) => same(k, asked));
  kept.set([{ ...asked, reading, said: Math.max(said, before?.said ?? 0) }, ...kept.get().filter((k) => k !== before)].slice(0, 12));
}

// ---------- De dónde sale ----------
type Got = { reading?: Reading; error?: string; /** Falta el código de acceso */ locked?: boolean; /** Cuándo vuelve la cuota */ until?: number };
const got = new Map<string, Got>(), asking = new Set<string>();
const FAILED = "No se pudo escribir el texto. Intenta de nuevo.";

async function fetchReading(url: string): Promise<Got> {
  try {
    const r = await fetch(url, { headers: { "x-code": accessCode.get() } }), body = await r.json().catch(() => undefined);
    if (r.ok && isReading(body)) return { reading: body };
    if (r.status === 401) accessCode.set("");
    return { error: text(body?.error) ? body.error : FAILED, locked: r.status === 401, until: Date.now() + Number(r.headers.get("Retry-After")) * 1000 };
  } catch {
    return { error: navigator.onLine ? FAILED : "No hay conexión. Intenta de nuevo cuando vuelva." };
  }
}
/** El texto pedido: el guardado, el que viene con la página o uno nuevo de la IA. */
export function useReading(asked: Asked): Got & { retry: () => void } {
  const { topic, level, n } = asked, url = `/api/reading?topic=${encodeURIComponent(topic)}&level=${level}&n=${n}`;
  const [, repaint] = useReducer((x: number) => x + 1, 0);
  const get = useCallback(async () => {
    if (asking.has(url)) return;
    asking.add(url);
    got.delete(url);
    repaint();
    const mine = { topic, level, n }, ready = kept.get().find((k) => same(k, mine))?.reading ?? (n === 0 ? (await import("./readings.ts").catch(() => undefined))?.READINGS.find((r) => same({ ...r, n: 0 }, mine))?.reading : undefined);
    got.set(url, ready ? { reading: ready } : await fetchReading(url));
    asking.delete(url);
    repaint();
  }, [url]); // eslint-disable-line
  useEffect(() => {
    if (got.get(url)?.reading) return;
    void get();
    // Si otra visita a esta pantalla ya lo había pedido, se espera a que llegue
    const t = setInterval(() => { if (!asking.has(url)) { clearInterval(t); repaint(); } }, 200);
    return () => clearInterval(t);
  }, [url, get]);
  return { ...got.get(url), retry: () => void get() };
}
