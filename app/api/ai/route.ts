import { readEntry, WORD_RULES, wordRequest, WordReply } from "@/lib/ai-schema";
import { cleanWord, lookup } from "@/lib/dictionary";
import { admit, AiError, ask, failure, status } from "@/lib/groq";
import { written } from "@/lib/written";

export const maxDuration = 60;

/** Lo que escribió el modelo de reserva se vuelve a pedir al día siguiente, a ver si contesta uno mejor. */
const cache = (spare: boolean) => (spare ? { "Cache-Control": "public, s-maxage=86400", "X-Provisional": "1" } : { "Cache-Control": "public, s-maxage=31536000" }) as Record<string, string>;

/** Sin `w`, dice si la IA está disponible. Con `w`, la ficha de esa palabra. */
export async function GET(req: Request) {
  const w = new URL(req.url).searchParams.get("w");
  if (w === null) return Response.json(status(), { headers: { "Cache-Control": "no-store" } });
  try {
    admit(req.headers.get("x-code"));
    const word = cleanWord(w);
    if (!word) throw new AiError("Escribe una palabra o una frase corta, sin números ni símbolos.", 400);
    const known = written.get(word);
    if (known) return Response.json(known.entry, { headers: cache(known.spare) });
    // La página acaba de buscar la palabra: casi siempre sale de la caché
    const found = await lookup(word).catch(() => undefined), data = found?.found ? found.data : undefined;
    const result = await ask({
      name: "ficha", schema: WordReply, system: WORD_RULES, user: wordRequest(word, data), room: 4300, signal: req.signal,
      read(reply, spare) {
        const e = readEntry(reply, word, data?.translations);
        if (e === null) throw new AiError(`La IA no reconoce «${word}» como palabra inglesa.`, 404);
        return e && { entry: e, spare };
      },
    });
    // El código protege la cuota, no el contenido: una ficha ya escrita se sirve a cualquiera desde la caché
    written.set(word, result);
    return Response.json(result.entry, { headers: cache(result.spare) });
  } catch (e) {
    return failure(e);
  }
}
