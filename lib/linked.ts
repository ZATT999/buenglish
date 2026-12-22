// Lo que cambia al hablar de corrido en inglés de EE. UU.: «going to» suena «gonna», «tell him» suena «tellim». Son reglas de sonidos, no IA:
// cada una mira qué suena a cada lado, si la palabra lleva fuerza y si hay una pausa en medio. Donde una no es segura, no dice nada.
import { respell } from "./pronunciation.ts";
import type { SaidWord } from "./types.ts";

export type Link = {
  /** Palabras del renglón que se juntan, las dos incluidas. */
  from: number;
  to: number;
  /** «going to» */
  text: string;
  /** Cómo suena, para leerlo en español: «GA-na» */
  say: string;
  /** Los sonidos exactos, para que la voz lo diga así. */
  ipa: string;
  /** Qué pasa, en español y en una frase que la guía también dice en voz alta: con lo inglés entre «» y, si se puede, una sola vez. */
  why: string;
};
/** `sharp`: cuánto sorprende al oído. `glued`: se dicen sin separación, así que otra unión puede sumarse. */
type Change = { from: number; to: number; sharp: number; why: string; ipa?: string; glued?: boolean };

const V = "aeiouæɑɔəɛɜɝɚɪʊʌ";
const OPENS = new RegExp(`^[ˈˌ]?[${V}]`), CLOSES = new RegExp(`(?:tʃ|dʒ|[^${V}ːˈˌ ])$`), TAP = new RegExp(`(?<=[${V}]ː?)(?<![ɚɝ])[td]$`);

/** Verbos que siguen a «going to» y no pueden ser un lugar: «going to work» a veces es ir al trabajo. */
const VERBS = "be|have|do|say|get|make|go|know|take|see|come|think|look|want|give|use|find|tell|ask|seem|feel|try|leave|call|keep|let|begin|help|talk|turn|start|show|hear|play|run|move|like|live|believe|hold|bring|happen|write|sit|stand|lose|pay|meet|continue|set|learn|change|lead|understand|watch|follow|stop|create|speak|read|allow|add|spend|grow|open|walk|win|offer|remember|love|consider|buy|wait|serve|die|send|expect|build|stay|fall|cut|reach|kill|suggest|raise|pass|sell|need|decide|pull|return|explain|hope|carry|break|receive|agree|hit|produce|eat|cover|catch|draw|choose|cause|listen|realize|close|save|drive|rain|snow|cry|drink|wear|fight|throw|push|miss|enjoy|wash|clean|cook|finish|sing|teach|travel|visit|fix|check|pick|answer|invite|order|forget|hurt|wake|marry|explode|laugh|smile|ride|fly|swim|climb|jump|hide|steal|lie|join|share|study|plan|become|prove|end|put|quit|scream|shut|solve|surprise|tear|touch|treat|worry|yell";
/** Lo que se junta tanto que ya tiene su propia forma: las palabras, cómo suenan, cómo lo escribe la gente y cuánto sorprende. «·» va delante de lo que empieza por vocal y «,» marca una pausa. */
const SAYINGS = ([
  [`going to (?=·?(?:${VERBS}) )`, "ˈɡʌnə", "gonna", 99], ["(?<! who .*)(?<= )want to (?!,)", "ˈwɔnə", "wanna", 97], ["(?<=(?:[a-z]'(?:ve|s)| ·?ha(?:ve|s)) )got to (?!,|the |·?an? |my |your |this |that )", "ˈɡɑɾə", "gotta", 96],
  ["what ·are you (?=·?[a-z]+ing )", "ˈwʌtʃə", "whatcha", 95], ["(?<= ·i )don't know ", "dəˈnoʊ", "dunno", 94], ["let me (?!,)", "ˈlɛmi", "lemme", 93], ["give me (?!,)", "ˈɡɪmi", "gimme", 92], ["what do you (?!,)", "ˈwʌɾəjə", "whaddaya", 91],
  ["·a lot ·of (?![·,])", "əˈlɑɾə", "a lotta", 90], ["kind ·of (?![·,]|you )", "ˈkaɪndə", "kinda", 90], ["sort ·of (?![·,])", "ˈsɔːɹɾə", "sorta", 90], ["·out ·of (?![·,])", "ˈaʊɾə", "outta", 89], ["cup ·of (?![·,])", "ˈkʌpə", "cuppa", 88], ["bunch ·of (?![·,])", "ˈbʌntʃə", "buncha", 88], ["couple ·of (?![·,])", "ˈkʌpələ", "coupla", 88], ["lots ·of (?![·,])", "ˈlɑtsə", "lotsa", 88],
  ["have to (?!,)", "ˈhæftə", "", 85], ["has to (?!,)", "ˈhæstə", "", 85], ["come ·on (?=,)", "kəˈmɑːn", "c'mon", 84],
] as [string, string, string, number][]).map(([re, ipa, written, sharp]) => ({ re: new RegExp(`(?<= )${re}`, "g"), ipa, written, sharp }));
const HE = /^(?:he|him|his|her|he's|he'll|he'd|himself|herself)$/, YOU = /^(?:you|your|yourself|you're|you'll|you'd|you've)$/;
/** Pierden la «t» delante de otra consonante. «can't» no está: sin ella parecería «can». */
const LOSE_T = /^(?:just|last|next|first|must|most|best|almost|(?:do|did|does|wo|is|are|was|were|has|have|had|would|could|should)n't)$/;
const HELPERS = /^(?:did|would|could|should|(?:do|did|wo|ca|are|would|could|should)n't)$/;
/** Se pegan a la palabra de antes: «pick up», «turn it off». */
const PARTICLE = /^(?:up|out|on|off|in|away|around|over|about|at|it|us|along|again|all)$/;

/** «ˈpɪk» y «ˈʌp» → «ˈpɪˈkʌp»: la consonante abre la sílaba siguiente. Si detrás viene otra consonante, cada palabra por su lado. */
function join(a: string, b: string): string {
  if (!OPENS.test(b)) return `${a} ${b}`;
  const end = a.match(CLOSES)?.[0] ?? "";
  return /^[ˈˌ]/.test(b) ? a.slice(0, a.length - end.length) + b[0] + end + b.slice(1) : a + b;
}
/** Dichas solas, dos palabras sin fuerza también apoyan la voz en una sílaba: la primera que no sea la vocal débil. */
function lean(ipa: string): string {
  if (/ˈ/.test(ipa)) return ipa;
  const at = Math.max(0, ipa.search(new RegExp(`[${V.replace(/[əɚ]/g, "")}]`))), start = ipa.slice(0, at).match(new RegExp(`(?:tʃ|dʒ|[^${V}ː])?$`))![0];
  return `${ipa.slice(0, at - start.length)}ˈ${ipa.slice(at - start.length)}`;
}
const bare = (text: string) => text.replace(/[’‘]/g, "'").replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}]+$/gu, "");

