"use client";
import type { WordResponse } from "./types.ts";
import { useGet } from "./use-get.ts";

/** La ficha de una palabra o frase en inglés. `sure`: se sabe que es inglesa, aunque en español se use más («sin», «pie»). */
export function useWord(word: string | undefined, sure = true) {
  const url = word ? `/api/word?w=${encodeURIComponent(word)}` : undefined, any = useGet<WordResponse>(url);
  // La misma dirección para todas, y la CDN la guarda una vez. Solo las que además son españolas se piden aparte
  const both = sure && any.data?.found === false && any.data.spanish === true;
  const own = useGet<WordResponse>(both ? `${url}&en=1` : undefined);
  return both ? own : any;
}
