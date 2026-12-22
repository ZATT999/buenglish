// Lo que se sabe, sin IA, de una palabra o frase en español: qué significa aquí y cada manera de decirla en inglés.
import { BY_HAND, budget, cleanGloss, cleanPhrase, EN, ES, getCounts, getMuse, getRows, GRAMMAR, kindOf, near, pickExamples, plain, POS_EN, rankTranslations, readSpanish, RUDE, RUDE_ES, seenAs, SourceDown, SPANISH, TOPIC_ES, uniq, type Budget, type Counts, type Row } from "./dictionary.ts";
import { colombian } from "./colombia.ts";
import { labelEs, posEs, table } from "./labels.ts";
import { exact, exactKey, savedSentences, savedSpanish } from "./sentence-bank.ts";
import { FALSE_FRIENDS } from "./tips.ts";
import type { Pair, Register, SpanishData, SpanishEntry, SpanishResponse, Way } from "./types.ts";

type RowSense = Row["senses"][number];
const HERE = "eswiktionary/Espa%C3%B1ol";
const isForm = (s: RowSense) => !!(s.form_of?.length || s.alt_of?.length) || !!s.tags?.some((t) => /^(form-of|alt-of|misspelling)$/.test(t));
/** «Female equivalent of tío: aunt», «plural of padre (“parents”)»: es una forma, pero trae su propia traducción. */
function ownGloss(s: RowSense): string | undefined {
  if (s.tags?.some((t) => /^(alternative|obsolete|misspelling)$/.test(t))) return;
  const [, short, after, quoted] = s.glosses?.at(-1)?.match(/^(?:apocopic form of \p{L}+[:;,]? (.+)|(?:female equivalent|synonym) of [\p{L} ]+(?:, (.+)| \(“([^”]+)”))/u) ?? [];
  const own = (short ?? [...(s.form_of ?? []), ...(s.alt_of ?? [])].find((f) => f.extra)?.extra ?? after ?? quoted)?.replace(/^\(“(.+?)”\):?/, "$1,");
  return s.tags?.includes("plural") && own && !/s\b|children|people/.test(own) ? undefined : own; // «abuelos» no es «grandfather»
}
/** Las acepciones que traducen algo, sin las que solo dicen de qué palabra es forma. */
const sensesOf = (r: Row): RowSense[] => r.senses.flatMap((s) => { const own = ownGloss(s); return own ? [{ ...s, glosses: [own], raw_glosses: undefined }] : isForm(s) ? [] : [s]; });

// ---------------------------------------------------------------- Regiones

const PLACES: Record<string, string> = table({
  colombia: "Colombia", "latin-america": "Latinoamérica", mexico: "México", spain: "España", argentina: "Argentina", uruguay: "Uruguay", rioplatense: "el Río de la Plata", chile: "Chile", peru: "Perú", bolivia: "Bolivia", ecuador: "Ecuador", venezuela: "Venezuela", cuba: "Cuba", caribbean: "el Caribe", panama: "Panamá",
  "central-america": "Centroamérica", "costa-rica": "Costa Rica", "el-salvador": "El Salvador", guatemala: "Guatemala", honduras: "Honduras", nicaragua: "Nicaragua", paraguay: "Paraguay", "puerto-rico": "Puerto Rico", "dominican-republic": "República Dominicana", "canary-islands": "Canarias", andalusia: "Andalucía", philippines: "Filipinas", "united-states": "EE. UU.", us: "EE. UU.", "south-america": "Suramérica",
});
const CLOSE = ["Latinoamérica", "Colombia"];
/** Colombia primero y Latinoamérica después. La fuente a veces nombra siete países y se deja el nuestro («aguacate»): con cinco ya es de todos. */
function placesOf(s: RowSense): string[] {
  const all = uniq([...(s.tags ?? []), ...(s.raw_tags ?? [])].map((t) => PLACES[t.toLowerCase().replace(/ /g, "-")] ?? "")).sort((a, b) => CLOSE.indexOf(b) - CLOSE.indexOf(a));
  return all.length > 4 ? ["Latinoamérica"] : all;
}
/** De otro país, y no de Colombia ni de toda Latinoamérica. */
const isFar = (places: string[]) => places.length > 0 && !places.some((p) => /Colombia|Latinoamérica|Suramérica/.test(p));

// ------------------------------------------------------- Qué significa aquí

const DEAD = /^(obsolete|archaic|outdated|dated|rare|uncommon|historical)$/;
/** Ya no se dice. «Historical» no cuenta: habla del pasado, pero la palabra se usa hoy. */
const isOff = (s: RowSense) => !!s.tags?.some((t) => DEAD.test(t) && t !== "historical");
/** Definiciones del Wikcionario, las de aquí y de hoy primero. */
export function readMeanings(rows: Row[]): SpanishEntry[] {
  const out: { pos: string; senses: { text: string; labels: string[]; off: number }[] }[] = [];
  for (const r of rows) {
    const pos = kindOf(r.pos_title ?? posEs(r.pos));
    if (/nombre propio|apellido|símbolo|letra|sufijo|prefijo/.test(pos)) continue;
    for (const s of r.senses) {
      const text = cleanGloss(s.glosses?.at(-1) ?? "").replace(/^(úsase|ú\. ?t\. ?c\.[^.]*\.) /i, ""), places = placesOf(s);
      if (isForm(s) || !/\p{L}{2}/u.test(text) || text.length > 220 || /^(forma (del|de la|verbal)|(primera|segunda|tercera) persona|plural de|femenino de|participio|gerundio de)/i.test(text)) continue;
      const labels = uniq([...(s.raw_tags ?? []), ...(s.tags ?? []), ...(s.topics ?? [])].map((t) => TOPIC_ES[t.toLowerCase()])).concat(places);
      const off = (s.tags?.some((t) => DEAD.test(t)) || /desuso|anticuad|poco usado/.test((s.raw_tags ?? []).join()) ? 4 : 0) + (isFar(places) ? 2 : 0) + (/^(náutica|heráldica|botánica|zoología|matemáticas|tipografía|minería)/.test(labels.join()) ? 1 : 0);
      let e = out.find((x) => x.pos === pos);
      if (!e) out.push((e = { pos, senses: [] }));
      if (!e.senses.some((x) => x.text === text)) e.senses.push({ text, labels, off });
    }
  }
  const good = out.map((e) => {
    const sorted = e.senses.sort((a, b) => a.off - b.off), now = sorted.filter((s) => s.off < 4);
    return { pos: e.pos, off: sorted[0].off, senses: (now.length ? now : sorted).slice(0, 5).map(({ text, labels }) => ({ text, labels })) };
  });
  return good.sort((a, b) => a.off - b.off).slice(0, 3).map(({ pos, senses }) => ({ pos, senses }));
}

// -------------------------------------------------------- Cómo se dice allá

/** Lo que las fuentes aclaran entre paréntesis, en español. Lo que no está aquí se calla: nada en inglés. */
const CASES: Record<string, string> = table({
  "of good quality": "de buena calidad", "in a good state": "en buen estado", morally: "por su manera de ser", "at/with something": "en una actividad", "tasting good": "de buen sabor", "of bad quality": "de mala calidad", "in a bad state": "en mal estado", "tasting bad": "de mal sabor", "not sick": "sin enfermedad", sympathy: "compasión", clothes: "ropa", clothing: "ropa", "become the possessor of something": "pasar a tenerlo",
  "as a result of something": "como resultado de algo", "usually used for negative, physical descriptions": "un cambio, casi siempre para mal", formal: "formal", colloquial: "coloquial", informal: "informal", figurative: "en sentido figurado", figuratively: "en sentido figurado", literally: "literal",
  "used at the start of a phrase": "al empezar a hablar", "at the start of a phrase": "al empezar a hablar", "in the past": "en el pasado", "in the future": "en el futuro", "in questions": "en preguntas", "interrogatively": "en preguntas", "in the negative": "en frases negativas", "time": "el tiempo", "for time": "de tiempo", "for space": "de espacio", "in a game": "en un juego", "a language": "un idioma",
  "at the present time": "en este momento", approximately: "más o menos", "for example": "por ejemplo", "a body part": "parte del cuerpo", "a color": "un color", "a location": "un lugar", "a place": "un lugar", "a fact": "un hecho", "illness": "una enfermedad", "vehicle": "un vehículo", "auxiliary": "verbo auxiliar", "before the noun": "delante del sustantivo", "after the noun": "detrás del sustantivo", "with a possessive pronoun": "con «mi», «tu», «su»",
  "used to emphasize": "para dar énfasis", "used for emphasis": "para dar énfasis", "easily understood": "fácil de entender", "emitting much light": "con mucha luz", "free of clouds": "sin nubes", transparent: "transparente", "free from danger": "fuera de peligro", "body of water": "de agua", "foot of a person or animal": "parte del cuerpo", "unit of measure": "medida", "unit of length": "medida", "without company": "sin compañía", unique: "único", "a small amount": "una cantidad pequeña", "not much": "no mucho", "a long time": "mucho tiempo", "tag question": "al final, para confirmar", "asking for confirmation": "para confirmar",
  "used when answering a phone call": "al contestar el teléfono", "telephone": "por teléfono", "to have sexual intercourse": "tener sexo", "to have sex": "tener sexo", "of a drink": "de una bebida", "in boxing": "en boxeo", food: "comida", money: "dinero", "a disease": "una enfermedad", "an illness": "una enfermedad", "public transport": "transporte", "public transportation": "transporte", "emotion": "un sentimiento", "with cards": "con cartas", "sports": "en deportes", "in sports": "en deportes",
});
const THINGS: Record<string, string> = table({
  food: "comida", "a person": "una persona", people: "personas", persons: "personas", things: "cosas", "a thing": "una cosa", "things or people": "cosas o personas", "an object": "un objeto", clothes: "ropa", clothing: "ropa", time: "tiempo", color: "un color", "a weapon": "un arma", weather: "el clima", "the weather": "el clima", "a place": "un lugar", animals: "animales", "an animal": "un animal", plants: "plantas", "a drink": "una bebida", drinks: "bebidas", money: "dinero", "a woman": "una mujer", women: "mujeres", "a man": "un hombre", men: "hombres",
  "a body": "un cuerpo", water: "agua", "a room": "un cuarto", writing: "un texto", music: "música", "a vehicle": "un vehículo", vehicles: "vehículos", "a claim": "una afirmación", "a situation": "una situación", "a machine": "una máquina", computers: "computadores", "being correct": "tener la razón", class: "clase", "a child": "un niño", children: "niños", fruit: "fruta", hair: "el pelo", "a road": "un camino", "a problem": "un problema",
});
function caseOf(note: string): string | undefined {
  const n = note.toLowerCase().replace(/[“”"]/g, "").replace(/^(chiefly|usually|especially|often|mainly|when) /, "").replace(/^(used|said) (?=of |to refer|when |for |at |in |with )/, "").trim();
  if (CASES[n]) return CASES[n];
  const of = n.match(/^(?:of|for|about|to|regarding) (.+)$/), thing = of && THINGS[of[1]];
  if (thing) return `hablando de ${thing}`.replace("de el ", "del ");
  const as = note.match(/^as ((?:ser|estar|tener|hacer|dar) [a-záéíóúñ ]{2,20}?)(?:, see.*)?$/); // «as ser malo con», no «as a response»
  if (as) return `en «${as[1]}»`;
  const word = n.match(/^(?:with|\+) ["'‘]?(ser|estar|tener|dar|hacer|haber|ir|de|a|con|en|por|para|que|como|se)["'’]?$/);
  return word ? `con «${word[1]}»` : undefined;
}
const TECH = /^(law|medicine|pathology|anatomy|surgery|pharmacology|computing|programming|mathematics|geometry|statistics|physics|chemistry|biology|botany|zoology|geology|astronomy|linguistics|grammar|phonetics|electronics|architecture|economics|finance|accounting|military|nautical|heraldry|psychology|philosophy)$/i;
/** `f`: cuánto se oye la inglesa, por millón. «Amar» es formal y «mano» sale en anatomía, pero «love» y «hand» no son ni una cosa ni la otra. */
function registerOf(s: RowSense, en: string, f: number): Register {
  const t = [...(s.tags ?? []), ...(s.raw_tags ?? [])].join(" ").toLowerCase();
  if (/vulgar|slur/.test(t) || RUDE.test(en)) return "vulgar";
  if (/slang/.test(t)) return "jerga";
  if (/colloquial|informal|familiar|childish/.test(t)) return "informal";
  if (/\bformal|literary|poetic/.test(t) && f < 20) return "formal";
  return s.topics?.some((x) => TECH.test(x)) && f < 5 ? "técnico" : "neutro";
}

// Lo que explica en vez de traducir. Una palabra sola sí traduce («often», «note», «used»), menos las que enlazan con lo de antes: «comb, etc»
const TELLS = /^(as (an?|opposed) |such as |from .* to |points? out |.* pronoun$|used|said|expression|expresses|expressing|indicat|denot|introduc|usually|often|sometimes|e?specially|etc|also|a kind|a type|type of|kind of (?=\w+ \w)|any |one who|someone (who|from)|that which|which|who |see |implies|similar to|note|translated|literally|not translated|form of|synonym of|euphemism|abbreviation|female equivalent|term of address|greeting|think one |forms |figurative |particle|the act|act of|state of|quality of|with (?!me|you|him|her|us|them)|by means|more broadly|in general|.* in general$|very \w+ \w+$)/i;
const explains = (en: string) => / /.test(en) && (TELLS.test(en) || (/^(an?|the) /i.test(en) && en.split(" ").length > 4));
const tells = (en: string, i: number) => TELLS.test(en) && (/ /.test(en) || (i > 0 && /^(etc|also|usually|especially|specifically)$/i.test(en)));
/** Parte por comas y puntos y comas, menos dentro de un paréntesis. */
function split(s: string): { text: string; sep: string }[] {
  const out = [{ text: "", sep: "" }];
  let deep = 0;
  for (const c of s) {
    if (c === "(") deep++;
    else if (c === ")") deep--;
    if (!deep && (c === "," || c === ";")) out.push({ text: "", sep: c });
    else out.at(-1)!.text += c;
  }
  return out;
}
/** «(of food) tasty, good (tasting good)» → tasty y good, cada una con lo que la aclara. */
export function optionsOf(gloss: string): { en: string; notes: string[] }[] {
  const lead: string[] = [];
  // «aunt; the sister, sister-in-law or female cousin of either parent»: eso último explica cuál tía, no la traduce
  let s = gloss.replace(/\[[^\]]*\]/g, " ").replace(/; the [^;()]*, [^;()]* of [^;()]*$/, "").replace(/\s+/g, " ").trim();
  s = s.replace(/^([^:;(]+): (?=.)/, (all, said: string) => (explains(said) ? "" : all)); // «expresses surprise: wow!, why»
  for (let m; (m = s.match(/^\(((?:[^()]|\([^()]*\))*)\)[:,]? */)); s = s.slice(m[0].length)) lead.push(m[1]);
  const parts = split(s).map(({ text, sep }) => {
    const notes: string[] = [];
    let bare = text;
    while (/\([^()]*\)/.test(bare)) bare = bare.replace(/\(([^()]*)\)/g, (_, n: string) => { notes.push(n); return " "; });
    return { sep, notes, ahead: /^\s*\(/.test(text), more: /^\s*(or|and) /.test(text), en: bare.replace(/[“”"]/g, "").replace(/\s+/g, " ").replace(/^[\s:]+|[\s.:!?]+$/g, "").replace(/^(or|and) /, "") };
  });
  // Lo que aclara a la última vale para las que van con ella: «keep, take (become the possessor of something)». Ni «now, (in the negative) anymore» ni «you (formal), it»
  for (let i = parts.length - 2, last = parts.at(-1)!; i >= 0; i--) {
    if (parts[i + 1].sep !== ",") last = parts[i];
    else if (!last.ahead && !parts[i].notes.length) parts[i].notes = last.notes;
  }
  // «of the current month, year»: solo tiene sentido entera
  if (/^of (the|a) /.test(parts[0].en)) return [];
  // «a unit of length, equivalent to 100 meters, respectively», «used to wish someone ill, or to cast a spell»: lo que sigue también explica
  let head = "";
  return parts.filter((p, i) => { if (!i || p.sep === ";") head = p.en; return p.en === head || !explains(head) || !(p.more || /^an? /i.test(head)); }).flatMap(({ en, notes }) => {
    const t = en.replace(/^(to(?! the$)|an?|the) (?=.)/i, "").replace(/ ?\/ ?/, "/");
    return t.split("/").length === 2 && !/ /.test(t) ? t.split("/").map((x) => ({ en: x, notes: [...notes, ...lead] })) : explains(en) ? [] : [{ en: t, notes: [...notes, ...lead] }];
  }).filter(({ en }, i) => /^[A-Za-z][A-Za-z' -]*$/.test(en) && en.split(" ").length <= 5 && !tells(en, i) && !/^not | or /i.test(en)).map(({ en, notes }) => ({ en: /^i\b/.test(en) ? `I${en.slice(1)}` : en, notes }));
}

const IRREGULAR: Record<string, string> = table({
  be: "be|am|is|are|was|were|been|being|'s|'re|'m", have: "have|has|had|having", do: "do|does|did|done|doing", go: "go|goes|went|gone|going", get: "get|gets|got|gotten|getting", take: "take|takes|took|taken|taking", make: "makes?|made|making", catch: "catch|catches|caught|catching", hold: "holds?|held|holding", keep: "keeps?|kept|keeping", feel: "feels?|felt|feeling", come: "comes?|came|coming",
  leave: "leaves?|left|leaving", give: "gives?|gave|given|giving", meet: "meets?|met|meeting", say: "says?|said|saying", tell: "tells?|told|telling", think: "thinks?|thought|thinking", know: "knows?|knew|known|knowing", see: "sees?|saw|seen|seeing", find: "finds?|found|finding", bring: "brings?|brought|bringing", buy: "buys?|bought|buying", eat: "eats?|ate|eaten|eating", run: "runs?|ran|running", sit: "sits?|sat|sitting", stand: "stands?|stood|standing",
  speak: "speaks?|spoke|spoken|speaking", write: "writes?|wrote|written|writing", lose: "loses?|lost|losing", pay: "pays?|paid|paying", send: "sends?|sent|sending", put: "puts?|putting", let: "lets?|letting", spend: "spends?|spent|spending", win: "wins?|won|winning", sleep: "sleeps?|slept|sleeping", wear: "wears?|wore|worn|wearing", fall: "falls?|fell|fallen|falling", grab: "grab(?:s|bed|bing)?", good: "good|better|best", bad: "bad|worse|worst", foot: "foot|feet", child: "child|children", man: "man|men", woman: "woman|women",
});
/** Reconoce «catch» también en «caught». */
export function spotted(en: string): RegExp {
  const words = en.toLowerCase().split(" ").map((w, i, all) => IRREGULAR[w] ? `(?:${IRREGULAR[w]})` : all.length > 1 && i ? w : w.length < 3 ? w : /[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}(?:y|ies|ied|ying)` : `${w.replace(/e$/, "")}${/e$/.test(w) ? "(?:e[sd]?|ing)" : `${w.at(-1)}?(?:e?s|ed|ing|er|est)?`}`);
  return new RegExp(`(?<![A-Za-z])${words.join(" ").replace(/(^| )\(\?:be\|/, "$1(?:be|")}(?![A-Za-z])`, "i");
}
const TONES = /^(formal|informal|coloquial)$/;
// Salen en cualquier frase: verlas no prueba que traduzcan nada
const COMMON = /^(be|have|do|go|get|it|a|an|the|to|of|in|on|at|for|and|that|this|you|he|she|they|we|I|not|no|so|as|with|will|can|one)$/;

// Aclarar con una palabra que aquí no se usa no aclara nada
const ABROAD = /^(vale|guay|chido|palta|mola|molar|padre|chulo|chachi|copado|queso|pinrel|boludo|majo|chungo|currar|flipar|ordenador|coche|cura|gilipollas|cutre|taco|buey|gallo)$/;
type Found = Way & { score: number; /** Es de otra palabra: «vino», de «venir» */ from?: string; /** Solo se dice así en otro país */ far?: boolean };
const tidy = (t: string) => t.replace(/\([^()]*\)/g, "").replace(/\s+/g, " ").replace(/ ([.,;:!?])/g, "$1").trim();
/** Lo que traduce una acepción. Si la última glosa solo matiza («As a temporary state»), lo dice la de arriba. */
const optionsIn = (s: RowSense) => { const last = optionsOf(s.glosses?.at(-1) ?? ""); return last.length ? last : optionsOf(s.glosses?.[0] ?? ""); };
/** Cada manera de decirlo, de la que más se dice a la que menos. `real`: frases que llevan la palabra. `self`: se buscó con «-se». */
export function readWays(rows: Row[], word: string, real: Pair[], en?: Counts, es?: Counts, weight = 1, self = false): Found[] {
  const found = new Map<string, Found>(), kinds = rows.filter((r) => !/^(name|prefix|suffix|character|symbol|letter)$/.test(r.pos)).map(sensesOf);
  // «Fin», «lindo»: si la fuente las marca todas como antiguas, valen todas
  const living = kinds.some((senses) => senses.some((s) => !isOff(s) && optionsIn(s).length));
  // Decir que «mañana» es como «cras» no aclara nada; «right true» ni siquiera es español
  const heard = (x: string) => !es || x.split(" ").every((w) => (es.get(w) ?? 0) >= Math.max(1, 0.1 * (en?.get(w) ?? 0)));
  kinds.forEach((senses, k) => senses.forEach((s, j) => {
    if (living && isOff(s)) return;
    const options = optionsIn(s), places = placesOf(s), far = isFar(places);
    // «With estar» es de «as a temporary state»; de «sad», que está en la glosa de arriba, no
    const lead = optionsOf(s.glosses?.at(-1) ?? "").length ? [...((s.raw_glosses ?? s.glosses)?.at(-1)?.match(/^\(([^()]*)\)/)?.[1].split(/, ?/) ?? []), ...(s.raw_tags ?? [])] : [];
    const like = uniq((s.synonyms ?? []).map((x) => x.word).filter((x) => /^[\p{L} ]{2,18}$/u.test(x) && !ABROAD.test(x) && x.split(" ").length < 3 && plain(x) !== plain(word) && !/translated/.test(x) && heard(x))).slice(0, 2);
    const examples = (s.examples ?? []).flatMap((e) => (e.text && e.translation && e.text.split(" ").length > 1 && e.text.length < 110 && e.translation.length < 130 ? [{ es: tidy(e.text), en: tidy(e.translation) }] : []));
    options.forEach((o, i) => {
      const notes = o.notes.flatMap((n) => caseOf(n) ?? []), tone = notes.find((x) => TONES.test(x)), context = lead.flatMap((n) => caseOf(n) ?? []).filter((x) => !TONES.test(x));
      const main = notes.find((x) => !TONES.test(x)) ?? (like.length ? `como «${like.join("» o «")}»` : undefined);
      const re = spotted(o.en), f = Math.min(...o.en.toLowerCase().split(" ").map((w) => en?.get(w.replace(/'.*/, "")) ?? (en ? 0 : 50)));
      // «hand» no es cosa de anatomía; «stock exchange», la otra «bolsa», sí es de finanzas
      const topic = j || k || f < 5 ? s.topics?.find((t) => TECH.test(t)) : undefined;
      const when = uniq([main ?? "", context.find((c) => c !== main) ?? "", places.length ? `en ${places.slice(0, 2).join(" y ")}` : "", !main && topic ? `en ${labelEs(topic)}` : ""]).slice(0, 2).join(", ");
      const seen = COMMON.test(o.en) || real.length < 5 ? 0 : real.filter((p) => re.test(p.en)).length / real.length;
      let score = (weight * (10 / (1 + 0.3 * j) / (1 + 0.3 * i) / (1 + 0.35 * k)) * (0.5 + Math.min(1, Math.log10(1 + f) / 2.5))) * (far ? 0.35 : 1) * (o.en.split(" ").length > 2 ? 0.7 : 1) + 28 * seen;
      if (self) score *= s.tags?.includes("reflexive") ? 3 : 0.5; // «irse» es antes «leave» que «go»
      const said = registerOf(s, o.en, f), register = said !== "neutro" || !tone ? said : tone === "formal" ? "formal" : "informal", mine = examples.filter((e) => options.length === 1 || re.test(e.en));
      if (register === "vulgar") score *= 0.3;
      else if (places.length && !far) score *= 1.5; // «pena», aquí, es antes vergüenza que castigo
      if (s.topics?.some((t) => TECH.test(t))) score *= 0.7;
      const key = o.en.toLowerCase(), was = found.get(key);
      if (!was) return void found.set(key, { en: o.en, when_es: when && when[0].toUpperCase() + when.slice(1), note_es: "", register, examples: mine, score, far });
      // Su caso no se hereda: «kill» es «incomodar» en otra acepción, no en la primera
      was.examples.push(...mine);
      if (register === "neutro") was.register = register;
      was.score = Math.max(was.score, score) + 0.5;
    });
  }));
  const all = [...found.values()].sort((a, b) => b.score - a.score);
  return all.filter((w) => w.score >= all[0].score * 0.05);
}

// ------------------------------------------------------------- La palabra

/** Qué forma es, por sus etiquetas: «buenas», femenino plural; «tuve», pasado. */
function relationOf(tags: string[] = [], pos = ""): string {
  const has = (t: string) => tags.includes(t), she = has("feminine") && !has("masculine");
  if (has("misspelling")) return "escritura incorrecta";
  if (has("gerund")) return "gerundio";
  if (has("participle")) return "participio";
  if (has("infinitive")) return "infinitivo con pronombre";
  if (has("imperative")) return "imperativo";
  if (has("subjunctive")) return "subjuntivo";
  if (has("conditional")) return "condicional";
  if (has("future")) return "futuro";
  if (has("preterite")) return "pasado";
  if (has("imperfect")) return "imperfecto";
  if (has("present")) return "presente";
  if (has("superlative")) return "superlativo";
  if (has("comparative")) return "comparativo";
  if (has("diminutive")) return "diminutivo";
  if (has("augmentative")) return "aumentativo";
  if (has("apocopic")) return "forma corta";
  // «Gripa» lleva la etiqueta de femenino, pero es otra manera de decir «gripe»
  return has("plural") ? (she && pos === "adj" ? "femenino plural" : "plural") : she && !has("alternative") ? "femenino" : "variante";
}
/** De qué palabras es forma, la más corriente primero, y con qué categorías: «come» es de «comer», pero no es «comida». */
function basesOf(rows: Row[], word: string, es?: Counts) {
  const all = rows.flatMap((r) => r.senses.filter((s) => isForm(s) && !ownGloss(s) && !s.tags?.some((t) => /^(accusative|dative)$/.test(t))).flatMap((s) => [...(s.form_of ?? []), ...(s.alt_of ?? [])].map((f) => ({ word: f.word.replace(/([.:]| combined ).*$/, ""), relation: relationOf(s.tags, r.pos), pos: r.pos, odd: isOff(s) || isFar(placesOf(s)) || !!s.tags?.some((t) => /^(misspelling|nonstandard|Internet)$/.test(t)) }))));
  // «Nos» no es el plural de «no»; «osea» sí es «o sea»
  const out = all.filter((f, i) => f.word !== word && /^\p{L}+( \p{L}+)*$/u.test(f.word) && (f.word.length > 2 || f.pos !== "noun") && all.findIndex((x) => x.word === f.word) === i)
    .map((f) => ({ ...f, kinds: all.filter((x) => x.word === f.word).map((x) => x.pos), n: Math.min(...f.word.split(" ").map((w) => es?.get(w) ?? 0)) }));
  // «Llanta» fue «planta» hace siglos, y en un chat «hay» es «ahí»: eso solo cuenta si no es nada más, o nada que se diga
  const usual = out.filter((f) => !f.odd);
  return (usual.some((f) => f.n > 1) || rows.some((r) => sensesOf(r).length) ? usual : out).sort((a, b) => b.n - a.n).slice(0, 2);
}
/** «cancion» → «canción»: la misma con tilde, si se usa mucho más. */
const accents = new WeakMap<Counts, Map<string, string>>();
function accented(word: string, es?: Counts): string | undefined {
  if (!es || plain(word) !== word) return;
  let known = accents.get(es);
  if (!known) {
    known = new Map();
    for (const w of es.keys()) { const p = plain(w); if (p !== w && !known.has(p)) known.set(p, w); } // la lista va de más a menos usada
    accents.set(es, known);
  }
  const w = known.get(word);
  return w && (es.get(w) ?? 0) > 3 * (es.get(word) ?? 0) ? w : undefined;
}

/** Lo que significa allá, si es otra cosa: «red», rojo. */
async function inEnglish(low: string, b: Budget, en?: Counts, es?: Counts): Promise<SpanishData["english"]> {
  if (!/^[a-z]+$/.test(low) || GRAMMAR.has(low) || (en?.get(low) ?? 0) < 3) return;
  const [rows, pairs] = await Promise.all([BY_HAND[low] ? [] : b.soon(getRows(ES, low)), savedSentences(low)]);
  const own = readSpanish(rows ?? [], low).entries, other = BY_HAND[low] || own.length ? [] : await b.soon(getRows(EN, low)); // «pie» no está en la española
  const all = (BY_HAND[low] ?? rankTranslations([], own, other ?? [], [], pairs, es)).filter((t) => !/^-/.test(t));
  return all.length && plain(all[0]) !== low ? { word: low, translations: all.filter((t) => plain(t) !== low).slice(0, 4) } : undefined;
}

/** «Éxito» se parece a «exit», que es salida. */
function falseFriend(word: string): SpanishData["english"] {
  const [en, [, means] = []] = Object.entries(FALSE_FRIENDS).find(([, [like]]) => plain(like.replace(/ \(.*/, "")) === plain(word)) ?? [];
  return en && means ? { word: en, translations: means.replace(/ \([^)]*\)/g, "").split(/[,;] /) } : undefined;
}

type Result = SpanishResponse & { partial?: boolean };
const SITES = { en: "https://en.wiktionary.org/wiki/", es: "https://es.wiktionary.org/wiki/" };
const sourcesOf = (word: string, wiktionary: boolean, wikcionario: boolean, tatoeba: boolean) => {
  const at = encodeURIComponent(word.replace(/ /g, "_"));
  return [wiktionary && { name: "Wiktionary", url: `${SITES.en}${at}#Spanish` }, wikcionario && { name: "Wikcionario", url: `${SITES.es}${at}` }, tatoeba && { name: "Tatoeba", url: "https://tatoeba.org" }].filter((x) => !!x);
};
/** Las que ayudan a elegir. Sin caso ni ejemplo no se sabe a qué se refiere: solo se queda si casi no hay más. De las que dicen lo mismo, dos. */
function worth(all: (Way & Pick<Found, "far" | "from">)[], word: string): Way[] {
  // «Pretend» no es «pretender»; «assist» a veces sí es «asistir»: al final
  const like = (w: Way) => FALSE_FRIENDS[w.en.toLowerCase()]?.[0].split(" (") ?? [], fake = (w: Way) => plain(like(w)[0] ?? "") === plain(word);
  const ways = [...all.filter((w) => !fake(w)), ...all.filter((w) => fake(w) && like(w)[1])];
  const clear = (w: Way) => w.examples.length > 0 || w.when_es !== "", many = ways.filter(clear).length > 2;
  const good = ways.filter((w) => {
    if (w.examples.length) return true;
    // «Spanish foot» junto a «foot», «hot dog» en Guatemala, «pie» como medida, «penis» para «pepino»
    return !(w.far || (w.register === "vulgar" && ways.some((x) => x.register !== "vulgar")) || plain(w.en) === plain(word) || ways.some((x) => `Spanish ${x.en}` === w.en) || (many && !clear(w)));
  });
  const kept = good.length ? good : ways, alike = (w: Way) => kept.filter((x) => w.when_es && x.when_es === w.when_es).sort((a, b) => Number(b.examples.length > 0) - Number(a.examples.length > 0));
  return kept.filter((w) => !w.when_es || alike(w).indexOf(w) < 2).map(({ en, when_es, note_es, register, examples, from }) => ({ en, when_es: from ? `De «${from}»` : when_es, note_es, register, examples }));
}
/** Primero lo de aquí, escrito a mano. Detrás, lo que no lo repita y se haya visto usado. */
function withOurs(text: string, ways: Way[]): Way[] {
  const ours = colombian(text), more = ways.filter((w) => !ours.some((x) => exactKey(x.en) === exactKey(w.en)) && (ours.length < 2 || w.examples.length));
  return [...ours, ...more].slice(0, 12);
}

/** A cada manera, hasta tres frases: las del diccionario y las reales donde se ve traducida así. */
async function illustrate(ways: Found[], word: string, real: Pair[]): Promise<Way[]> {
  const says = seenAs(word);
  const all = await Promise.all(ways.map(async ({ en, when_es, note_es, register, examples, far, from }, k) => {
    // «Este perro horrible» es «this awful dog»: si ya está «dog», esa frase no prueba que «perro» sea «awful»
    const better = ways.slice(0, k).filter((w) => !en.includes(w.en) && !w.en.includes(en)).map((w) => spotted(w.en));
    const re = spotted(en), more = [...real, ...(await savedSentences(en)).filter((p) => says.test(plain(p.es)))].filter((p) => re.test(p.en) && !better.some((x) => x.test(p.en)));
    const own = examples.filter((p, i) => examples.findIndex((x) => x.es === p.es) === i).slice(0, 2), used = new Set(own.map((p) => p.en));
    return { en, when_es, note_es, register, far, from, examples: [...own, ...pickExamples(more.filter((p) => !used.has(p.en)), [], 3)].slice(0, 3) };
  }));
  return worth(all, word);
}

async function lookWord(typed: string, b: Budget, en?: Counts, es?: Counts, deep = true): Promise<Result> {
  const better = accented(typed, es);
  const open = (w: string) => Promise.all([b.soon(getRows(SPANISH, w)), b.soon(getRows(HERE, w)), savedSpanish(w)]);
  const [asTyped, fixed] = await Promise.all([open(typed), better ? open(better) : undefined]);
  // «papa» existe y «papá» también: se respeta. «medico», que solo es de «medicar», casi siempre es «médico»
  const mine = (asTyped[0] ?? []).some((r) => sensesOf(r).some((s) => !isOff(s) && optionsIn(s).length)) && !/^(mas|dia|ano)$/.test(typed);
  const word = fixed && !mine ? better! : typed, [rows = [], here = [], real] = fixed && !mine ? fixed : asTyped;
  // «porfavor», «denada»: dos palabras que mucha gente pega
  const [, first, rest] = rows.length ? [] : (word.match(/^(por|de|a|en|tal|sin)(\p{L}{3,})$/u) ?? []);
  const apart = rest && (es?.get(rest) ?? 0) > 30 ? await lookPhrase(`${first} ${rest}`, b, en, es) : undefined;
  if (apart?.found && apart.data.ways.length) return apart;
  const bases = basesOf(rows, word, es), from = await Promise.all(bases.map((x) => open(x.word)));
  const own = readWays(rows, word, real, en, es);
  // De la base, solo lo de su misma categoría: «puedo» es «can», no «power»
  const alike = (all: Row[] = [], i: number) => { const same = all.filter((r) => bases[i].kinds.includes(r.pos)); return same.length ? same : all; };
  // «vino» es antes la bebida que «venir», pero también es de «venir»
  const others = from.flatMap(([r, , p], i) => {
    const verb = bases[i].kinds.every((k) => k === "verb");
    // «pie» no es de «piar» ni «carrera» de «carrero», que casi no se oyen; ni «escuela» de «escolar», que casi nunca es verbo
    if ((own.length || (verb && i)) && (bases[i].n < 5 || (verb && r?.[0]?.pos !== "verb"))) return [];
    const all = readWays(alike(r, i), bases[i].word, real.length > 4 ? real : p, en, es, own.length ? (verb ? 0.45 : 0.9) : i ? 0.5 : 1, /[aeií]rse$/.test(word));
    return all.filter((w) => !own.length || !w.far).slice(0, own.length && verb ? 3 : 12).map((w) => ({ ...w, from: bases[i].word }));
  });
  const all = [...own, ...others].sort((x, y) => y.score - x.score), ways = all.filter((w, i) => all.findIndex((x) => x.en.toLowerCase() === w.en.toLowerCase()) === i).slice(0, 12);
  if (!ways.length && bases.length && deep) {
    // «kiero» es «quiero», que a su vez es de «querer»
    const next = await lookWord(bases[0].word, b, en, es, false);
    if (next.found && next.data.ways.length) return { ...next, data: { ...next.data, word, lemma: { word: bases[0].word, relation: bases[0].relation }, ways: withOurs(typed, next.data.ways) } };
  }
  const main = !own.length && !ways.length ? 0 : bases.findIndex((x) => x.word === ways[0]?.from), base = bases[main];
  const lemma = base && { word: base.word, relation: base.relation };
  for (const w of ways) if (!own.length || w.from === lemma?.word) delete w.from; // ya lo dice la cabecera
  const of = lemma ? from[main] : undefined, meanings = readMeanings(lemma ? [...alike(of?.[1], main), ...here] : here.length || !from.length ? here : alike(from[0][1], 0));
  const examples = clean(real.length ? real : (of?.[2] ?? [])).slice(0, 8);
  // Una frase suelta con la palabra mal escrita («vusco») no basta
  if (!ways.length && !meanings.length && !(examples.length && rows.length + here.length) && !colombian(typed).length) {
    if (b.partial) throw new SourceDown();
    return { found: false, suggestions: near(typed, es) };
  }
  const shown = await illustrate(ways, lemma?.word ?? word, real.length ? real : (of?.[2] ?? []));
  const data: SpanishData = { word, lemma, meanings, ways: withOurs(colombian(typed).length ? typed : (lemma?.word ?? typed), shown), english: (await inEnglish(typed, b, en, es)) ?? falseFriend(word) ?? (lemma && falseFriend(lemma.word)), examples, sources: sourcesOf(word, ways.length > 0, meanings.length > 0, examples.length > 0) };
  return { found: true, partial: b.partial, data };
}
/** Al guardarlas ya quedaron en orden y sin repetir. */
const clean = (pairs: Pair[]) => pairs.filter((p) => !RUDE.test(p.en) && !RUDE_ES.test(p.es));

/** «me da pena» → «dar pena», «tengo ganas de» → «tener ganas»: así está en el diccionario. */
async function dictionaryForm(words: string[], b: Budget, es?: Counts): Promise<{ word: string; relation: string; rows: Row[] } | undefined> {
  if (words[0] === "no") return; // «no tengo ganas» es lo contrario
  const [first, ...rest] = words.join(" ").replace(/^((me|te|se|le|nos|les|lo|la) )*/, "").replace(/ (de|que|a|en|con)$/, "").split(" ");
  if (!rest.length) return;
  const base = basesOf((await b.soon(getRows(SPANISH, first), 900)) ?? [], first, es).find((x) => x.kinds.includes("verb"));
  if (!base) return;
  const word = [base.word, ...rest].join(" "), rows = colombian(word).length ? [] : await b.soon(getRows(SPANISH, word), 900);
  return rows?.length || colombian(word).length ? { word, relation: base.relation, rows: rows ?? [] } : undefined;
}
/** «See you later!» → «see you later»; una pregunta se queda como está. */
const asWay = (en: string) => { const t = en.replace(/(?<!\.)[.!]$/, ""); return /\?$|^I\b|^(Mr|Mrs|God|English|Spanish)\b/.test(t) ? t : t[0].toLowerCase() + t.slice(1); };
const ASKS = /[¿?]|^((a|de|en|por|para|con) )?(que|como|cual|cuales|cuando|donde|quien|quienes|cuant[oa]s?) /;
async function lookPhrase(text: string, b: Budget, en?: Counts, es?: Counts): Promise<Result> {
  const strip = (s: string) => s.replace(/[¿?¡!.,…]/g, "").trim().toLowerCase(), every = await exact(text, "es");
  // «¿Estás bien?» y «estás bien» se guardan juntas. A una pregunta no se le contesta con una afirmación; al revés, la pregunta va detrás: mucha gente no pone los signos
  const asks = ASKS.test(plain(text)), [fit, other] = [true, false].map((yes) => every.filter((p) => /\?/.test(p.es) === (asks === yes))), same = fit.length && asks ? fit : [...fit, ...other];
  // «buenos dias»: con las tildes de la frase guardada
  const spelled = plain(text) !== text.toLowerCase() ? text : (fit.length ? fit : same).find((p) => plain(p.es) !== p.es.toLowerCase() || /^[¿¡]/.test(p.es))?.es.replace(/(?<!\.)\.$/, "") ?? text;
  const bare = strip(plain(spelled) === plain(text) || plain(strip(spelled)) === plain(strip(text)) ? spelled : text), words = bare.split(" "), short = words.length < 6;
  const rare = [...words].sort((x, y) => (es?.get(x) ?? 0) - (es?.get(y) ?? 0))[0];
  const [own, here, around] = await Promise.all([short ? b.soon(getRows(SPANISH, bare), 900) : [], short ? b.soon(getRows(HERE, bare), 900) : [], savedSpanish(accented(rare, es) ?? rare)]);
  const re = new RegExp(`(?<!\\p{L})${plain(bare).replace(/[^\p{L}\p{N} ]/gu, "")}(?!\\p{L})`, "u"), real = around.filter((p) => re.test(plain(p.es).replace(/[^\p{L}\p{N} ]/gu, "")));
  const base = short && !own?.length && !here?.length ? await dictionaryForm(words, b, es) : undefined;
  const listed = readWays(own?.length ? own : (base?.rows ?? []), bare, real, en, es).slice(0, 8), place = (x: string) => (listed.findIndex((w) => exactKey(w.en) === exactKey(x)) + 1 || 99);
  // Primero las que además trae el diccionario, y en su orden: «good morning» antes que «good day»
  const said = uniq(same.map((p) => asWay(p.en))).sort((x, y) => place(x) - place(y)), known = new Set(said.map(exactKey));
  const shown = await illustrate(listed, base?.word ?? bare, real), rest = shown.filter((w) => !known.has(exactKey(w.en)));
  const whole = said.map((x): Way => shown.find((w) => exactKey(w.en) === exactKey(x)) ?? { en: x, when_es: "", note_es: "", register: "neutro", examples: [] });
  const meanings = readMeanings(here ?? []), examples = clean(real).slice(0, 6), isEntry = !!own?.length || meanings.length > 0;
  // Si tiene su propia página, primero lo que dice el diccionario; si no, lo que alguien tradujo de verdad
  const ways = withOurs(colombian(text).length ? text : (base?.word ?? text), [...(own?.length ? [...shown.filter((w) => whole.includes(w)), ...rest, ...whole.filter((w) => !shown.includes(w))] : [...whole.slice(0, 2), ...rest, ...whole.slice(2)])].slice(0, 10));
  const data: SpanishData = { word: !isEntry ? spelled : /\?/.test(spelled) ? `¿${bare}?` : bare, ...(!isEntry && { phrase: true as const }), lemma: base && { word: base.word, relation: base.relation }, meanings, ways, examples, sources: sourcesOf(base?.word ?? bare, listed.length > 0, meanings.length > 0, said.length + examples.length > 0) };
  return { found: true, partial: b.partial, data };
}

/** undefined si no es una palabra ni una frase corta. */
export async function lookupSpanish(raw: string | null): Promise<Result | undefined> {
  const text = cleanPhrase(raw), b = budget(3500);
  if (!text) return;
  const [en, es] = await Promise.all([b.soon(getCounts("en"), 1500), b.soon(getCounts("es"), 1500)]);
  const word = text.replace(/^[¿¡]+|[?!.…]+$/g, "").toLowerCase();
  return /^\p{L}+$/u.test(word) ? lookWord(word, b, en, es) : lookPhrase(text, b, en, es);
}
