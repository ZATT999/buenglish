"use client";
// «Practicar» se abre encima de cualquier pantalla. Cada apertura es un paso del historial: Atrás la cierra y vuelve al mismo punto.
import { useSyncExternalStore } from "react";
import type { SaidSentence } from "./types.ts";

export type PracticeRequest = { items: string[]; index?: number; /** Traducción de cada una, si se tiene */ es?: string[] };
/** `said`: cómo sonaba esa palabra dentro de su frase. `from`: hasta dónde había bajado la persona. `level`: su paso en el historial. */
export type Session = PracticeRequest & { said?: SaidSentence; from: number; level: number };

let sessions: Session[] = [];
const none: Session[] = [];
const subs = new Set<() => void>();
const set = (s: Session[]) => { sessions = s; subs.forEach((f) => f()); };
const depth = () => (history.state as { practice?: number } | null)?.practice ?? 0;

let listening = false;
/** Al recargar ya no hay nada abierto, aunque el historial lo recuerde: solo se cierra, nunca se reabre. */
function listen() {
  if (listening) return;
  listening = true;
  addEventListener("popstate", () => { if (sessions.some((s) => s.level > depth())) set(sessions.filter((s) => s.level <= depth())); });
}

export const practice = {
  open(request: PracticeRequest, said?: SaidSentence) {
    if (!request.items.length) return;
    listen();
    // Tras recargar o ir adelante, el paso ya está en el historial aunque no haya nada abierto: se aprovecha en vez de apilar otro
    const top = sessions.at(-1)?.level ?? 0, here = depth(), level = here > top ? here : top + 1;
    if (here <= top) history.pushState({ practice: level }, "", location.href);
    set([...sessions, { ...request, said, from: scrollY, level }]);
  },
  close() {
    if (sessions.length) history.back();
  },
};
export const useSessions = () => useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), () => sessions, () => none);
