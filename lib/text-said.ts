"use client";
// Cómo suena cada frase, según se va calculando. Lo ya calculado se pinta de una vez al volver a la pantalla.
import { useEffect, useReducer, useState } from "react";
import { accent as preferred } from "./device.ts";
import type { SaidWord } from "./types.ts";

const known = new Map<string, SaidWord[]>();

/** Una petición por frase, para que cada una conserve su número aunque por dentro se parta de otra manera. */
export function useSaid(texts: string[]) {
  const accent = preferred.use();
  const [, repaint] = useReducer((n: number) => n + 1, 0);
  const [turn, retry] = useReducer((n: number) => n + 1, 0);
  const [error, setError] = useState<string>();
  const all = texts.join("\n");
  useEffect(() => {
    let live = true;
    setError(undefined);
    const missing = all.split("\n").filter((t) => t && !known.has(`${accent}:${t}`));
    if (!missing.length) return;
    (async () => {
      const { sayText } = await import("./say.ts");
      for (const t of missing) {
        const said = await sayText(t, accent);
        if (known.size > 1500) known.clear();
        known.set(`${accent}:${t}`, said.flatMap((s) => s.words));
        if (!live) return;
        repaint();
      }
    })().catch(() => { if (live) setError("No se pudo cargar la pronunciación. Revisa la conexión."); });
    return () => { live = false; };
  }, [all, accent, turn]);
  return { said: (text: string) => known.get(`${accent}:${text}`), error, retry };
}

/** El sonido con los signos de la palabra escrita: «“cats,”» → «“kaets,”». */
export const withSigns = (text: string, sound: string) => signsOf(text)[0] + sound + signsOf(text)[1];
export const signsOf = (text: string) => [text.match(/^[("“‘\[«]*/)![0], text.match(/[.,;:!?…)"”’»\]/–—-]*$/)![0]];
