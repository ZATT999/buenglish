import { after } from "next/server";
import { cacheFor, settled, SourceDown } from "@/lib/dictionary";
import { lookupSpanish } from "@/lib/spanish";

export const maxDuration = 30;

/** Una palabra o frase corta en español: `SpanishResponse`. */
export async function GET(req: Request) {
  try {
    const found = await lookupSpanish(new URL(req.url).searchParams.get("w"));
    if (!found) return Response.json({ error: "Escribe una palabra o una frase corta." }, { status: 400 });
    const { partial, ...res } = found;
    if (partial) after(settled);
    return Response.json(res, { headers: cacheFor(partial) });
  } catch (e) {
    if (e instanceof SourceDown) return Response.json({ error: "El diccionario de origen no responde ahora. Intenta de nuevo en un momento." }, { status: 502 });
    throw e;
  }
}
