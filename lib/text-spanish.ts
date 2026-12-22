// ¿Esta frase de un texto está en español? Solo para no inventarle una pronunciación inglesa mientras responde la IA, que es quien lo dice de verdad.
import { languageOf } from "./language.ts";

const lean = (s: string) => { const lang = languageOf(s); return lang ? (lang === "es" ? 1 : -1) : 0; };
/** `all`: las demás frases del texto, que deciden si esta sola no alcanza. */
export const looksSpanish = (s: string, all: string[] = []) => (lean(s) || all.reduce((sum, x) => sum + lean(x), 0)) > 0;
