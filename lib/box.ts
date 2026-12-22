"use client";
// La caja de la cabecera es una sola para todo. Desde otra pantalla se le puede poner un texto para editarlo.
import { useEffect, useEffectEvent } from "react";

const subs = new Set<(text: string) => void>();
/** Pone `text` en la caja y deja el cursor ahí. */
export const fillBox = (text: string) => subs.forEach((f) => f(text));
export function useFill(onFill: (text: string) => void) {
  const fill = useEffectEvent(onFill);
  useEffect(() => {
    const f = (t: string) => fill(t);
    subs.add(f);
    return () => void subs.delete(f);
  }, []);
}
