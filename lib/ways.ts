// Las maneras de decir en inglés lo que se buscó en español: cuáles se enseñan y en qué orden.
import type { AiSpanish, SpanishData, Way } from "./types.ts";

const bare = (en: string) => en.toLowerCase().replace(/^(to|an?|the) /, "").replace(/[^a-z' ]/g, "");
/** Las escritas a mano primero, que son las de aquí; luego las de la IA y, al final, las del diccionario que ella no mencionó. */
export function allWays(data: SpanishData, v?: AiSpanish): Way[] {
  if (!v) return data.ways;
  const all = [...data.ways.filter((w) => w.note_es), ...v.ways, ...data.ways.filter((w) => !w.note_es && w.when_es && (w.examples.length || w.register === "informal"))];
  // A cada una se le suman las frases reales del diccionario: las tradujo una persona
  return all.filter((w, i) => all.findIndex((x) => bare(x.en) === bare(w.en)) === i)
    .map((w) => ({ ...w, examples: [...w.examples, ...(data.ways.find((x) => x !== w && bare(x.en) === bare(w.en))?.examples ?? [])].filter((e, i, xs) => xs.findIndex((y) => y.en === e.en) === i).slice(0, 3) }));
}
/** Lo que mejor lo dice, para verlo en grande y en los recientes. Fuera lo raro, sin caso ni ejemplo que lo explique («luna» no es «shirt»), y la palabra de la que avisa «Ojo». */
export const bestOf = (data: SpanishData, ways = data.ways) => [...new Set(ways.filter((w, i) => !i || ((w.when_es || w.examples.length) && !/vulgar|técnico/.test(w.register) && w.en !== data.english?.word)).map((w) => w.en))];