/** `heard`: cómo suena cada palabra dicha de corrido; las que se funden con la anterior quedan vacías. `last`: lo mismo si ahí se deja de hablar. */
function run(words: SaidWord[]): { heard: string[]; last: string[]; changes: Change[] } {
  const W = words.map((x, i) => ({
    w: bare(x.text).toLowerCase(), said: `«${bare(x.text)}»`, ipa: x.ipa,
    /** Detrás hay una pausa, o termina el renglón. */
    gap: i === words.length - 1 || !words[i + 1].ipa || /[,.;:!?…)\]—–]["'”’»]*$/.test(x.text) || /^["“‘«(\[—–]/.test(words[i + 1].text),
  }));
  const heard = words.map((x) => x.ipa), last = [...heard], changes: Change[] = [], fused = new Set<number>();

  // Frases hechas. Cada palabra va entre espacios: su número es el de las que tiene delante
  const line = ` ${W.map((x) => (OPENS.test(x.ipa) ? "·" : "") + (x.w || "_") + (x.gap ? " ," : "")).join(" ")} `;
  const nth = (at: number) => line.slice(0, at).split(" ").filter((s) => s && s !== ",").length;
  for (const { re, ipa, written, sharp } of SAYINGS) for (const m of line.matchAll(re)) {
    const from = nth(m.index), to = from + m[0].trim().split(" ").length - 1, text = `«${words.slice(from, to + 1).map((x) => bare(x.text)).join(" ")}»`;
    changes.push({ from, to, sharp, why: written ? `Al hablar rápido, ${text} se queda en «${written}».` : `${text} se dice junto, como si fuera una sola palabra.` });
    for (let i = from; i <= to; i++) { heard[i] = last[i] = i === from ? ipa : ""; fused.add(i); }
  }

  for (let i = 0; i + 1 < W.length; i++) {
    const a = { ...W[i], ipa: heard[i] }, b = W[i + 1], end = a.ipa.match(CLOSES)?.[0];
    if (a.gap || !end || end === "ɹ" || fused.has(i) || fused.has(i + 1) || (/^h[^ˈ]*$/.test(a.ipa) && i > 0 && !W[i - 1].gap)) continue; // «see him at all», «it has ever»: ahí la «h» unas veces suena y otras no
    const add = (sharp: number, why: string, more: Partial<Change> = {}) => changes.push({ from: i, to: i + 1, sharp, why, ...more });
    const next = b.ipa.replace(/^[ˈˌ]/, "");
    /** Entre vocales, la «t» y la «d» son un golpecito de la lengua: la «r» de «cara». */
    const tap = a.ipa.replace(TAP, "ɾ"), tapped = `la «${end}» de ${a.said} suena como la «r» de «cara»`, both = `${a.said.slice(0, -1)} ${b.said.slice(1)}`;
    const set = (first: string, second: string) => { heard[i] = first; heard[i + 1] = last[i + 1] = second; if (!second) fused.add(i).add(i + 1); };

    if (YOU.test(b.w) && /^[td]$/.test(end) && a.w !== "and") {
      add(HELPERS.test(a.w) ? 87 : 78, `${both} se dice junto, con un sonido de «${end === "t" ? "ch»" : "y» fuerte"}.`);
      set(a.ipa.slice(0, -1) + (end === "t" ? "tʃ" : "dʒ") + (b.w !== "you" ? b.ipa.slice(1) : b.gap ? "uː" : "ə"), "");
    } else if (b.w === "have" && b.ipa === "əv") {
      add(82, "«have» casi desaparece y se pega a la palabra de antes.", { glued: true });
      set(tap, b.ipa);
    } else if (HE.test(b.w) && /^h/.test(b.ipa) && !/nt$/.test(a.ipa)) { // en «want him» también se puede perder la «t»
      add(76, `La «h» de ${b.said} no se oye${tap === a.ipa ? "" : `, y la «${end}» de antes suena como la «r» de «cara»`}.`, { glued: true });
      set(tap, b.ipa.slice(1));
    } else if (b.w === "them" && b.ipa === "ðəm" && !/(?:[ðθv]|nt)$/.test(a.ipa)) {
      add(74, "«them» pierde el comienzo y se pega a la palabra de antes.", { glued: true });
      set(tap, "əm");
    } else if (OPENS.test(b.ipa) && tap !== a.ipa && b.w !== "and") { // «bread and» se dice con la nariz, sin ese golpecito
      add(70, `L${tapped.slice(1)}.`, { glued: true });
      set(tap, b.ipa);
    } else if (b.w === "and" && b.ipa === "ən" && !b.gap) add(50, "«and» se queda en una «n» corta, pegada a la palabra de antes.", { to: i + 2 });
    else if (LOSE_T.test(a.w) && !/^[thjɹ]/.test(next) && !OPENS.test(next)) {
      add(48, `La «t» de ${a.said} casi no se oye cuando sigue otra consonante.`);
      set(a.ipa.slice(0, -1), b.ipa);
    } else if (next.startsWith(end) && !/^[td][ʃʒ]/.test(next) && end.length === 1 && a.w !== "and") { // «and nobody»: se lee una «d» y una «n», no dos iguales
      add(40, b.w === "to" ? `${both} se dice junto: la «t» suena una sola vez.` : `${both} se dice junto: el sonido del medio es el mismo y suena una sola vez.`, { ipa: a.ipa.slice(0, -1) + b.ipa });
      set(a.ipa.slice(0, -1), b.ipa);
    } else if (OPENS.test(b.ipa) && end !== "ŋ" && !/nt$|[ɹɚɝ]ː?[td]$/.test(a.ipa) && b.w !== "and")
      add(PARTICLE.test(b.w) && /ˈ/.test(a.ipa) ? 34 : a.w === "an" ? 32 : /ˈ/.test(b.ipa) ? 26 : /ˈ/.test(a.ipa) ? 24 : 10, `El final de ${a.said} se pega a la vocal que sigue, como si fuera una sola palabra.`, { glued: true });
  }
  return { heard, last, changes };
}

