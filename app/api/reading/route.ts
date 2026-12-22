import { admit, AiError, ask, failure } from "@/lib/groq";
import { find, shelf } from "@/lib/library";
import { cleanTopic, isLevel, readingRequest, ReadingReply, readReading } from "@/lib/reading-ai";
import { written } from "@/lib/written";

export const maxDuration = 60;

const CACHE = { "Cache-Control": "public, s-maxage=31536000" };
/** Tokens del texto más largo, con holgura. A Qwen no se le pueden pedir más de 1.000. */
const ROOM = 950;

/** Un texto corto para decir en voz alta sobre cualquier tema: `Reading`. `n`: 0 el primero; para otro del mismo tema, 1, 2… Primero los escritos a mano; cuando se acaban, la IA. Con `list`, qué hay escrito: `Shelf`. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  try {
    if (q.has("list")) return Response.json(await shelf(), { headers: CACHE });
    const topic = cleanTopic(q.get("topic")), level = q.get("level"), n = Number(q.get("n") ?? 0);
    if (!topic) throw new AiError("Escribe un tema: el café, los viajes, lo que quieras.", 400);
    if (!isLevel(level) || !Number.isInteger(n) || n < 0 || n > 99) throw new AiError("Elige un nivel: fácil, medio o difícil.", 400);
    const own = await find(topic, level);
    const saved = (i: number) => { const r = written.get(`leer:${level}:${i}:${topic}`); return own[i] ?? (r && "stanzas" in r ? r : undefined); };
    const known = saved(n);
    if (known) return Response.json(known, { headers: CACHE });
    admit(req.headers.get("x-code"));
    const before = [...Array(Math.min(n, 5))].flatMap((_, i) => saved(n - 1 - i) ?? []);
    const reading = await ask({
      name: "lectura", schema: ReadingReply, ...readingRequest(topic, level, n, before), room: ROOM, creative: true, signal: req.signal,
      read(reply) {
        const r = readReading(reply);
        if (r === null) throw new AiError("De eso no puedo escribir un texto. Prueba con otro tema: tu comida favorita, un viaje, una serie…", 404);
        return r;
      },
    });
    written.set(`leer:${level}:${n}:${topic}`, reading);
    return Response.json(reading, { headers: CACHE });
  } catch (e) {
    return failure(e);
  }
}
