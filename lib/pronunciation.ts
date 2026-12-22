// Convierte AFI (IPA) en una escritura aproximada para hispanohablantes.
export type Sound = { ipa: string; es: string; vowel: boolean; hint: string };
export type Accent = "us" | "uk";
type Row = [ipa: string, es: string, hint: string];

const VOWELS: Row[] = [
  ["eɪ", "ei", "Como «ei» en «seis»."],
  ["aɪ", "ai", "Como «ai» en «aire»."],
  ["ɔɪ", "oi", "Como «oi» en «oigo»."],
  ["aʊ", "au", "Como «au» en «auto»."],
  ["oʊ", "ou", "Empieza en «o» y cierra hacia «u»."],
  ["əʊ", "ou", "Británico: parecido a «ou», empezando con la boca más relajada."],
  ["ɪə", "ia", "Una «i» corta que se relaja hacia «a»."],
  ["eə", "ea", "Una «e» que se relaja hacia «a»."],
  ["ɛə", "ea", "Una «e» que se relaja hacia «a»."],
  ["eː", "ea", "Una «e» larga y abierta que se relaja hacia «a»."],
  ["ɛː", "ea", "Una «e» larga y abierta que se relaja hacia «a»."],
  ["ʊə", "ua", "Una «u» corta que se relaja hacia «a»."],
  ["iː", "ii", "«i» larga y tensa, con los labios estirados."],
  ["uː", "uu", "«u» larga, con los labios redondeados."],
  ["ɑː", "aa", "«a» larga, con la boca bien abierta."],
  ["ɔː", "oo", "Una «o» larga y abierta, con los labios redondeados. No es una «u»."],
  ["ɜː", "er", "Vocal central larga: lengua en el medio, labios relajados. En el Reino Unido la «r» no suena."],
  ["ɜ", "er", "Vocal central: lengua en el medio, labios relajados."],
  ["ɝ", "er", "Vocal central con la «r» inglesa pegada."],
  ["ɚ", "er", "Vocal débil con la «r» inglesa pegada."],
  ["æ", "ae", "Un solo sonido entre «a» y «e»: abre la boca como para «a» e intenta decir «e»."],
  ["ʌ", "a", "«a» corta y seca, con la boca poco abierta."],
  ["ɑ", "aa", "«a» larga, con la boca bien abierta."],
  ["ɒ", "o", "«o» corta y muy abierta."],
  ["ɔ", "o", "«o» abierta."],
  ["ə", "a", "Schwa: la vocal más débil del inglés. Casi no se pronuncia."],
  ["ɪ", "i", "«i» corta y floja, que tira hacia «e». No es la «i» del español."],
  ["i", "ii", "Como la «i» del español, más tensa y con los labios estirados."],
  ["ʊ", "u", "«u» corta y relajada, que tira hacia «o»."],
  ["u", "uu", "Como la «u» del español, con los labios redondeados."],
  ["ɛ", "e", "Como «e» en «perro»."],
  ["e", "e", "Como «e» en «perro»."],
  ["a", "a", "Como la «a» del español."],
  ["o", "o", "Como la «o» del español."],
];
const CONSONANTS: Row[] = [
  ["tʃ", "ch", "Como «ch» en «chico»."],
  ["dʒ", "dy", "Como una «y» fuerte: empieza tocando el paladar, como «d» + «y»."],
  ["θ", "th", "Lengua entre los dientes y sopla sin voz: la «z» de España."],
  ["ð", "dh", "Lengua entre los dientes con voz: la «d» suave de «cada»."],
  ["ʃ", "sh", "Como cuando pides silencio: «shhh»."],
  ["ʒ", "zh", "«sh» con voz, como la «y» argentina."],
  ["ŋ", "ng", "La «n» de «tengo», sin que suene una «g» clara al final."],
  ["ɹ", "r", "La lengua se curva hacia atrás y no toca nada. No vibra."],
  ["ɾ", "r", "La «t» americana entre vocales: suena como la «r» de «cara»."],
  ["h", "j", "Solo aire, como una «j» muy suave."],
  ["v", "v", "Dientes de arriba sobre el labio de abajo, con voz. No es «b»."],
  ["z", "z", "Una «s» con zumbido, como una abeja."],
  ["j", "y", "Como la «i» de «hielo»."],
  ["w", "w", "Como «u» en «hueco», con los labios redondeados."],
  ["ɡ", "g", "Como «g» en «gato»."],
  ["l", "l", "Como la «l» del español; al final de palabra suena más oscura."],
  ["p", "p", "Como la «p», con un golpe de aire al inicio de palabra."],
  ["t", "t", "Con la punta de la lengua detrás de los dientes, no sobre ellos."],
  ["k", "k", "Como «c» en «casa», con un golpe de aire al inicio de palabra."],
  ["b", "b", "Cierra los labios por completo, siempre."],
  ["d", "d", "Con la punta de la lengua detrás de los dientes, no sobre ellos."],
  ["f", "f", "Como la «f» del español."],
  ["s", "s", "Como la «s» del español, sin añadir una «e» antes."],
  ["m", "m", "Cierra los labios, también al final de palabra."],
  ["n", "n", "Como la «n» del español."],
  ["x", "j", "Como la «j» del español."],
];
const TABLE = [...VOWELS.map((r) => ({ r, vowel: true })), ...CONSONANTS.map((r) => ({ r, vowel: false }))].sort((a, b) => b.r[0].length - a.r[0].length);
const V = "ɪiʊuɛeəɜɝɚæʌɑɒɔao";

