import { respell, soundsOf, type Sound } from "./pronunciation.ts";

export type Piece = { text: string; ipa: string; hint: string };
export type Syllable = { strong: boolean; /** Empieza otra palabra de una frase. */ word: boolean; pieces: Piece[] };

/** Agrupa los sonidos en las sílabas que marca `respell`: «ol-DHOU», «guiv AP». */
export function syllablesOf(ipa: string): Syllable[] {
  const said = respell(ipa), sounds = soundsOf(ipa);
  if (sounds.map((s) => s.es).join("") !== said.replace(/[- ]/g, "").toLowerCase()) return [{ strong: false, word: false, pieces: sounds.map(piece) }];
  let i = 0;
  return [...said.matchAll(/([- ]?)([^- ]+)/g)].map(([, gap, text], _, all) => {
    const pieces: Piece[] = [];
    for (let n = 0; n < text.length; n += sounds[i++].es.length) pieces.push(piece(sounds[i]));
    return { strong: all.length === 1 || text !== text.toLowerCase(), word: gap === " ", pieces };
  });
}
const piece = (s: Sound): Piece => ({ text: s.es, ipa: s.ipa, hint: s.hint });

// De lo más ajeno al español a lo más parecido: decide qué sonido se explica de entrada.
const HARD = "θ ð æ ʌ ɜː ɝ ɪ ʊ z v ʃ ʒ dʒ ɚ ə ɹ ŋ h ɾ ɔː ɒ ɑː ɔ ɑ oʊ əʊ iː uː w j".split(" ");
export function hardest(pieces: Piece[]): number {
  const rank = (p: Piece) => {
    const at = HARD.findIndex((h) => p.ipa.startsWith(h));
    return at < 0 ? HARD.length : at;
  };
  return pieces.reduce((best, p, i) => (rank(p) < rank(pieces[best]) ? i : best), 0);
}
