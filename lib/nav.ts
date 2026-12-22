"use client";
// Dónde está la persona vive en la URL: el enlace se comparte y atrás/adelante funcionan solos.
// `/?en=` y `/?es=`: una ficha en cada idioma. `/?q=`: lo que se escribió, cuando aún no se sabe en cuál está.
// `/?texto`: sin el texto, que es de la persona y nunca va en la dirección. `/?leer=tema&nivel=…&otro=…&modo=…`: un texto para leer, decir o escuchar.
import { useMemo, useSyncExternalStore } from "react";

export const tidy = (s: string) => s.normalize("NFC").replace(/[’‘]/g, "'").trim().replace(/\s+/g, " ");
const PAGES = ["en", "es", "q"] as const;
type Page = (typeof PAGES)[number];
export type Place = { at: "home" | "text" | "read" | Page; /** Lo buscado, o el tema */ w: string; level?: string; n?: number; mode?: string };
export const hrefOf = (w: string, at: Page = "en") => `/?${at}=${encodeURIComponent(w)}`;
export const TEXT = "/?texto";

function placeIn(search: string): Place {
  const p = new URLSearchParams(search);
  if (p.has("texto")) return { at: "text", w: "" };
  if (p.has("leer")) return { at: "read", w: tidy(p.get("leer")!), level: p.get("nivel") ?? "", n: Math.max(0, Math.floor(Number(p.get("otro")) || 0)), mode: p.get("modo") ?? "" };
  for (const at of PAGES) {
    const w = tidy(p.get(at) ?? "");
    if (w) return { at, w };
  }
  return { at: "home", w: "" };
}

const subs = new Set<() => void>();
function subscribe(f: () => void) {
  subs.add(f);
  addEventListener("popstate", f);
  return () => {
    subs.delete(f);
    removeEventListener("popstate", f);
  };
}
/** undefined en el servidor: el mismo HTML estático sirve para cualquier dirección. */
export function usePlace(): Place | undefined {
  const search = useSyncExternalStore(subscribe, () => location.search, () => undefined);
  return useMemo(() => (search === undefined ? undefined : placeIn(search)), [search]);
}

/** Avisa en el acto: `useSearchParams` llega en una transición y pisaría lo que se escriba mientras tanto. */
export function go(href: string) {
  if (href !== location.pathname + location.search) {
    history.pushState(null, "", href);
    subs.forEach((f) => f());
  }
  scrollTo(0, 0);
  document.getElementById("main")?.focus({ preventScroll: true });
}
/** Cambia la dirección en el sitio: Atrás no debe volver a una que ya no servía. */
export function correct(href: string) {
  history.replaceState(null, "", href);
  subs.forEach((f) => f());
}