/** Lo que se junta en un renglón, de lo que más sorprende al oído a lo que menos. Ninguna palabra sale en dos. */
export function linksOf(words: SaidWord[]): Link[] {
  const { heard, last, changes } = run(words), used = new Set<number>();
  // «pick it up»: si la del medio va sin fuerza, las tres se oyen como una
  const three = changes.filter((x) => x.glued && !/ˈ/.test(heard[x.to])).flatMap((x) => changes.filter((y) => y.glued && y.from === x.to).map((y): Change => {
    const { why } = x.sharp > y.sharp ? x : y;
    return { from: x.from, to: y.to, sharp: Math.max(x.sharp, y.sharp) + 1, why: /^El final/.test(why) ? "Las tres se dicen pegadas, como si fueran una sola palabra." : `Las tres se dicen pegadas: ${why[0].toLowerCase()}${why.slice(1)}` };
  }));
  return [...three, ...changes].sort((a, b) => b.sharp - a.sharp || a.from - b.from).flatMap(({ from, to, why, ipa }) => {
    const all = words.slice(from, to + 1).map((_, k) => from + k), sound = lean(ipa ?? all.map((i) => (i < to ? heard : last)[i]).filter(Boolean).reduce(join));
    if (all.some((i) => used.has(i))) return [];
    all.forEach((i) => used.add(i));
    return [{ from, to, text: all.map((i) => bare(words[i].text)).join(" "), say: respell(sound), ipa: sound, why }];
  });
}

/** De qué regla sale una unión, para no explicar dos veces lo mismo: «gonna» es una, y todas las «t» que suenan como «r», otra. */
export const ruleOf = ({ why, text }: Link): string =>
  (why.startsWith("Al hablar rápido") ? text : why.replace(/«[^»]*»/g, "«»").replace(/^Las tres se dicen pegadas[:,] /, "").replace(/, y la .*/, "")).toLowerCase().replace(/\.$/, "");

/** Cómo suena cada palabra dicha de corrido, para que la voz diga el renglón como lo diría un nativo. Las que se funden con la anterior quedan vacías. */
export const flowing = (words: SaidWord[]): string[] => run(words).heard;
