import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Pair } from "./types.ts";

/**
 * Frases de Tatoeba (CC BY 2.0 FR) de las 13.000 palabras y 450 expresiones más usadas, en `data/frases`. Su servicio atiende más o menos una
 * consulta cada 3 segundos: sin esto, a menudo faltarían los ejemplos y las traducciones saldrían peor ordenadas.
 */
export const bank = { dir: join(process.cwd(), "data", "frases") };
type Shelf = Record<string, [en: string, es: string][]>;
const shelves = new Map<string, Promise<Shelf>>();

export async function savedSentences(word: string): Promise<Pair[]> {
  const key = word.toLowerCase();
  if (!/^[a-z][a-z' ]*$/.test(key)) return [];
  const file = join(bank.dir, `${key.slice(0, 2).padEnd(2, "_").replace(" ", "_")}.json`);
  let shelf = shelves.get(file);
  if (!shelf) shelves.set(file, (shelf = readFile(file, "utf8").then((t) => JSON.parse(t) as Shelf, () => ({}))));
  const all = await shelf;
  return Object.hasOwn(all, key) ? all[key].map(([en, es]) => ({ en, es })) : []; // «constructor» también es una palabra
}
