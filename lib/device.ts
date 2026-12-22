"use client";
// Lo que se guarda en este dispositivo. Puede estar lleno o bloqueado (modo privado): nunca debe romper la página.
import { useSyncExternalStore } from "react";
import type { Accent } from "./voice.ts";

export function read<T>(key: string): T | undefined {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? undefined;
  } catch {
    return undefined;
  }
}
export function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
export function drop(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {}
}
export function keysOf(prefix: string): string[] {
  try {
    return Object.keys(localStorage).filter((k) => k.startsWith(prefix));
  } catch {
    return [];
  }
}

export function saved<T>(key: string, fallback: T, clean: (v: unknown) => T) {
  const subs = new Set<() => void>();
  let now: T | undefined;
  const get = () => (now ??= clean(read(key)));
  // Otra pestaña cambió el valor: se vuelve a leer, para no pisarle la lista de palabras
  if (typeof window !== "undefined") addEventListener("storage", (e) => {
    if (e.key !== key && e.key !== null) return;
    now = undefined;
    subs.forEach((f) => f());
  });
  return {
    get,
    set(v: T) {
      now = v;
      write(key, v);
      subs.forEach((f) => f());
    },
    use: () => useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), get, () => fallback),
  };
}

/** `n`: es un texto, con ese número de frases. `en`: se buscó en español, y así se dice en inglés. */
export type Recent = { w: string; es: string; n?: number; en?: string };
const isRecent = (v: Recent) => typeof v?.w === "string" && typeof v?.es === "string";
export const recents = saved<Recent[]>("dic:recientes", [], (v) => (Array.isArray(v) ? v.filter(isRecent) : []));
/** «Red» en inglés y «red» en español son dos búsquedas. */
export const sameSearch = (a: Recent, b: Recent) => a.w === b.w && (a.en === undefined) === (b.en === undefined);
export const remember = (r: Recent) => recents.set([r, ...recents.get().filter((x) => !sameSearch(x, r))].slice(0, 30));
/** Permiso para enviar las grabaciones a Groq. Al retirarlo se borra: eso funciona aunque no quede espacio. */
const SENDS = "dic:enviar-voz";
export const sends = saved<boolean>(SENDS, false, (v) => v === true);
export const setSends = (on: boolean) => { sends.set(on); if (!on) drop(SENDS); };
export const accent = saved<Accent>("dic:acento", "us", (v) => (v === "uk" ? "uk" : "us"));
export const accessCode = saved<string>("dic:codigo", "", (v) => (typeof v === "string" ? v : ""));
/** Qué renglones de la ficha prefiere abiertos, para todas las palabras. */
export const folds = saved<Record<string, boolean>>("dic:renglones", {}, (v) => (v && typeof v === "object" ? (v as Record<string, boolean>) : {}));
