"use client";
// La palabra vive en la URL (`/?q=`): el enlace se comparte y atrás/adelante funcionan solos.
// «Texto» es `/?texto`: lo que la persona escribió nunca va en la dirección.
import { useSyncExternalStore } from "react";

const subs = new Set<() => void>();
export const tidy = (s: string) => s.normalize("NFC").replace(/[’‘]/g, "'").trim().replace(/\s+/g, " ");
export const hrefOf = (w: string) => (w ? `/?q=${encodeURIComponent(w)}` : "/");
const read = () => tidy(new URLSearchParams(location.search).get("q") ?? "");

function subscribe(f: () => void) {
  subs.add(f);
  addEventListener("popstate", f);
  return () => {
    subs.delete(f);
    removeEventListener("popstate", f);
  };
}
/** null en el servidor: el mismo HTML estático sirve para cualquier palabra. */
export const useQuery = () => useSyncExternalStore<string | null>(subscribe, read, () => null);
const inText = () => new URLSearchParams(location.search).has("texto");
export const useInText = () => useSyncExternalStore(subscribe, inText, () => false);

// Avisa en el acto. `useSearchParams` llega en una transición y pisaría lo que se escriba mientras tanto.
function move(to: string, replace = false) {
  history[replace ? "replaceState" : "pushState"](null, "", to);
  subs.forEach((f) => f());
}
function top() {
  scrollTo(0, 0);
  document.getElementById("main")?.focus({ preventScroll: true });
}
export function go(w: string) {
  if (inText() || w !== read()) move(hrefOf(w));
  top();
}
/** `replace`: Atrás no debe volver a la pantalla que ya no servía. */
export function goText(replace = false) {
  if (!inText()) move("/?texto", replace);
  top();
}
