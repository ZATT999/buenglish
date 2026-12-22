import { PHRASE_RULES, PhraseReply, readEntry, readSpanishEntry, SPANISH_RULES, spanishRequest, SpanishReply, WORD_RULES, wordRequest, WordReply } from "@/lib/ai-schema";
import { search } from "@/lib/dictionary";
import { admit, AiError, ask, failure, status } from "@/lib/groq";
import { isSaying } from "@/lib/labels";
import { lookupSpanish } from "@/lib/spanish";
import { written } from "@/lib/written";

export const maxDuration = 60;

const CACHE = { "Cache-Control": "public, s-maxage=31536000" };
/** Lo que ocupa la respuesta más larga de cada clase, con holgura. */
const ROOM = { word: 4300, phrase: 3000, spanish: 3200 };

/** Lo que se buscó, sin los signos de alrededor. Va dentro de la petición: solo letras, números y puntuación corriente. Un emoji o unas comillas se quitan
    en vez de rechazarla, porque la página ya abrió esa frase. `es`: a una pregunta en español se le dejan los signos, que es lo único que dice que lo es. */
function clean(raw: string, es: boolean): string {
  const s = raw.normalize("NFC").replace(/[\u00AD\u200B-\u200D\u2060\uFEFF]/g, "").replace(/[’‘`´]/g, "'").replace(/[\u2010-\u2015]/g, "-").replace(/[^\p{L}\p{N}' .,;:¿?¡!%$&/+-]+/gu, " ").replace(/\s+/g, " ").trim();
  if (s.length > 80 || !/\p{L}|\d[/%:-]/u.test(s) || /[<>{}\\|^~=_*#@]/.test(raw)) throw new AiError("Escribe una palabra o una frase corta, sin símbolos.", 400);
  return es && /^¿.+ .+\?$/.test(s) ? s : s.replace(/^[\s¿¡,.;:-]+|[\s?!,;:-]+$/g, "").replace(/^([^.]*)\.$/, "$1");
}

/** Una palabra o una frase corta en inglés. */
async function english(word: string, signal: AbortSignal) {
  // La página acaba de buscarla, y así: casi siempre sale de la caché, y a la IA se le cuenta lo mismo que se está viendo
  const found = await search(word, true).catch(() => undefined), data = found?.found ? found.data : undefined;
  // «Give up» se explica como una palabra; «I love it» y «I love you», como lo que se dice entero
  const phrase = data ? isSaying(data) : word.includes(" ");
  return ask({
    name: "ficha", schema: phrase ? PhraseReply : WordReply, system: phrase ? PHRASE_RULES : WORD_RULES, user: wordRequest(word, data, phrase), room: phrase ? ROOM.phrase : ROOM.word, entry: true, careful: phrase, signal,
    read(reply) {
      const e = readEntry(reply, word, data?.translations, phrase);
      if (e === null) throw new AiError(`La IA no reconoce «${word}» como ${phrase ? "una frase en inglés" : "palabra inglesa"}.`, 404);
      return e;
    },
  });
}

/** Cómo se dice en inglés una palabra o una frase corta en español. */
async function spanish(word: string, signal: AbortSignal) {
  const found = await lookupSpanish(word).catch(() => undefined), data = found?.found ? found.data : undefined;
  return ask({
    name: "maneras", schema: SpanishReply, system: SPANISH_RULES, user: spanishRequest(word, data), room: ROOM.spanish, entry: true, careful: true, signal,
    read(reply) {
      const e = readSpanishEntry(reply, word, data?.ways.map((w) => w.en));
      if (e === null) throw new AiError(`La IA no reconoce «${word}» como español.`, 404);
      return e;
    },
  });
}

/** Sin nada, dice si la IA está disponible. Con `w`, la ficha de esa palabra o frase en inglés; con `es`, cómo se dice en inglés. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, es = q.get("es"), asked = es ?? q.get("w");
  if (asked === null) return Response.json(status(), { headers: { "Cache-Control": "no-store" } });
  try {
    admit(req.headers.get("x-code"));
    const word = clean(asked, es !== null), key = `${es === null ? "w" : "es"}:${word}`;
    const known = written.get(key);
    if (known) return Response.json(known, { headers: CACHE });
    const entry = await (es === null ? english : spanish)(word, req.signal);
    // El código protege la cuota, no el contenido: una ficha ya escrita se sirve a cualquiera desde la caché
    written.set(key, entry);
    return Response.json(entry, { headers: CACHE });
  } catch (e) {
    return failure(e);
  }
}
