import { after } from "next/server";
import { cacheFor, cleanWord, phrases, settled } from "@/lib/dictionary";

export const maxDuration = 30;

/** Las expresiones de una palabra que tienen significado en español: `Phrase[]`. */
export async function GET(req: Request) {
  const input = cleanWord(new URL(req.url).searchParams.get("w"));
  if (!input) return Response.json({ error: "Escribe una palabra o una frase corta, sin números ni símbolos." }, { status: 400 });
  const { list, partial } = await phrases(input);
  if (partial) after(settled);
  return Response.json(list, { headers: cacheFor(partial) });
}
