import { cleanWord, readMuse, written } from "@/lib/dictionary";

const muse = async (path: string) => {
  const found = readMuse(await (await fetch(`https://api.datamuse.com/${path}`, { signal: AbortSignal.timeout(2500) })).json());
  if (!found) throw new Error("Datamuse contestó otra cosa");
  return found;
};
const often = (m: { tags?: string[] }) => Number(m.tags?.find((t) => t.startsWith("f:"))?.slice(2) ?? 0);

/** La palabra tal cual y las más usadas que empiezan así; después, las que se parecen a lo escrito, por si hay un error. */
export async function GET(req: Request) {
  const w = cleanWord(new URL(req.url).searchParams.get("s"));
  if (!w) return Response.json([]);
  const s = encodeURIComponent(w);
  const [starts, alike] = await Promise.allSettled([muse(`words?sp=${s}*&md=f&max=60`), muse(`sug?s=${s}&max=7`)]);
  const common = starts.status === "fulfilled" ? starts.value.filter((m) => /^[a-z' -]+$/i.test(m.word) && often(m) >= 0.5).sort((a, b) => Number(b.word === w) - Number(a.word === w) || often(b) - often(a)).slice(0, 7) : [];
  const others = alike.status === "fulfilled" ? alike.value : [];
  const list = [...new Set([...common, ...others].map((m) => written(m.word)))].slice(0, 7);
  // Una fuente caída no se guarda un mes
  const whole = starts.status === "fulfilled" && alike.status === "fulfilled";
  return Response.json(list, { headers: { "Cache-Control": whole ? "public, s-maxage=2592000" : "no-store" } });
}
