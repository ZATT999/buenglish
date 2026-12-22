import type { AiEntry } from "./ai-schema.ts";
import type { Reading } from "./reading.ts";
import type { AiSpanish } from "./types.ts";

/** Fichas y lecturas que la IA ya escribió. En Vercel las guarda el CDN; esto evita gastar cuota dos veces al usarla en el propio equipo. */
type Entry = AiEntry | AiSpanish | Reading;
const entries = new Map<string, Entry>();
export const written = {
  /** La clave lleva el idioma: «w:actual» y «es:actual» son dos fichas. */
  get: (word: string) => entries.get(word),
  set(word: string, entry: Entry) {
    if (entries.size >= 500) entries.delete(entries.keys().next().value!);
    entries.set(word, entry);
  },
  clear: () => entries.clear(),
};
