"use client";
import { useEffect, useReducer, useState } from "react";

// Lo ya pedido queda en memoria: atrás/adelante pinta al instante y conserva la posición.
const cache = new Map<string, unknown>();
const FAILED = "No se pudo consultar el diccionario. Intenta de nuevo en un momento.";
const next = (n: number) => n + 1;

/** A la respuesta le faltó una fuente: sirve ahora, y en un momento se pide otra vez, cuando lo que llegó tarde ya está guardado. */
async function complete(url: string) {
  setTimeout(() => { if (cache.get(url) === partial) cache.delete(url); }, 60_000);
  const partial = cache.get(url);
  await new Promise((done) => setTimeout(done, 5000));
  try {
    // Otra dirección: la primera sigue un minuto en la CDN
    const r = await fetch(`${url}&otra=1`);
    if (r.ok && !r.headers.has("X-Provisional")) cache.set(url, await r.json());
  } catch {} // se queda lo que había
}

/** Pide `url` y descarta lo que llegue tarde de otra. Sin `url` no pide nada. */
export function useGet<T>(url: string | undefined) {
  const [, repaint] = useReducer(next, 0);
  const [turn, retry] = useReducer(next, 0);
  const [bad, setBad] = useState<{ url: string; error: string; offline: boolean; useless: boolean }>();

  useEffect(() => {
    if (!url || cache.has(url)) return;
    const ctl = new AbortController();
    setBad(undefined);
    (async () => {
      let error: string | undefined = FAILED, useless = false;
      try {
        const r = await fetch(url, { signal: ctl.signal });
        const body = await r.json();
        if (r.ok) {
          if (cache.size > 80) cache.delete(cache.keys().next().value!);
          cache.set(url, body);
          if (r.headers.has("X-Provisional")) void complete(url).then(repaint);
          error = undefined;
        } else if (typeof body?.error === "string") [error, useless] = [body.error, r.status === 400];
      } catch {} // sin red, o una respuesta que no es JSON
      if (ctl.signal.aborted) return;
      if (error) setBad({ url, error, offline: !navigator.onLine, useless });
      else repaint();
    })();
    return () => ctl.abort();
  }, [url, turn]);

  const mine = bad && bad.url === url ? bad : undefined;
  const offline = mine?.offline ?? false;
  useEffect(() => {
    if (!offline) return;
    const again = () => retry();
    addEventListener("online", again);
    return () => removeEventListener("online", again);
  }, [offline]);

  return { data: url ? (cache.get(url) as T | undefined) : undefined, error: mine?.error, offline, /** Lo que se pidió no sirve: repetirlo daría lo mismo */ useless: mine?.useless ?? false, retry };
}
