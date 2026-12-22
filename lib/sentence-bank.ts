import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Pair } from "./types.ts";

/**
 * Frases de Tatoeba (CC BY 2.0 FR). Su servicio atiende más o menos una consulta cada 3 segundos: sin esto, a menudo faltarían los ejemplos y las
 * traducciones saldrían peor ordenadas. En `data`:
 * - `frases`: por palabra inglesa, las 13.000 más usadas y 450 expresiones.
 * - `frases-es`: por palabra española, las 12.800 más usadas.
 * - `dichos.txt` y `dichos-en.txt`: las frases cortas que más veces están traducidas en cada idioma, para sugerirlas.
 * - `locuciones.txt`: las del Wiktionary (CC BY-SA), una por línea.
 * - `exactas`: 42.000 frases cortas, repartidas dos veces: por lo que dicen en inglés y por lo que dicen en español.
 */
export const bank = { dir: join(process.cwd(), "data") };
const files = new Map<string, Promise<unknown>>();
function open<T>(empty: T, ...path: string[]): Promise<T> {
  const file = join(/* turbopackIgnore: true */ bank.dir, ...path); // sin el aviso, cada función se llevaría el proyecto entero; `data` ya va en next.config
  let read = files.get(file);
  if (!read) files.set(file, (read = readFile(file, "utf8").then((t) => JSON.parse(t) as T, () => empty)));
  return read as Promise<T>;
}
type Row = [en: string, es: string];
const pairs = (rows: Row[]) => rows.map(([en, es]) => ({ en, es }));
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

async function shelf(folder: string, key: string): Promise<Pair[]> {
  const all = await open<Record<string, Row[]>>({}, folder, `${plain(key).slice(0, 2).padEnd(2, "_").replace(" ", "_")}.json`);
  return Object.hasOwn(all, key) ? pairs(all[key]) : []; // «constructor» también es una palabra
}
export const savedSentences = async (word: string) => (/^[a-z][a-z' ]*$/i.test(word) ? shelf("frases", word.toLowerCase()) : []);
export const savedSpanish = async (word: string) => (/^\p{L}+$/u.test(word) ? shelf("frases-es", word.toLowerCase()) : []);

const NOT: Record<string, string> = { cant: "can not", cannot: "can not", wont: "will not", shant: "shall not" }, FULL: Record<string, string> = { im: "i am", ive: "i have", youre: "you are", theyre: "they are", gonna: "going to", wanna: "want to", gotta: "got to" };
/** Igual para dos maneras de escribir la misma frase: sin mayúsculas, signos ni tildes, y con las contracciones abiertas («what's» y «what is»). */
export const exactKey = (s: string) =>
  plain(s).replace(/[’‘`´]/g, "'").replace(/\b(what|that|it|there|here|who|where|how|he|she)'?s\b/g, (m, w) => (/'/.test(m) || /^(what|that)$/.test(w) ? `${w} is` : m)).replace(/'(m|re|ve|ll)\b/g, (_, e: string) => ({ m: " am", re: " are", ve: " have", ll: " will" })[e]!).replace(/'/g, "")
    .replace(/[^a-z0-9]+/g, " ").trim().split(" ").map((w) => FULL[w] ?? NOT[w] ?? (/^(do|does|did|is|are|was|were|has|have|had|could|would|should|must)nt$/.test(w) ? `${w.slice(0, -2)} not` : w)).join(" ");
const sayings: Partial<Record<"en" | "es", string[]>> = {};
/** Frases corrientes que empiezan así, las más comunes primero. */
export function sayingsFor(start: string, lang: "en" | "es" = "es", max = 5): string[] {
  if (!sayings[lang]) try { sayings[lang] = readFileSync(join(/* turbopackIgnore: true */ bank.dir, lang === "es" ? "dichos.txt" : "dichos-en.txt"), "utf8").split("\n"); } catch { sayings[lang] = []; }
  const p = exactKey(start);
  return sayings[lang]!.filter((s) => exactKey(s).startsWith(p)).slice(0, max);
}
let listed: Set<string> | undefined;
/** ¿Es una locución, un «phrasal verb» o un refrán del Wiktionary? Saberlo sin red hace que una frase cualquiera abra al instante. */
export function isListed(s: string): boolean {
  if (!listed) try { listed = new Set(readFileSync(join(/* turbopackIgnore: true */ bank.dir, "locuciones.txt"), "utf8").split("\n")); } catch { listed = new Set(); }
  return listed.has(s.toLowerCase());
}
/** En cuál de los 64 archivos está. */
export const drawer = (key: string) => String([...key].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 64, 0)).padStart(2, "0");

/** Las frases guardadas que dicen exactamente eso en ese idioma. */
export async function exact(text: string, lang: "en" | "es"): Promise<Pair[]> {
  const key = exactKey(text);
  if (!key) return [];
  return pairs((await open<Row[]>([], "exactas", lang, `${drawer(key)}.json`)).filter((r) => exactKey(r[lang === "en" ? 0 : 1]) === key));
}
