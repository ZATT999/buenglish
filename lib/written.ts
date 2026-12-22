import type { AiEntry } from "./ai-schema.ts";

/** Fichas que la IA ya escribió. En Vercel las guarda el CDN; esto evita gastar cuota dos veces al usarla en el propio equipo. */
type Written = { entry: AiEntry; /** Del modelo de reserva */ spare: boolean };
const entries = new Map<string, Written>();
export const written = {
  get: (word: string) => entries.get(word),
  set(word: string, entry: Written) {
    if (entries.size >= 500) entries.delete(entries.keys().next().value!);
    entries.set(word, entry);
  },
  clear: () => entries.clear(),
};
