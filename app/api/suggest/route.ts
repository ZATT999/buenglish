import { SAID_HERE } from "@/lib/colombia";
import { BY_HAND, cleanPhrase, distance, getCounts, near, plain, readMuse, RUDE, RUDE_ES, within, written, type Counts } from "@/lib/dictionary";
import { exactKey, savedSentences, savedSpanish, sayingsFor } from "@/lib/sentence-bank";
import { languageOf, likelier } from "@/lib/language";
import type { Suggestion } from "@/lib/types";

type Found = { w: string; n: number; es?: true };
const muse = async (path: string) => {
  const found = readMuse(await (await fetch(`https://api.datamuse.com/${path}`, { signal: AbortSignal.timeout(2500) })).json());
  if (!found) throw new Error("Datamuse contestó otra cosa");
  return found;
};
const often = (m: { tags?: string[] }) => Number(m.tags?.find((t) => t.startsWith("f:"))?.slice(2) ?? 0);

/** «Sólo», «éste»: esa tilde ya no se pone. */
const OLD_MARK = /^(sólo|ést[aeo]s?|és[aeo]s?|aquéll?[ao]?s?)$/;
/** Lo grosero no se propone: solo si ya se escribió («nig» es el camino a «night»; «put», a «put»). */
const rude = (w: string) => RUDE.test(w) || RUDE_ES.test(w) || /\bbastard/i.test(w);
/** Las españolas salen de la lista de frecuencia: también sin tildes («cancion»), que Datamuse no perdona. */
async function spanishFor(low: string, en: Counts, es: Counts): Promise<Found[]> {
  const p = plain(low), out: Found[] = [];
  for (const [w, n] of es) {
    if (n < 0.5 || out.length >= 12) break; // va de más a menos usada
    // «Tom» y «the» también salen en los subtítulos en español; «vamos.», «dônde» y «thesubfactory», en las frases guardadas no
    if (plain(w).startsWith(p) && (!/[áéíóúñü]/.test(low) || w.startsWith(low)) && /^[a-záéíóúüñ]{2,}$/.test(w) && (en.get(w) ?? 0) < n && !OLD_MARK.test(w) && (!rude(w) || rude(low)) && likelier(w, en, es) === "es" && (await savedSpanish(w)).length) out.push({ w, n, es: true });
  }
  // «cancion» y «canción», «mas» y «más», «vámos» y «vamos»: una sola, la bien escrita
  return out.filter((x) => !out.some((y) => y.w !== x.w && plain(x.w) === plain(y.w) && y.n > (y.w !== plain(y.w) ? 3 : 20) * x.n));
}

/** Las inglesas que más se oyen: Datamuse, que cuenta en libros, no da «what» ni «when» para «wh». */
async function englishFor(low: string, en: Counts, es: Counts): Promise<Found[]> {
  const out: Found[] = [];
  for (const [w, n] of en) {
    if (n < 0.5 || out.length >= 8) break;
    if (w.startsWith(low) && /^[a-z]{2,}$/.test(w) && (!rude(w) || rude(low)) && likelier(w, en, es) !== "es" && (await savedSentences(w)).length) out.push({ w, n });
  }
  return out;
}

