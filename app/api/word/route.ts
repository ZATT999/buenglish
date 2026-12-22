import { after } from "next/server";
import { cacheFor, cleanWord, lookup, settled, SourceDown } from "@/lib/dictionary";

export const maxDuration = 30;

export async function GET(req: Request) {
  const input = cleanWord(new URL(req.url).searchParams.get("w"));
  if (!input) return Response.json({ error: "Escribe una palabra o una frase corta, sin números ni símbolos." }, { status: 400 });
  try {
    const { partial, ...res } = await lookup(input);
    if (partial) after(settled);
    return Response.json(res, { headers: cacheFor(partial) });
  } catch (e) {
    if (e instanceof SourceDown) return Response.json({ error: "El diccionario de origen no responde ahora. Intenta de nuevo en un momento." }, { status: 502 });
    throw e;
  }
}