// Lleva las notaciones de cada fuente a los símbolos de la tabla
const SYMBOLS: [RegExp, string][] = [
  [/a\u0308/g, "ɑ"], [/[\u0361\u035c]/g, ""], [/ʧ/g, "tʃ"], [/ʤ/g, "dʒ"],
  [/([lmnɫ])[\u0329\u030d]/g, "ə$1"], [/[ɹr][\u0329\u030d]|ə˞/g, "ɚ"], [/ɜ˞/g, "ɝ"], [/˞+/g, "ɹ"], [/ʳ/g, "(ɹ)"], [/ᵊ/g, "ə"],
  [/ʔ(?=\.?ə[nl])/g, "t"], [/[\u0300-\u036fʰʱʷʲˠˤˀʼⁿˑ˔]/g, ""], [/['′ʹ]/g, "ˈ"], [/:/g, "ː"], [/‿/g, " "], [/·/g, "."],
  [/g/g, "ɡ"], [/ɫ/g, "l"], [/[rɻ]/g, "ɹ"], [/ɱ/g, "m"], [/ʍ|\(h\)w|hw/g, "w"], [/[ɘǝ]/g, "ə"], [/[ɨᵻı]/g, "ɪ"], [/[ᵿɵ]/g, "ʊ"], [/ε/g, "ɛ"], [/ɐ/g, "ʌ"],
  // La notación británica moderna escribe los diptongos con «j» y «w»
  [/[aɑʌæ]j|[ɑʌ]ɪ|əɪ(?!ŋ)|ɑe/g, "aɪ"], [/(t|d)[ʃʒ](?=ɹ)/g, "$1"], [/[eɛ]j|[ɛæ]ɪ/g, "eɪ"], [/eɪ(?=ŋ)/g, "æ"], [/[ɔo]j|oɪ/g, "ɔɪ"], [/[aæɑ]w|[æɑ]ʊ/g, "aʊ"], [/əw|əʉ/g, "əʊ"], [/ow/g, "oʊ"], [/[ʉuʊ]w|ʉː?/g, "uː"], [new RegExp(`[ɪi]j(?![${V}])`, "g"), "iː"],
  [/a(?!\(?[ɪʊː])/g, "æ"], [/aː/g, "ɑː"], [/əə/g, "ə"],
];
const symbols = (s: string) => SYMBOLS.reduce((t, [from, to]) => t.replace(from, to), s.normalize("NFD"));

const KNOWN = new RegExp(`^[${V}θðʃʒŋɹɾhvzjwxɡlptkbdfsmnʔˈˌ.ː -]+$`);
const OPTIONAL = new RegExp(`\\(ð\\)(?=z)|\\(p\\)(?=[ft])|\\([dv]\\)(?=[ .ˈˌ]*[^${V}])|(?<=ə)\\(ʊ\\)|\\(ː\\)|\\(t\\)(?=s)|\\(\\.?ə\\)(?=$|\\.?ɹ)|(?<![ʃʒ])\\(ə\\.\\)(?=ɹ)`, "g");
const CODA_R = new RegExp(`əɹ(?![${V}])`, "g");

const FLAP = new RegExp(`(?<=[${V}]ː?[ɹ.]*)t(?=\\.?(?:[əɪ](?![.]?n)|[ɚi]|l(?![${V}])|oʊ|əl))`, "g");
/** La «t» americana: entre vocales y sin fuerza detrás es la «r» de «cara» («meeting»). Antes de «n» («button») y en «lately» es otra cosa. */
export const flap = (ipa: string) => ipa.replace(FLAP, "ɾ");

/** Una sola transcripción limpia: «/ˈbɛt.ə(ɹ)/ [ˈbɛtʰə]» → «/ˈbɛt.ɚ/» en EE. UU. y «/ˈbɛt.ə/» en el Reino Unido. */
export function tidyIpa(raw: string, accent: Accent): string | undefined {
  const first = raw.normalize("NFD").trim().match(/^[/[]([^/\]~,;]+)/)?.[1] ?? "";
  if (/[\u0302\u0304\u0306]/.test(first)) return; // «wē-klē»: notación escolar, no AFI
  const us = accent === "us";
  let s = symbols(first).trim().replace(OPTIONAL, "").replace(/\(ɹ\)/g, us ? "ɹ" : "").replace(/\(j\)/g, us ? "" : "j").replace(/[()]/g, "").replace(/əə/g, "ə");
  // «tɪəɹ» y «tɪɚ» son una sola sílaba, «tɪɹ»; «faɪɚ», dos
  // «moːl» y «mol» son «moʊl»; «seːl», «seɪl»; «θɔːt», con la vocal corta. «ˈwiɚd» es una sola sílaba
  if (!us) s = s.replace(/oː/g, "ɔː");
  // En EE. UU. «student» no lleva «yu», y «situation» suena con «ch»
  if (us) s = s.replace(new RegExp(`(?<=(?:^|[ˈˌ])[^${V}ˈˌ.]*[tdnszlθ])j(?=[uʊ])`, "g"), "").replace(/t\.?j(?=[uʊ])/g, "tʃ").replace(/d\.?j(?=[uʊ])/g, "dʒ").replace(/oː?(?![ʊɪː]|\.?ɹ|\.?ɚ)/g, "oʊ").replace(/eː(?!\.?[ɹɚ])/g, "eɪ").replace(/ɔː(?!\.?ɹ)/g, "ɔ").replace(new RegExp(`(?<=ˈ[^${V}]*)iː?ɚ(?=[^${V}ˈˌ. ])`, "g"), "ɪɹ")
    .replace(new RegExp(`(?<=[^${V}ːˈˌ. ])ɹ(?=[^${V}ˈˌ. jw])`, "g"), "ɚ").replace(/(?<![aɔ])([ɪʊɛeɔo])(?:ə(?=\.?ɹ)|ɚ)/g, (m, v) => (m.endsWith("ɚ") ? v + "ɹ" : v)).replace(CODA_R, "ɚ").replace(/(ɜː?|əː|ɝ)ɹ|ɝː/g, "ɝ").replace(/ɚɹ/g, "ɚ");
  if (!KNOWN.test(s)) return;
  const nuclei = tokenize(s).filter((t) => t.vowel).length;
  return nuclei ? `/${nuclei === 1 ? s.replace(/[ˈˌ]/g, "") : s}/` : undefined;
}

const HERE = { us: /^(US|USA|General American|American|North America)$/i, uk: /^(UK|Received Pronunciation|RP|British|SSBE?)$/i };
const ODD = /unstressed|dialect|regional|nonstandard|proscribed|obsolete|archaic|dated|merger|phoneme|letter|early|southern us|new york|inland|pennsylvania|northumbria|northern|midlands|yorkshire|cockney|estuary|multicultural|wearside|ulster|rare|also/i;
// Lo que delata una transcripción sin etiqueta como del otro lado del mar
const FOREIGN = { us: /əʊ|ɒ|ɪə|ʊə|[eɛ]ə|ɜː/, uk: new RegExp(`oʊ|[ɚɝ]|ɹ(?![${V}])`) };
/** Escrita así, es de Estados Unidos aunque no lo diga. «ɜːɹ», no: «area» no suena «er-ia». */
const RHOTIC = new RegExp(`[ɚɝ]|əɹ(?![${V}])`);
const WEAK = /^\/[^ɪiʊuɛeəɜɝɚæʌɑɒɔao]*[əɚ][^ɪiʊuɛeəɜɝɚæʌɑɒɔao]*\/$/;

/** Varias sílabas y ninguna con fuerza: así figura «because» cuando no se le da importancia, y no dice cuál es la que se oye. */
export const evenly = (ipa: string) => !ipa.includes("ˈ") && tokenize(ipa).filter((t) => t.vowel).length > 1;
/** La mejor transcripción de un acento. `weak`: palabras que casi siempre se dicen en su forma débil («the»). */
export function pickIpa(list: { text: string; tags?: string[] }[], accent: Accent, weak = false): string | undefined {
  const rated = list.flatMap(({ text, tags = [] }, i) => {
    const t = tags.map((x) => x.replace(/-/g, " "));
    // «(ɹ)»: escrita para los dos lados del mar
    const here = t.some((x) => HERE[accent].test(x)) || (/\([ɹr]\)/.test(text) && t.some((x) => HERE[accent === "us" ? "uk" : "us"].test(x)));
    // Sin etiqueta vale para cualquiera; con la de otro lugar («Canada»), no
    if (/^[/[]-|-[/\]]$/.test(text.trim()) || t.some((x) => ODD.test(x) && !(x === "dialectal" && t.includes("General American"))) || (!here && t.some((x) => x !== "stressed"))) return [];
    const ipa = tidyIpa(text, accent);
    if (!ipa || (!here && FOREIGN[accent].test(ipa))) return [];
    const bad = (here ? 0 : 1) + (text.trim().startsWith("/") ? 0 : 2) + (!weak && WEAK.test(ipa) ? (ipa.includes("ɚ") ? 0.9 : 4) : 0) + (!weak && evenly(ipa) ? 0.2 : 0) + (ipa.includes("ʔ") ? 1.5 : 0) + (accent === "us" && /ʌ\.?ɹ/.test(ipa) ? 0.6 : 0) + (text.replace(/\(\.?ə\.?\)/g, "").match(/\(/g)?.length ?? 0) / 4 + (!here && /eː/.test(text) ? 0.5 : 0) - (!here && accent === "us" && RHOTIC.test(text) ? 0.5 : 0)
      // «kaːnt», «baːθ» sin etiqueta: en EE. UU. es «æ»; «keəmp» también, dicho con más detalle del que ayuda
      + (!here && accent === "us" && /ɑː(?=n[tds]|[fsθ])/.test(ipa) ? 0.6 : 0) + (here && accent === "us" && /[eɛ]ə/.test(ipa) ? 1.5 : 0);
    return [{ ipa, bad, i }];
  });
  const best = rated.sort((a, b) => a.bad - b.bad || a.i - b.i)[0]?.ipa;
  return best && accent === "us" ? flap(best) : best;
}

type Token = Sound & { stress: number; brk: "" | "." | "!" | " " };
function tokenize(ipa: string): Token[] {
  const s = symbols(ipa.replace(/^[/[]|[/\]]$/g, "").replace(/[()]/g, "")).trim();
  const out: Token[] = [];
  let stress = 0, brk: Token["brk"] = "";
  for (let i = 0; i < s.length; ) {
    const c = s[i];
    if (c === "ˈ" || c === "ˌ") { stress = c === "ˈ" ? 2 : 1; brk ||= "!"; if (brk === ".") brk = "!"; i++; continue; }
    if (c === " ") { brk = " "; i++; continue; }
    if (c === "." || c === "-") { brk ||= c === "." ? "." : "!"; i++; continue; }
    const hit = TABLE.find((t) => s.startsWith(t.r[0], i));
    if (!hit) { i++; continue; }
    i += hit.r[0].length;
    const last = out.at(-1);
    // «er» ya trae la erre
    if (hit.r[0] === "ɹ" && last?.es === "er" && !stress) { last.ipa += "ɹ"; continue; }
    out.push({ ipa: hit.r[0], es: hit.r[1], hint: hit.r[2], vowel: hit.vowel, stress, brk });
    stress = 0;
    brk = "";
  }
  return out;
}

// Grupos que abren sílaba. Los de «s» no: «sister» se lee mejor SIS-ter que SI-ster
const ONSETS = new Set("pl pɹ bl bɹ tɹ dɹ kl kɹ ɡl ɡɹ fl fɹ θɹ ʃɹ tw dw kw ɡw pj bj tj dj kj ɡj fj vj mj nj lj hj θj".split(" "));
type Syllable = { sounds: Token[]; stress: number; word: boolean };

function syllables(ipa: string): Syllable[] {
  const t = tokenize(ipa);
  const nuclei = t.flatMap((x, i) => (x.vowel ? [i] : []));
  const starts = t.length ? [0] : [];
  for (let n = 1; n < nuclei.length; n++) {
    const from = nuclei[n - 1], to = nuclei[n];
    let at = -1;
    // «ˈbɛt.ɚ»: antes de vocal, el punto no manda; se lee BE-ter, no BET-er
    for (let i = from + 1; i <= to; i++) if (t[i].brk && !(t[i].brk === "." && i === to && i - 1 > from && t[i - 1].ipa !== "ŋ")) at = i;
    if (at < 0) {
      at = to - 1 > from && t[to - 1].ipa !== "ŋ" ? to - 1 : to;
      if (at === to - 1 && at - 1 > from && ONSETS.has(t[at - 1].ipa + t[at].ipa)) at--;
    }
    starts.push(at);
  }
  const out = starts.map((s, i): Syllable => {
    const sounds = t.slice(s, starts[i + 1] ?? t.length);
    return { sounds, stress: Math.max(0, ...sounds.map((x) => x.stress)), word: s > 0 && t[s].brk === " " };
  });
  // La escritura depende de lo que rodea a cada sonido
  out.forEach((syl, k) => {
    const alone = (k === 0 || syl.word) && (out[k + 1]?.word ?? true);
    syl.sounds.forEach((x, i) => {
      const next = syl.sounds[i + 1] ?? out[k + 1]?.sounds[0];
      if (x.ipa === "ŋ" && next && /[kɡ]/.test(next.ipa) && !next.brk.trim().startsWith("!")) x.es = "n";
      else if (x.ipa === "ɡ" && /^[ei]/.test(syl.sounds[i + 1]?.es ?? "")) x.es = "gu";
      else if (x.ipa === "dʒ" && !syl.sounds.slice(i).some((y) => y.vowel)) x.es = "dch";
      // «or» y la británica «story»: con la erre detrás basta una
      else if (x.ipa === "ɔː" && next?.ipa === "ɹ") x.es = "o";
      // Tras otra erre se leería la «rr» de «parra», justo lo contrario
      else if (x.ipa === "ɾ" && /r$/.test((syl.sounds[i - 1] ?? out[k - 1]?.sounds.at(-1))?.es ?? "")) x.es = "d";
      else if (/^[iu]ː?$/.test(x.ipa) && !syl.stress && !alone) x.es = x.es[0];
    });
  });
  return out;
}

/** «/θɔːt/» → «thot»; «/ˈkʌm.fɚ.tə.bəl/» → «KAM-fer-ta-bal»; varias palabras: «luk FOR-werd tu». */
export function respell(ipa: string): string {
  const syl = syllables(ipa);
  return syl
    .map(({ sounds, stress, word }, i) => {
      const text = sounds.map((t) => t.es).join("");
      return (i === 0 ? "" : word ? " " : "-") + (stress === 2 && syl.length > 1 ? text.toUpperCase() : text);
    })
    .join("");
}

/** Los sonidos en orden; juntos, sus `es` forman exactamente lo que da `respell`. */
export const soundsOf = (ipa: string): Sound[] => syllables(ipa).flatMap((s) => s.sounds.map(({ ipa, es, vowel, hint }) => ({ ipa, es, vowel, hint })));