/** Lo escrito y lo más usado que empieza así, en los dos idiomas; después, lo que se parece, por si hay un error. */
export async function GET(req: Request) {
  const w = cleanPhrase(new URL(req.url).searchParams.get("s"));
  if (!w) return Response.json([]);
  const low = w.toLowerCase().replace(/[¿?¡!]/g, ""), s = encodeURIComponent(low), many = /[ ']/.test(low), lang = languageOf(low);
  const [starts, alike, en = new Map(), es = new Map()] = await Promise.all([
    muse(`words?sp=${s}*&md=f&max=60`).catch(() => undefined), muse(`sug?s=${s}&max=7`).catch(() => undefined), within(getCounts("en"), 1500), within(getCounts("es"), 1500),
  ]);
  // «me da pe», «chev»: lo de aquí, antes que lo que más sale en las frases traducidas
  const here: Found[] = lang === "en" || low.length < 3 ? [] : SAID_HERE.filter((x) => plain(x).startsWith(plain(low))).map((w, i) => ({ w, n: es.get(w) ?? 9 - i, es: true }));
  const own: Found[] = [...here, ...(!many ? await spanishFor(low, en, es) : lang === "en" ? [] : sayingsFor(low).filter((x) => likelier(x, en, es) === "es").map((w, i): Found => ({ w, n: 5 - i, es: true })))];
  // Primero la más corta y de palabras más corrientes («I'm sorry», antes que «I'm single»), con ventaja para las que están escritas a mano, que son las que más se dicen
  const easy = (s: string) => { const words = exactKey(s).split(" "); return Math.min(...words.map((x) => en.get(x) ?? 0)) / 2 ** words.length; }, mine = many && lang !== "es" ? Object.keys(BY_HAND).filter((x) => x.includes(" ") && exactKey(x).startsWith(exactKey(low))) : [];
  const said: Found[] = !many || lang === "es" ? [] : [...mine.map((w) => ({ w, n: 3 * easy(w) })), ...sayingsFor(low, "en", 20).filter((w) => !rude(w) || rude(low)).map((w) => ({ w, n: easy(w) }))].sort((a, b) => b.n - a.n).slice(0, 10).map(({ w }, i) => ({ w, n: 20 - i }));
  const heard = many ? [] : await englishFor(low, en, es);
  const english: Found[] = heard.concat((starts ?? []).filter((m) => (!rude(m.word) || rude(low)) && /^[a-z' -]+$/i.test(m.word) && often(m) >= 0.5 && ![...own, ...heard].some((x) => plain(x.w) === m.word) && likelier(m.word, en, es) !== "es")
    // Datamuse cuenta en libros; las españolas, en subtítulos: se comparan con la misma medida cuando se puede
    .map((m) => ({ w: m.word, n: en.get(m.word) ?? Math.min(often(m), 3) })));
  const first = (x: Found) => Number(plain(x.w) === plain(low));
  const sorted = [...english, ...said, ...own].sort((a, b) => first(b) - first(a) || b.n - a.n), few = sorted.length < 3;
  // Ninguno de los dos idiomas se queda con toda la lista
  const count = { es: 0, en: 0 }, common = [...sorted.filter((x) => ++count[x.es ? "es" : "en"] <= 5), ...sorted];
  // «becuase»: pocas empiezan así, y la que se quiso escribir está a una o dos letras
  const typo = few && !many && low.length > 3 && Math.max(en.get(low) ?? 0, es.get(low) ?? 0) < 1 ? [...near(low, en).map((w) => ({ w, n: en.get(w) ?? 0 })), ...near(low, es).map((w): Found => ({ w, n: es.get(w) ?? 0, es: true }))].sort((a, b) => distance(low, plain(a.w)) - distance(low, plain(b.w)) || b.n - a.n).slice(0, 4) : [];
  const others: Found[] = [...typo, ...(lang === "es" || said.length ? [] : alike ?? []).filter((m) => (!rude(m.word) || rude(low)) && (many || en.has(m.word)) && likelier(m.word, en, es) !== "es" && (few || distance(low, m.word) < 3)).map((m) => ({ w: m.word, n: 0 }))];
  const list: Suggestion[] = [];
  for (const x of [...common, ...others]) {
    const shown = x.es ? x.w : written(x.w);
    // «what's up» y «What's up?» son la misma; «si» y «sí», no
    if (list.length < 7 && !list.some((y) => y.w === shown || (/[ ']/.test(shown) && exactKey(y.w) === exactKey(shown)))) list.push(x.es ? { w: shown, es: true } : { w: shown });
  }
  // Una fuente caída no se guarda un mes
  const whole = starts && alike && en.size && es.size;
  return Response.json(list, { headers: { "Cache-Control": whole ? "public, s-maxage=2592000" : "no-store" } });
}
