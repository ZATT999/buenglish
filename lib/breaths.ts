// En qué trozos se dice un texto y con qué nombre se guarda cada uno. Puro: lo usan la página (voice.ts) y quien graba (scripts/grabar.ts), y tienen que coincidir.
import { splitSentences } from "./sentences.ts";
import type { Accent, Part } from "./voice.ts";

/** Lo que se dice de un tirón, y a cuál de las partes pedidas pertenece. */
export type Breath = { text: string; of: number; as: Accent | "es"; slow: boolean; ipa?: string; gap: number };

/** Emojis y marcas que una voz leería en voz alta: «cara sonriente», «asterisco». */
const NOISE = /[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\u{1F1E6}-\u{1F1FF}\u200D\uFE0F*_~]+/gu;
const clean = (s: string) => s.replace(NOISE, " ").replace(/ +(?=[,.;:?!](?!\d))/g, "");
const PAUSES = [/[,;:—–](?= )/g, / (?=(?:and|but|so|because|that|which|who|when|while|if|y|pero|porque|que|cuando) )/g, / /g];
/** Una frase muy larga tardaría medio minuto en empezar a sonar: se corta donde se haría una pausa. */
function breaths(s: string): string[] {
  if (s.length <= 140) return [s];
  const head = s.slice(0, 130);
  const at = PAUSES.map((re) => [...head.matchAll(re)].map((m) => m.index + 1).filter((i) => i > 40).at(-1)).find(Boolean) ?? 130;
  return [s.slice(0, at).trim(), ...breaths(s.slice(at).trim())];
}
export const inBreaths = (parts: Part[], accent: Accent, slow: boolean) => parts.flatMap((p, of) =>
  (p.ipa ? [p.text] : splitSentences(clean(p.text)).flatMap(breaths)).map((text, i, all): Breath => ({ text, of, as: p.lang ?? accent, slow: p.slow ?? slow, ipa: p.ipa, gap: (i === all.length - 1 ? p.gap : undefined) ?? 0.25 })));

/** Dos trozos con el mismo nombre suenan igual. */
export const clipId = ({ as, slow, ipa, text }: Pick<Breath, "as" | "slow" | "ipa" | "text">) => `${as}${slow ? " lento" : ""}: ${ipa ?? text}`;

/** Los sonidos de una frase: los mismos que se ven escritos y con los que se califica a la persona. Con los signos que dan la entonación. */
export async function sounds({ text, as: accent, ipa }: Breath): Promise<string> {
  if (ipa) return ipa;
  if (accent === "es") return (await import("./say-es.ts")).sayEs(text);
  const { sayText } = await import("./say.ts");
  const said = (await sayText(text, accent)).flatMap(({ words }) => words.map(({ text, ipa }, i) => {
    const sign = text.match(/[,.;:?!…—–-]+(?=[^\p{L}\p{N}]*$)/u)?.[0] ?? "";
    return ipa + (sign === "." && i < words.length - 1 ? "" : sign); // el punto de «Mr. Smith» no es una pausa
  }));
  return said.some((s) => /\p{L}/u.test(s)) ? said.join(" ") : "";
}
