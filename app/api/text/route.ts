import { readText, TEXT_RULES, TextReply, textRequest } from "@/lib/ai-schema";
import { admit, AiError, ask, failure, tokens } from "@/lib/groq";
import { MAX_TEXT, splitSentences } from "@/lib/sentences";

export const maxDuration = 60;

/** Tokens de la respuesta, medidos en respuestas reales y con holgura: el resumen, y lo que ocupa explicar cada frase según su largo. */
const BASE = 150, EACH = 330, PER_TOKEN = 5;
const MOST = 6, ROOM = 3800;

/**
 * Explica un texto por tandas: desde la frase `from` (0 si falta), las que quepan en la cuota o `count` como mucho.
 * `next` es la siguiente por explicar, o null si ya no quedan.
 */
export async function POST(req: Request) {
  try {
    const { text, from = 0, count = MOST, code } = ((await req.json().catch(() => null)) ?? {}) as { text?: unknown; from?: unknown; count?: unknown; code?: unknown };
    admit(code);
    if (typeof text !== "string" || !/\p{L}/u.test(text)) throw new AiError("Escribe una frase en inglés o en español.", 400);
    if (text.length > MAX_TEXT) throw new AiError(`El texto tiene ${text.length} caracteres y la IA explica hasta ${MAX_TEXT} de una vez. Pégalo por partes.`, 413);
    const all = splitSentences(text);
    if (!Number.isInteger(from) || !Number.isInteger(count) || !all[from as number] || (count as number) < 1) throw new AiError("Esa frase no está en el texto.", 400);

    const start = from as number, stop = Math.min(all.length, start + Math.min(count as number, MOST));
    let to = start, room = BASE;
    while (to < stop) {
      const more = EACH + PER_TOKEN * tokens(all[to]);
      if (to > start && room + more > ROOM) break;
      room += more;
      to++;
    }
    const analysis = await ask({
      name: "texto", schema: TextReply, system: TEXT_RULES, user: textRequest(all, start, to), room, signal: req.signal,
      read: (reply) => readText(reply, all, start, to),
    });
    const next = start + analysis.sentences.length;
    return Response.json({ analysis, next: next < all.length ? next : null }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return failure(e);
  }
}
