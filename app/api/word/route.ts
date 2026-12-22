import { after } from "next/server";
import { cacheFor, search, settled, SourceDown } from "@/lib/dictionary";

export const maxDuration = 30;

/** `en`: quiere la inglesa aunque esa palabra se use más en español («sin», «pie»). */
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  try {
    const found = await search(params.get("w"), params.has("en"));
    if (!found) return Response.json({ error: "Escribe una palabra o una frase corta." }, { status: 400 });
    const { partial, ...res } = found;
    if (partial) after(settled);
    return Response.json(res, { headers: cacheFor(partial) });
  } catch (e) {
    if (e instanceof SourceDown) return Response.json({ error: "El diccionario de origen no responde ahora. Intenta de nuevo en un momento." }, { status: 502 });
    throw e;
  }
}
