import { createHash } from "node:crypto";
import type { AudioClip, Entry, Pair, Phrase, Sense, SpanishEntry, SpanishHit, WordData, WordResponse } from "./types.ts";
import { asGloss, formOf, isOld, isSaying, posEs, regularPast, relationOf, splitLabels, table, type Lemma } from "./labels.ts";
import { evenly, pickIpa, respell, tidyIpa } from "./pronunciation.ts";
import { formsOf, OURS, shows } from "./forms.ts";
import { likelier } from "./language.ts";
import { isListed, exact, exactKey, savedSentences } from "./sentence-bank.ts";
import { FALSE_FRIENDS, MASS, TWO_CASES } from "./tips.ts";

// ---------------------------------------------------------------- Fuentes

type RawSense = { definition: string; tags?: string[]; examples?: string[]; synonyms?: string[]; antonyms?: string[]; translations?: { language: { code: string }; word: string }[]; subsenses?: RawSense[] };
type RawEntry = { partOfSpeech: string; pronunciations?: { type: string; text: string; tags?: string[] }[]; forms?: { word: string; tags?: string[] }[]; senses?: RawSense[]; synonyms?: string[]; antonyms?: string[] };
type RawWord = { word: string; entries: RawEntry[]; source?: { url: string } };
type RowSound = { ipa?: string; audio?: string; tags?: string[]; raw_tags?: string[] };
type RowSense = { glosses?: string[]; raw_glosses?: string[]; tags?: string[]; raw_tags?: string[]; topics?: string[]; form_of?: { word: string; extra?: string }[]; alt_of?: { word: string; extra?: string }[]; examples?: { text?: string; translation?: string }[]; synonyms?: { word: string }[] };
/** Una entrada de kaikki.org, que publica cada Wikcionario ya estructurado, un JSON por línea. */
export type Row = {
  word?: string;
  pos: string;
  /** Solo en la edición española. */
  pos_title?: string;
  senses: RowSense[];
  sounds?: RowSound[];
  idioms?: { word: string }[];
  forms?: { form: string; tags?: string[] }[];
  translations?: { code?: string; lang_code?: string; word?: string; sense?: string; tags?: string[] }[];
};
type Muse = { word: string; score: number; tags?: string[] };

const DAY = 86400;
/** Lo que se espera, en milisegundos, a las fuentes secundarias. La principal tiene más margen. */
const SOON = 2200;
const enc = encodeURIComponent;

const pending = new Set<Promise<unknown>>();
/** Termina cuando llega lo que quedó pedido: si nadie lo espera, un servidor sin estado lo corta y no entra en caché. */
export const settled = () => Promise.all(pending);
/** null: la fuente dice que no existe. undefined: falló. */
function fetchText(url: string): Promise<string | null | undefined> {
  const p = fetch(url, { signal: AbortSignal.timeout(9000), next: { revalidate: 7 * DAY } } as RequestInit)
    .then((r) => (r.ok ? r.text() : r.status === 404 ? null : undefined))
    .catch(() => undefined)
    .finally(() => pending.delete(p));
  pending.add(p);
  return p;
}
/** Una respuesta a la que le falta una fuente no puede quedarse una semana en la CDN. La página lo sabe por `X-Provisional`: Vercel le quita `s-maxage`. */
export const cacheFor = (partial?: boolean) => (partial ? { "Cache-Control": "public, s-maxage=60", "X-Provisional": "1" } : { "Cache-Control": "public, s-maxage=604800, stale-while-revalidate=2592000" }) as Record<string, string>;
/** Deja de esperar a los `ms`, sin cancelar: si llega tarde, queda en caché para la próxima. */
export function within<T>(p: Promise<T>, ms: number): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | number;
  const late = new Promise<undefined>((done) => (timer = setTimeout(done, ms)));
  return Promise.race([p, late]).finally(() => clearTimeout(timer));
}
const parse = <T>(text: string): T | undefined => {
  try { return JSON.parse(text) as T; } catch { return undefined; }
};
const getJson = async <T>(url: string): Promise<T | null | undefined> => {
  const text = await fetchText(url);
  return text ? parse<T>(text) : (text as null | undefined);
};
/** Una fuente que contesta otra cosa (un aviso de error con código 200) cuenta como caída. */
const listOf = <T extends object>(v: unknown, ok: (x: T) => boolean): T[] | undefined => (Array.isArray(v) && v.every((x) => x && typeof x === "object" && ok(x)) ? v : undefined);
const getFree = async (w: string) => { const r = await getJson<RawWord>(`https://freedictionaryapi.com/api/v1/entries/en/${enc(w)}?translations=true`); return r && !listOf(r.entries, () => true) ? undefined : r; };
export const readMuse = (v: unknown) => listOf<Muse>(v, (m) => typeof m.word === "string");
export const getMuse = async (query: string) => readMuse(await getJson(`https://api.datamuse.com/${query}`));

export const ES = "eswiktionary/Ingl%C3%A9s", EN = "dictionary/English", SPANISH = "dictionary/Spanish";
/** Vacío si la palabra no está; undefined si la fuente falló. */
export async function getRows(edition: string, w: string): Promise<Row[] | undefined> {
  const text = await fetchText(`https://kaikki.org/${edition}/meaning/${enc([...w][0])}/${enc([...w].slice(0, 2).join(""))}/${enc(w)}.jsonl`);
  return text ? listOf<Row>(parse(`[${text.trim().replace(/\n/g, ",")}]`), (r) => typeof r.pos === "string" && Array.isArray(r.senses)) : text === null ? [] : undefined;
}
export type Counts = Map<string, number>;
const loaded: Partial<Record<"en" | "es", Promise<Counts | undefined>>> = {};
/** Apariciones por millón en subtítulos de películas. Datamuse cuenta en libros y deja «hello» o «crazy» como poco comunes. */
export const getCounts = (lang: "en" | "es") => (loaded[lang] ??= fetchText(`https://cdn.jsdelivr.net/gh/hermitdave/FrequencyWords@525f9b560de45753a5ea01069454e72e9aa541c6/content/2018/${lang}/${lang}_50k.txt`).then((text) => {
  if (!text || !/^\S+ \d+\n/.test(text)) return void delete loaded[lang];
  const millions = lang === "en" ? 725.12 : 413.26;
  return new Map(text.trim().split("\n").map((l) => { const [w, n] = l.split(" "); return [w, Number(n) / millions]; }));
}));
const freqOf = (m?: Muse) => Number(m?.tags?.find((t) => t.startsWith("f:"))?.slice(2) ?? NaN);

export const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))];
/** Para comparar: sin tildes ni mayúsculas. */
export const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const list = (s: string) => new Set(s.split(" "));
/** Palabras gramaticales: siempre muy comunes, aunque la fuente dé cifras absurdas («must», 8 por millón). */
export const GRAMMAR = list("a an the and or but nor so yet of to in on at by for from with without into onto upon about above below over under between through during before after until since against among than as if because though although while whether unless i you he she it we they me him her us them my your his its our their this that these those who whom whose which what when where why how am is are was were be been being have has had having do does did done doing will would shall should can could may might must ought not no yes all any both each every either neither some few many much more most other another such own same only just also too very then there here now never always often again still even ever up down out off away back");
const MODALS = list("can could may might must shall should will would ought");
export const RUDE = /\b(go(es|ing)? down on|jerk(ing)? off|fuck\w*|shit\w*|cunts?|bitch\w*|cocks?|dicks?|ass|asses|asshole\w*|arse\w*|whores?|sluts?|nigg\w+|fag\w*|piss\w*|tits?|titty|pussy|laid|suck|poof)\b/;
/** Con «\b», que no entiende de tildes, «artículo» y «ridículo» también lo eran. */
export const RUDE_ES = /(?<!\p{L})(sexo oral|correrse|sexualmente|eyacular|testículos?|cachond[oa]s?|genitales|coña|hostias?|cag[aou]\p{L}*|joder|coño|mierda|put[oa]s?|culo|follar\p{L}*|cojones|polla|verga|carajo|maricón|pedos?|pendej[oa]s?)(?!\p{L})/iu;

// ------------------------------------------------ Formas de otras palabras

/** «Abbreviation of television» → television. */
function shortFor(text: string): Lemma | undefined {
  const m = text.match(/^(abbreviation|initialism|acronym|contraction) of (?:the )?([A-Za-z][\w' -]*?)\s*(?:\([^)]*\))?\s*(?:[:;,“.].*)?$/i);
  return m ? { word: m[2], relation: /^abb/i.test(m[1]) ? "abreviatura" : /^con/i.test(m[1]) ? "contracción" : "sigla" } : undefined;
}

// --------------------------------------------------- Wikcionario en español

const FORM_ES = /(?:^|[.;,]\s+)((?:tiempo )?pasado (?:simple|del?)|pretérito|participio|gerundio del?|(?:primera|segunda|tercera) persona|forma (?:arcaica para|del|de la|plural|singular|comparativa|superlativa|verbal|alternativa|flexiva|abreviada)|plural (?:de|irregular)|comparativo (?:irregular )?de|superlativo (?:irregular )?de|grafía|variante|error ortográfico|escritura incorrecta)\b.*$/iu;
export const TOPIC_ES: Record<string, string> = {
  colloquial: "coloquial", informal: "informal", slang: "jerga", vulgar: "vulgar", offensive: "ofensivo", derogatory: "despectivo", euphemistic: "eufemismo", formal: "formal", literary: "literario", poetic: "poético", figuratively: "figurado", figurative: "figurado", humorous: "humorístico", jocular: "humorístico",
  childish: "infantil", rare: "poco común", archaic: "arcaico", obsolete: "en desuso", outdated: "anticuado", dated: "anticuado", dialectal: "dialectal", us: "EE. UU.", uk: "Reino Unido", australia: "Australia", canada: "Canadá", scotland: "Escocia", ireland: "Irlanda", "new-zealand": "Nueva Zelanda",
  computing: "informática", informatics: "informática", medicine: "medicina", anatomy: "anatomía", music: "música", law: "derecho", mathematics: "matemáticas", physics: "física", chemistry: "química", biology: "biología", botany: "botánica", zoology: "zoología", geology: "geología", geography: "geografía", astronomy: "astronomía",
  economics: "economía", finance: "finanzas", business: "negocios", politics: "política", military: "militar", nautical: "náutica", sports: "deportes", religion: "religión", philosophy: "filosofía", psychology: "psicología", linguistics: "lingüística", grammar: "gramática", architecture: "arquitectura", electronics: "electrónica", electricity: "electricidad",
  aviation: "aviación", typography: "tipografía", printing: "imprenta", metallurgy: "metalurgia", mining: "minería", photography: "fotografía", cooking: "cocina", gastronomy: "cocina", games: "juegos", "card-games": "juegos de cartas", baseball: "béisbol", football: "fútbol", theater: "teatro", television: "televisión", mythology: "mitología", heraldry: "heráldica",
};
const DAYS = /^(lunes|martes|miércoles|jueves|viernes|sábado|domingo|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b/i;

/** Quita los restos de la edición wiki y deja la definición como en un diccionario bilingüe: sin mayúscula ni punto. */
export function cleanGloss(gloss: string, keepCase = false): string {
  let s = gloss
    .replace(/\^\(\[?[^)]*\]?\)|\[cita requerida\]|_\([\d, ]+\)| ?\(definiciones [^)]*\)/gi, "").replace(/[₀-₉₋]+/g, "").replace(/(?<=\p{L}{3})[⁰¹²³⁴-⁹]+/gu, "").replace(/'{2,}/g, "")
    // «(Puma concolor) Puma»: el nombre científico sobra
    .replace(/^\((?:[A-Z][a-z]+ [a-z]+|[A-Z][a-z]+idae)\)\s*/, "").replace(/^(\((?:[^()]|\([^()]*\))*\)):\s*/, "$1 ").replace(/\bde el (?=\p{Ll})/gu, "del ").replace(/\s+/g, " ").replace(/ ([,.;:])/g, "$1").replace(/^[:;,.\s]+/, "").trim();
  s = s.replace(/\.? (Ver|Véase)( también)? [a-z' ]+( y [a-z' ]+)?\.?$/, "");
  if (!/\b(?:UU|etc|Sr|Sra|Dr|m)\.$/.test(s)) s = s.replace(/[.:;,]+$/, "");
  const first = s.match(/\p{L}[\p{L}.]*/u)?.[0] ?? "";
  return keepCase || /^\p{Lu}[.\p{Lu}]/u.test(first) ? s : s.replace(/^((?:\P{L}*\([^)]*\))?\P{L}*)(\p{Lu})(?=\p{Ll}|[\s,;.]|$)/u, (_, a, c) => a.toLowerCase() + c.toLowerCase()).replace(/(?<=: ["«“]?)\p{Lu}(?=\p{Ll})/gu, (c) => c.toLowerCase());
}
export function kindOf(title: string): string {
  const t = title.toLowerCase();
  if (/propi[oa]|antropónimo/.test(t)) return "nombre propio";
  if (t.startsWith("forma ")) return /verbal/.test(t) ? "verbo" : /adjetiva/.test(t) ? "adjetivo" : /adverbial/.test(t) ? "adverbio" : "sustantivo";
  return t.match(/^(?:locución )?\p{L}+/u)?.[0] ?? t;
}
const OFF = /jerga|vulgar|desuso|arcaico|anticuado|poco común/;
type Spanish = SpanishEntry & { sounds: RowSound[] };
const ipaOf = (sounds: RowSound[]) => sounds.find((s) => s.ipa)?.ipa;

/** Definiciones limpias por categoría y, aparte, de qué palabras es forma. */
export function readSpanish(rows: Row[], word: string): { entries: Spanish[]; forms: Lemma[] } {
  const entries: Spanish[] = [], forms: Lemma[] = [];
  for (const { pos, pos_title, senses, sounds = [] } of rows) {
    const kind = kindOf(pos_title ?? pos), found: SpanishEntry["senses"] = [];
    for (const s of senses) {
      let gloss = s.glosses?.at(-1) ?? "";
      const bare = gloss.replace(/(?<=\p{L})[⁰¹²³⁴-⁹]+/gu, ""), f = bare.match(FORM_ES), relation = f && relationOf(f[0]);
      const base = f && (s.form_of?.[0]?.word ?? f[0].match(/(?:\(to\)|\bverbo|\bdel?)\s+(?!(?:verbo|modo|plural|singular|presente|pasado|participio|infinitivo|adjetivo|adverbio|sustantivo|indicativo|subjuntivo)\b)([A-Za-z][A-Za-z' -]*?)\s*(?:[(:,;.].*)?$/)?.[1]);
      if (f && base && relation) {
        if (base.toLowerCase() !== word.toLowerCase()) forms.push({ word: base.replace(/^to /, ""), relation: relation === "participio" && word.endsWith("ing") ? "forma en -ing" : relation });
        // «Pies. Forma del plural de foot.» → «Pies»; «Comparativo irregular de bad: peor.» → «peor»
        gloss = bare.slice(0, f.index) || (/^(compar|superl)ativo$/.test(relation) && f[0].match(/: *["«“]?((?!sumamente)[^:"»”]{3,40})["»”]?\.?$/)?.[1]) || "";
      } else if (s.tags?.includes("form-of")) continue;
      const topics = [...(s.raw_tags ?? []), ...(s.tags ?? []), ...(s.topics ?? [])];
      // «Turkey» es «Turquía», pero «English» es «inglés» y «Monday», «lunes»
      const name = /^\p{Lu}/u.test(word) && (kind === "nombre propio" || kind === "sigla" || /^\p{Lu}\p{Ll}/u.test(word)) && (kind === "nombre propio" || /^(sustantivo|abreviatura|sigla|locución sustantiva)$/.test(kind)) && !DAYS.test(gloss) && !/Glotónimos|Gentilicios/.test(topics.join()) && (kind === "nombre propio" || !/^(el|la|los|las|una?) /i.test(gloss));
      const text = cleanGloss(gloss, name);
      // «Sumamente bad»: la plantilla no tradujo la base
      if (/^sumamente /.test(text) && forms.some((x) => text.endsWith(` ${x.word}`))) continue;
      if (!/\p{L}/u.test(text) || /¦|\b(which|with|often|used|overhung)\b/.test(text)) continue;
      found.push({ text, labels: uniq(topics.map((t) => TOPIC_ES[t.toLowerCase()])) });
    }
    if (!found.length) continue;
    found.sort((a, b) => Number(OFF.test(a.labels.join())) - Number(OFF.test(b.labels.join())));
    let e = entries.find((x) => x.pos === kind && (!sounds.length || !x.sounds.length || ipaOf(x.sounds) === ipaOf(sounds)));
    if (!e) entries.push((e = { pos: kind, senses: [], sounds }));
    for (const s of found) if (!e.senses.some((x) => x.text === s.text)) e.senses.push(s);
  }
  return { entries, forms };
}

// --------------------------------------------------- Wiktionary en inglés

export function mapSense(raw: RawSense): Sense {
  const { labels, text } = splitLabels(raw.definition);
  return {
    def: text,
    labels,
    old: isOld(labels.join(" ")) || (raw.tags ?? []).some(isOld),
    formOf: formOf(text)?.word,
    examples: (raw.examples ?? []).filter((e) => e.length < 160).slice(0, 3),
    es: uniq((raw.translations ?? []).filter((t) => t.language.code === "es").map((t) => cleanTranslation(t.word) ?? "")),
    children: (raw.subsenses ?? []).map(mapSense),
  };
}

const beats = (w: string) => (w.toLowerCase().match(/[aeiouy]+/g)?.length ?? 0) - (/[^aeiouyl]e$/.test(w) ? 1 : 0);
function mapForms(raw: RawEntry, word: string): Entry["forms"] {
  if (raw.partOfSpeech === "verb" && MODALS.has(word)) return [];
  const want: [string, string[]][] =
    raw.partOfSpeech === "verb"
      ? [["él / ella", ["present", "singular", "third-person"]], ["pasado", ["past"]], ["participio", ["participle", "past"]], ["-ing", ["participle", "present"]]]
      : raw.partOfSpeech === "noun"
        ? [["plural", ["plural"]]]
        : [["comparativo", ["comparative"]], ["superlativo", ["superlative"]]];
  return want.flatMap(([label, tags]) => {
    const all = (raw.forms ?? []).filter((f) => f.tags?.length === tags.length && tags.every((t) => f.tags!.includes(t)) && /^[a-z]/i.test(f.word));
    // «comfortabler» está en el diccionario, no en la calle
    const long = beats(word) > (/[^aeiou](y|le|ow|er)$/.test(word) ? 2 : 1) && all.find((f) => /^(more|most) /.test(f.word));
    const f = long || all[0];
    return f ? [{ label, word: f.word }] : [];
  });
}

export function mapEntry(raw: RawEntry, word = ""): Entry {
  const ipa = (raw.pronunciations ?? []).filter((p) => p.type === "ipa");
  const weak = /^(the|an?)$/.test(word);
  // «Used other than figuratively: see throw, up» no dice nada
  const senses = (raw.senses ?? []).filter((s) => !/^(\([^)]*\) )?Used other than /i.test(s.definition));
  return {
    pos: raw.partOfSpeech,
    us: pickIpa(ipa, "us", weak),
    uk: pickIpa(ipa, "uk", weak),
    forms: mapForms(raw, word),
    senses: (senses.length ? senses : raw.senses ?? []).map(mapSense),
    synonyms: uniq([...(raw.synonyms ?? []), ...(raw.senses ?? []).flatMap((s) => s.synonyms ?? [])]).slice(0, 14),
    antonyms: uniq([...(raw.antonyms ?? []), ...(raw.senses ?? []).flatMap((s) => s.antonyms ?? [])]).slice(0, 10),
  };
}
const flat = (s: Sense): Sense[] => [s, ...s.children.flatMap(flat)];

// ------------------------------------------------------------ Traducciones

const ELSEWHERE = /^(spain|mexico|argentina|rioplatense|uruguay|chile|peru|bolivia|cuba|venezuela|ecuador|caribbean|central-america|puerto-rico|costa-rica|el-salvador|guatemala|honduras|nicaragua|panama|paraguay|dominican-republic)$/i;
const WHOLE: Record<string, string> = table({ gran: "grande", buen: "bueno", primer: "primero", tercer: "tercero", algún: "alguno", ningún: "ninguno", cualquier: "cualquiera" });
/** Una equivalencia que se pueda mostrar suelta: corta y sin anotaciones. */
export function cleanTranslation(s: string): string | undefined {
  if (/\((disused|archaic|obsolete|dated|rare)/i.test(s)) return;
  const t = (WHOLE[s] ?? s).replace(/(?<=\p{L})\((e?s)\)/gu, "$1").replace(/\([^)]*\)/g, " ").replace(/ [mf] .*$/, "").trim().replace(/^[¡¿"“«]+|[!?.,"”»…]+$/g, "").replace(/\bsólo\b/g, "solo").replace(/\s+/g, " ").trim();
  return /^\p{L}[\p{L}' -]*$/u.test(t) && t.split(" ").length <= 5 && t.length <= 32 && !(t.length < 3 && !/^(sí|no|yo|tú|él|ir|de|en|a|y|o|si|ya|ni|su|mi|me|te|lo|la|le|se|tv|go|té|fe|as|ex|ay|eh|ah|oh|uy|ja)$/i.test(t)) && !/^(cúy|dedlain$|sóftwer$|récor$|crismes$|sipi$|seh$)/i.test(t) ? t : undefined;
}
const EXPLAINS = /^(perteneciente|relativ[oa]s?|relacionad[oa]s?|referente|propi[oa]s? de|dich[oa]s?|dícese|úsase|se (dice|usa|emplea|aplica)|usad[oa]s? (para|como|en)|emplead[oa]s? (para|como|en)|utilizad[oa]s? (para|como|en)|indica|expresa|introduce|denota|corresponde|sinónimo|hipocorístico|apellido|nombre de|sigla|abreviatura de|primera persona|segunda persona|tercera persona|en particular|por (extensión|analogía)|figurativamente|en sentido|hablando de|tratándose de|de (forma|manera|modo)|en (varios|algunos|ciertos)|sin (traducción|equivalente)|para (indicar|expresar|formar))(?!\p{L})/iu;
const CONTEXT = /^\s*(dich[oa]s?|hablando|tratándose|referid[oa]s?|en (general|particular|sentido|deportes)|por extensión|de (un|una|alguien|personas|manera|forma|modo))(?!\p{L})/iu;
const NOT_ALONE = /^((etc|más|demás|similares)$|(que|quien|se|si|cualquier|algun[oa]?s?|algún|ciert[oa]s?|persona|acto|acción|efecto|conjunto|parte|tipo|especie|forma|nombre|más|pero|sus?|otr[oa]s|a veces|\p{L}+mente) |(de|en|a|con|por|para) (un|una|unos|unas|el|la|los|las|algo|alguien|algún)(?!\p{L}))|(sobre|para)$|\p{L} que \p{L}/iu;
const size = (s: string) => s.split(" ").length;
/** «bonito, bonita»: con el masculino basta. */
const oneGender = (xs: string[]) => xs.filter((x, i) => !/as?$/.test(x) || !xs.some((y, j) => j !== i && y === x.replace(/a(s?)$/, "o$1")));
/** «funcionar, estar en marcha» → sus equivalencias; una explicación no da ninguna. */
export function equivalents(text: string): string[] {
  if (/^\(seguid[oa]/i.test(text)) return [];
  let s = text.replace(/\([^)]*\)/g, " ").replace(/^contracción de [^,:;]*[,:;]?/i, "").trim();
  // «El acto de explicar: explicación», pero «decaer: llegar a estar sucio»
  const [before, after] = s.split(/: */);
  if (after) s = EXPLAINS.test(before) || size(after) <= size(before) ? after : before;
  const valid = (p: string) => {
    const t = cleanTranslation(p.trim().replace(/^(un|una|el|la|los|las) (?=[^ ]+$)/i, ""));
    return t && size(t) <= 3 && !EXPLAINS.test(t) && !NOT_ALONE.test(t) ? t : undefined;
  };
  const quoted = [...s.matchAll(/["“«]([^"”»]{2,30})["”»]/g)].flatMap((m) => valid(m[1]) ?? []);
  if (quoted.length) return quoted;
  return s.split(/[;.] ?/).flatMap((piece) => {
    // «Dicho del mar, agitado» y «de manera correcta, correctamente»: lo que sirve viene después
    const body = CONTEXT.test(piece) ? piece.replace(/^[^,]*,?/, "") : piece;
    if (EXPLAINS.test(body.trim()) || /^(ver|véase) ./i.test(body)) return [];
    const parts = body.split(/,| o | u | y |\//).filter((x) => x.trim());
    // «Ser o actuar como padre»: ese «ser» no traduce nada
    const good = parts.map((x) => (parts.length > 1 && /^\s*(ser|estar|haber)\s*$/i.test(x) ? undefined : valid(x)));
    // «Tratamiento o vocativo para un hombre» se explica entera; «mueble, objeto que…» empieza por la equivalencia
    if (good.every(Boolean)) return oneGender(good as string[]);
    const head = body.includes(",") ? valid(body.split(",")[0]) : undefined;
    return head ? [head] : [];
  });
}

const CODES: [RegExp, string][] = [[/^(verb|locución verbal)/, "v"], [/^(noun|sustantivo|locución sustantiva)/, "n"], [/^adj/, "adj"], [/^(adv|locución adverbial)/, "adv"]];
const FUNCTION = /^(prep|post|conj|pron|det|art|part[ií]c|contra)/;
const UNUSED = 4;
/** Lugar de cada categoría por uso real: «just» es antes adverbio («solo») que adjetivo («justo»). `tags` viene de Datamuse, que no conoce las gramaticales. */
const placeOf = (pos: string, first: boolean, tags: string[]) => {
  if (FUNCTION.test(pos)) return first ? -0.5 : 0.5;
  if (/^(interje|intj)/.test(pos)) return first ? -0.5 : 1.5;
  if (/^(name|nombre propio)/.test(pos)) return UNUSED + 1;
  const at = tags.indexOf(CODES.find(([re]) => re.test(pos))?.[1] ?? "");
  return at >= 0 ? at : tags.length ? UNUSED : first ? 0 : 1;
};

type Group = { sense: string; words: { word: string; off: number }[] };
/** Se dice en otro país, y no aquí. */
const isLocal = (tags: string[] = []) => tags.some((x) => ELSEWHERE.test(x)) && !tags.some((x) => /colombia|latin-america/i.test(x));
/** Traducciones de una entrada de kaikki, agrupadas por acepción. */
function groupsOf(r: Row): Group[] {
  const out: Group[] = [];
  for (const t of r.translations ?? []) {
    if ((t.code ?? t.lang_code) !== "es" || !t.word || t.tags?.some((x) => /obsolete|archaic|dated|rare|misspelling/.test(x))) continue;
    const word = cleanTranslation(t.word), sense = t.sense ?? "";
    if (!word) continue;
    let g = out.find((x) => x.sense === sense);
    if (!g) out.push((g = { sense, words: [] }));
    g.words.push({ word, off: isLocal(t.tags) ? 0.3 : t.tags?.some((x) => /vulgar|slang|uncommon/.test(x)) ? 0.4 : 1 });
  }
  for (const g of out) {
    const keep = oneGender(g.words.map((w) => w.word));
    g.words = g.words.filter((w) => keep.includes(w.word)).sort((a, b) => b.off - a.off);
  }
  return out;
}
// Lo que no se adivina por la raíz. Sin tildes, «dé» y «sé» son «de» y «se», que están en todas partes: no se buscan
const CONJUGATED: Record<string, string> = table({
  ir: "va|vas|vamos|van|voy|fue|fuer\\w+|fui\\w*|iba\\w*|yendo|vaya\\w*|ido|ir|ire\\w*|iria\\w*", ver: "ve[ns]?|veo|vemos|vi|vio|viste|vimos|vier\\w+|vist[oa]s?|viendo|vea\\w*|veia\\w*|ver(?:e|as?|an?|emos|ia\\w*)?", dar: "da[ns]?|doy|damos|di|dio|diste|dimos|dier\\w+|dad[oa]s?|dando|de[ns]|demos|daba\\w*|dar(?:e|as?|an?|emos|ia\\w*)?", oir: "oigo|oye\\w*|oyo|oi\\w*", tener: "teng\\w+|tuv\\w+|tendr\\w+|ten", hacer: "hic\\w+|hizo|haga\\w*|hago|har[eai]\\w*|hech[oa]s?|haz", decir: "dij\\w+|dig\\w+|dir\\w+|dich[oa]s?|di",
  poner: "pus\\w+|pong\\w+|puest[oa]s?|pondr\\w+|pon", venir: "vin\\w+|veng\\w+|vendr\\w+|ven", querer: "quis\\w+|querr\\w+", poder: "podr\\w+", saber: "sup\\w+|sep\\w+|sabr\\w+", traer: "traj\\w+|traig\\w+", caer: "caig\\w+", salir: "salg\\w+|saldr\\w+|sal", morir: "muert[oa]s?", romper: "rot[oa]s?", abrir: "abiert[oa]s?", escribir: "escrit[oa]s?",
  volver: "vuelt[oa]s?", descubrir: "descubiert[oa]s?", resolver: "resuelt[oa]s?", mantener: "mantuv\\w+|manteng\\w+", obtener: "obtuv\\w+|obteng\\w+", detener: "detuv\\w+|deteng\\w+",
});
const ENDING = "(?:[aeio]|[aeio]s|[aei]n|[aei]mos|[ai]d[oa]s?|(?:a|ie|e)ndo|[aei]r(?:e|a|as|an|on|emos|amos|ia\\w*)?|[ai]ba\\w*|ia\\w*|io|ier\\w*|[ai]ste\\w*)", CLITIC = "(?:me|te|se|nos|l[aeo]s?)*";
/** Reconoce una traducción dentro de una frase, también conjugada: «cerrar» en «cierra la puerta». */
export function seenAs(translation: string): RegExp {
  const parts = plain(translation).split(" ").map((w, i) => {
    const verb = w.replace(/(?<=[aei]r)se$/, ""), stem = i === 0 && verb.match(/^(\w+)[aei]r$/)?.[1];
    if (i === 0 && (CONJUGATED[verb] || (stem && stem.length > 1))) {
      // cerrar → cierra, contar → cuenta, pedir → pide; buscar → busqué, seguir → sigo, leer → leyó
      const root = (stem || "").replace(/[eou](?=(?:[^aeiou]|(?<=g)u)*$)/, (v) => ({ e: "(?:e|ie|i)", o: "(?:o|ue|u)", u: "(?:u|ue)" })[v]!)
        .replace(/c$/, "(?:c|qu|zc|z|j)").replace(/z$/, "(?:z|c)").replace(/g$/, "(?:g|gu|j)").replace(/gu$/, "gu?").replace(/([aeou]|\(\?:[^)]*\))$/, "$1y?");
      return `(?:${[stem && stem.length > 1 && root + ENDING, CONJUGATED[verb]].filter(Boolean).join("|")})${CLITIC}`;
    }
    return /z$/.test(w) ? `${escape(w.slice(0, -1))}(?:z|ces)` : /..o$/.test(w) ? `${escape(w.slice(0, -1))}[oa]s?` : `${escape(w)}(?:e?s)?`;
  });
  return new RegExp(`(?<!\\p{L})${parts.join(" (?:\\w+ )?")}(?!\\p{L})`, "u");
}
/** Tan frecuentes en español que verlas en una frase no prueba nada. */
const EVERYWHERE = /^(ser|estar|haber|que|de|a|en|no|el|la|los|las|lo|se|es|mas|muy|como|si|con|por|para|un|una|yo|su|al)$/;
type Usage = ((translation: string, names?: Pick<Set<string>, "has">) => number) & { /** Hay frases bastantes para fiarse */ any: boolean };
/** En qué parte de las frases traducidas aparece cada equivalencia. `names`: lo que no cuenta: «almuerzo» no prueba «almorzar», ni «trabaja», «trabajo». */
function usage(pairs: Pair[]): Usage {
  const all = pairs.map((p) => plain(p.es)), seen = new Map<string, string[]>();
  const any = all.length > 4;
  return Object.assign((t: string, names?: Pick<Set<string>, "has">) => {
    const key = plain(t);
    if (!any || EVERYWHERE.test(key)) return 0;
    let hits = seen.get(key);
    if (!hits) { const re = seenAs(t); seen.set(key, (hits = all.flatMap((x) => x.match(re)?.[0] ?? []))); }
    return Math.max(0, hits.filter((x) => x === key || x === `${key}s` || !names?.has(x)).length / all.length - (/^(ir|tener|hacer|poder|decir|bien|todo|ya)$/.test(key) ? 0.08 : 0));
  }, { any });
}

/** ¿Se oye en las películas dobladas? «endurecer» no está en la lista, pero «endurecido» sí. */
function isHeard(w: string, counts: Counts): boolean {
  const stem = w.replace(/([aei]r(se)?|[oa]s?|e?s)$/, "");
  if (counts.has(w) || (stem.length > 2 && ["a", "e", "o", "s"].some((x) => counts.has(stem + x)))) return true;
  if (stem.length > 5) for (const x of counts.keys()) if (x.startsWith(stem)) return true;
  return false;
}

// En Colombia se entienden, pero se dicen de otra manera
const SPAIN = /^(?:enfadad[oa]|enfadarse|ordenador|móvil|aparcar|zumo|patata|coche|chaval|guay|cabreado|billete|cerillo|gilipollas|gilipollez|alubia|judía|abusón|tarta|jersey|melocotón|cacahuete|lavabo|retrete|maletero|atasco|chirona|trullo|fetén|mono|chulo|quilombo|heladera|frigorífico|beicon|panceta|piruleta|fregona|chándal|bañador|albornoz|aparcamiento|sujetador|braga|camarero|espabilar|bancar|conducir|por mor de|a la postre|con toda la barba|pelín|de vero|acojonante|buey|patos[oa]|cabezota)(?:s|es)?$/;
/** `base`: viene de la palabra de la que esta es forma. */
type Ranked = { word: string; score: number; place: number; kind: string; base?: boolean };
/** Listas de frecuencia: la española dice qué se oye; la inglesa delata lo que quedó sin traducir. */
type Lists = { es?: Counts; en?: Counts };
/** Pesan la categoría más usada, las primeras acepciones, que las dos fuentes coincidan y, sobre todo, cómo se traduce en frases reales. */
function weigh(entries: Entry[], spanish: SpanishEntry[], rows: Row[], tags: string[], used: Usage, { es, en }: Lists = {}): Ranked[] {
  const found = new Map<string, Ranked>(), covered = new Map<string, number>();
  const kindOf = (pos: string) => CODES.find(([re]) => re.test(pos))?.[1] ?? pos;
  const add = (word: string, pos: string, first: boolean, top: number, group: number, i: number) => {
    const key = plain(word), was = found.get(key), place = placeOf(pos, first, tags), score = top / (1 + 1.4 * Math.max(0, place)) / (1 + 0.35 * group) / (1 + 0.35 * i);
    if (!was) return void found.set(key, { word, score, place, kind: kindOf(pos) });
    // Que dos fuentes coincidan ayuda, sin saltarse el orden de la española
    was.score = Math.max(was.score, score) + Math.min(was.score, score) / 2;
    if (place < was.place) [was.place, was.kind] = [place, kindOf(pos)];
  };
  spanish.forEach((e, k) => e.senses.forEach((s, j) => equivalents(s.text).forEach((t, i) => {
    covered.set(kindOf(e.pos), (covered.get(kindOf(e.pos)) ?? 0) + 1);
    const labels = s.labels.join();
    add(t, e.pos, k === 0, /ofensivo|despectivo/.test(labels) ? 1 : OFF.test(labels) ? 4 : labels ? 7 : 12, j, i);
  })));
  // «get» → «conciliar»: donde la española ya dice bastante, lo que solo trae la inglesa casi no cuenta
  const extra = (pos: string, word: string) => ((covered.get(kindOf(pos)) ?? 0) > 1 && !found.has(plain(word)) ? 1.6 : 6);
  if (rows.some((r) => r.translations?.length)) {
    const seen = new Map<string, number>();
    rows.forEach((r, k) => groupsOf(r).forEach(({ words }) => {
      const g = seen.get(r.pos) ?? 0;
      seen.set(r.pos, g + 1);
      words.forEach(({ word, off }, i) => add(word, r.pos, k === 0, extra(r.pos, word) * off, g, i));
    }));
  } else entries.forEach((e, k) => e.senses.filter((s) => !s.old).forEach((s, j) => flat(s).flatMap((x) => x.es).forEach((t, i) => add(t, e.pos, k === 0, extra(e.pos, t), j, i))));

  // «guajolote», «moblaje»: correctas, pero nadie las dice
  const all = [...found.values()].filter((o) => !es || (en?.get(o.word) ?? 0) <= 20 * ((es.get(o.word) ?? 0) + 0.5));
  const odd = new Set(es ? all.filter((o) => !o.word.split(" ").every((w) => isHeard(w.toLowerCase(), es))) : []);
  const names = new Set(all.filter((o) => o.kind !== "v").map((o) => plain(o.word))), proof = new Map<string, number>();
  const verbs = all.filter((o) => o.kind === "v").map((o) => seenAs(o.word)), conjugated = { has: (x: string) => verbs.some((re) => re.test(x)) };
  for (const o of all) {
    // «cabrito» va antes que «niño» en la fuente: sin frases que lo aclaren, decide cuál se oye más
    if (es && !used.any) o.score *= 1 + Math.min(1, Math.log10(1 + (es.get(o.word.toLowerCase()) ?? 0)) / 2.5);
    const n = used(o.word, o.kind === "v" ? names : o.kind === "n" ? conjugated : undefined);
    o.score = o.score * (odd.has(o) ? 0.35 : 1) * (SPAIN.test(o.word) ? 0.5 : 1) + (SPAIN.test(o.word) ? 10 : 40) * n * (o.place < UNUSED ? 1 : 0.5);
    proof.set(o.kind, Math.max(n, proof.get(o.kind) ?? 0));
  }
  // De una categoría que casi no se usa solo se echa mano si no hay más
  const top = Math.max(...all.map((o) => o.score)), usual = all.filter((o) => o.place < UNUSED || used(o.word) > 0.1);
  const kept = (usual.length > 1 ? usual : all).filter((o) => o.score >= top * (odd.has(o) ? 0.25 : 0.08));
  // «tell» también es un montículo artificial, pero en las frases siempre es verbo: al final
  if (Math.max(...proof.values()) > 0.25) for (const o of kept) if (proof.get(o.kind)! < 0.03) o.score /= 2;
  return kept;
}
/** ¿Dicen lo mismo? «poner» y «ponerse», «noticia» y «noticias», «cuidar» y «cuidar de», «lunes» y «en lunes». */
const repeats = (a: string, b: string) => {
  const [x, y] = [plain(a), plain(b)];
  return y === x || y === `${x}s` || y === `${x}es` || (/..[aei]r$/.test(x) && /^(se|les?)$/.test(y.replace(x, ""))) || [`${x} de`, `${x} a`, `${x} con`, `en ${x}`, `de ${x}`].includes(y);
};
/** Ordena y deja una sola de las que se repiten; el singular, salvo que se busque un plural. */
function best(all: Ranked[], plural = false): Ranked[] {
  const out: Ranked[] = [], pluralOf = (a: string, b: string) => plain(a) === `${plain(b)}s` || plain(a) === `${plain(b)}es`;
  for (const o of all.sort((a, b) => b.score - a.score)) {
    const at = out.findIndex((x) => repeats(x.word, o.word) || repeats(o.word, x.word));
    if (at >= 0) { if (plural ? pluralOf(o.word, out[at].word) : pluralOf(out[at].word, o.word)) out[at] = o; continue; }
    // «isla» y «formar una isla», «minuto» y «minuto de arco»: la larga no añade nada
    if (!/ /.test(o.word) || /^(hacer|tener|dar|tomar|poner|estar|ser) /.test(o.word) || !out.some((x) => ` ${plain(o.word)} `.includes(` ${plain(x.word)} `))) out.push(o);
  }
  return out.slice(0, 10);
}
export const rankTranslations = (entries: Entry[], spanish: SpanishEntry[] = [], rows: Row[] = [], tags: string[] = [], pairs: Pair[] = [], es?: Counts): string[] => best(weigh(entries, spanish, rows, tags, usage(pairs), { es })).map((o) => o.word);

const stems = (s: string) => new Set((s.toLowerCase().match(/[\p{L}\d]{3,}/gu) ?? []).filter((w) => !/^(the|and|for|with|that|which|from|into|used|something|someone|one|etc|especially|usually|see|also)$/.test(w)).map((w) => w.replace(/(ing|ed|es|s)$/, "")));
export const POS_EN: Record<string, string> = { adj: "adjective", adv: "adverb", prep: "preposition", conj: "conjunction", pron: "pronoun", intj: "interjection", det: "determiner", num: "numeral" };
/** La fuente principal pierde muchas traducciones («close» → «cerrar»): se cuelgan de la acepción que describe lo mismo. */
export function attachTranslations(entries: Entry[], rows: Row[]) {
  for (const r of rows) {
    const senses = entries.filter((e) => e.pos === (POS_EN[r.pos] ?? r.pos)).flatMap((e) => e.senses.flatMap(flat)).filter((s) => !s.formOf);
    const have = new Set(senses.flatMap((s) => s.es.map(plain)));
    for (const { sense, words } of groupsOf(r)) {
      const es = words.filter((w) => w.off === 1).map((w) => w.word).slice(0, 5);
      if (!es.length || es.some((w) => have.has(plain(w)))) continue;
      const want = stems(sense);
      let best: Sense | undefined, top = 0.49;
      for (const s of senses) {
        const n = senses.length === 1 ? 1 : [...stems(s.def)].filter((w) => want.has(w)).length / (want.size || 1);
        if (n > top) [best, top] = [s, n];
      }
      if (best) best.es = uniq([...best.es, ...es]);
    }
  }
}

/** «Nice» no es «paja», que solo se dice en el Perú, ni «good», «fetén»: de cada acepción queda lo que se oye aquí, y primero lo que ya está en la cabecera. */
export function heardHere(entries: Entry[], rows: Row[], shown: string[], es: Counts, en?: Counts) {
  const local = new Set(rows.flatMap((r) => (r.translations ?? []).filter((t) => isLocal(t.tags)).map((t) => plain(cleanTranslation(t.word ?? "") ?? ""))));
  const at = (t: string) => shown.findIndex((x) => plain(x) === plain(t)) + 1 || 99, often = (t: string) => Math.min(...t.toLowerCase().split(" ").map((w) => es.get(w) ?? 0));
  for (const s of entries.flatMap((e) => e.senses.flatMap(flat))) {
    const top = Math.max(...s.es.map(often));
    s.es = s.es.filter((t) => at(t) < 99 || (!SPAIN.test(t) && !local.has(plain(t)) && often(t) > top / 20 && (en?.get(t) ?? 0) <= 20 * (often(t) + 0.5))).sort((a, b) => at(a) - at(b) || often(b) - often(a));
  }
}

// ------------------------------------------------------------- Grabaciones

type Accent = AudioClip["accent"];
// De dónde es quien graba en Lingua Libre: no siempre está etiquetado
const SPEAKERS: [Accent, RegExp][] = [
  ["uk", /^(Vealhurl|Back ache|Berrely|I learned some phrases|Mélange a trois|Usmaan|عُثمان|Soundguys|Rho9998|Tesco250|PRB|AcpoKrane|Ov3for)/],
  ["us", /^(Grendelkhan|Wodencafe|Simplificationalizer|She animates|SpringProof|Samuel Muldoon|Muldoonsamuel55|Semperosculto|Vininn126|Persent101|Assorted|Naomi|Flame, not lame|Graycier|Zazollo|Nail123Real|Byrhtnoð|John\.d\.new77|StuckInLagToad|Qwertygiy|AcornFrog|Fae7|Sapaa)/],
  ["ca", /^(Ajshul|PerfectSoundWhatever|Acadienenexil)/], ["au", /^(Jjamesryan|Pvanp7|Typheuss)/], ["otro", /^(Lirazelf|Greenman|Robust Footman|Nattes à chat)/],
];
const PLACES: [Accent, RegExp][] = [
  ["otro", /scotland|escocia|new.zealand|nueva zelanda|south.africa|sudáfrica|ireland|irlanda|india\b|switzerland|suiza|jamaica|philippines|filipinas|singapore/i],
  ["au", /australia|queensland|brisbane|sydney|melbourne/i],
  ["ca", /columbia|ontario|toronto|vancouver|quebec|nuevo brunswick/i],
  ["us", /california|texas|connecticut|jersey|los.[aá]ngeles|colorado|maryland|carolina|nueva inglaterra|new.england|new.mexico|nuevo méxico|york city|nueva york|new.york|p[ei]nn?s[iy]lvania|[ph]h?iladel(ph|f)ia|milwaukee|tulsa|tennessee|ohio|virginia|florida|georgia|michigan|indiana|wisconsin|illinois|chicago|boston|washington|oreg[oó]n|arizona|midwest|southern.us/i],
  ["uk", /london|londres|berkshire|gloucestershire|england|inglaterra|gran bretaña|lincolnshire|hampshire|yorkshire|wales|gales/i],
  ["us", /^(US|USA|EE\. ?UU\.?|estados unidos|general.american)\b/i], ["uk", /^(UK|RP|received.pronunciation|reino unido|british)\b/i], ["ca", /^canad[aá]/i],
];
const placeAccent = (tag: string) => PLACES.find(([, re]) => re.test(tag))?.[0];
const ODD_VOICE = /regional|dialect|nonstandard|obsolete|archaic|no nativo|atípico|imitating/i, FAINT = /unstressed|átono|sin énfasis/i;

const decode = (s: string) => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&quot;/g, '"').replace(/&amp;/g, "&");
/** Dirección en MP3 de una grabación de Commons. Se calcula: la que da kaikki falla con los apóstrofos. */
export function audioUrl(file: string): string {
  const name = decode(file).trim().replace(/ /g, "_").replace(/^\p{L}/u, (c) => c.toUpperCase());
  const h = createHash("md5").update(name).digest("hex"), path = `${h[0]}/${h.slice(0, 2)}/${enc(name)}`;
  return `https://upload.wikimedia.org/wikipedia/commons/${/\.mp3$/i.test(name) ? path : `transcoded/${path}/${enc(name)}.mp3`}`;
}
/** Manda el nombre del archivo; luego, quien graba; al final, las etiquetas, de la más concreta a la más general. */
export function accentOf(file: string, tags: string[] = []): Accent {
  const code = file.match(/^en[-_ ](us|nyc|uk|gb|aus?|ca|nz|ie|sc|in|za)\b/i)?.[1].toLowerCase() ?? file.match(/ (US|UK)\.\w+$/)?.[1].toLowerCase();
  if (code) return /^(us|nyc)$/.test(code) ? "us" : /^(uk|gb)$/.test(code) ? "uk" : /^au/.test(code) ? "au" : code === "ca" ? "ca" : "otro";
  const who = file.match(/^LL-Q\d+[^-]*-(.+)-[^-]*$/)?.[1].replace(/_/g, " ");
  // «Etimología 1: Received Pronunciation, General American» describe el AFI, no a quien habla
  return (who && SPEAKERS.find(([, re]) => re.test(who))?.[0]) || tags.filter((t) => !/:|,.*,|pronunciation, /i.test(t)).map(placeAccent).find(Boolean) || "otro";
}

const saysOf = (ipa: string) => (["us", "uk"] as const).flatMap((a) => { const t = tidyIpa(ipa, a); return t ? [respell(t)] : []; });
const letters = (s: string) => plain(s).replace(/[^\p{L}]+/gu, " ").trim();
/** Una grabación por acento. `mine`: cómo suena la palabra; `other`: cómo suena su homógrafa («lead», plomo), que no debe colarse. */
export function pickAudio(rows: Row[], word: string, mine: string[] = [], other: string[] = []): AudioClip[] {
  const w = letters(word), weak = /^(the|an?)$/.test(w);
  const all = rows.flatMap(({ sounds = [], pos_title }) => {
    const every = sounds.flatMap((s) => (s.ipa ? saysOf(s.ipa) : []));
    let last: string[] = [];
    return sounds.flatMap((s) => {
      if (s.ipa) last = saysOf(s.ipa);
      const file = decode(s.audio ?? "").replace(/_/g, " "), tags = [...(s.raw_tags ?? []), ...(s.tags ?? [])];
      // En la edición española las grabaciones van juntas, cada una detrás de su AFI; en la inglesa, por etimología
      const heard = pos_title === undefined ? every : last;
      if (!/\.\w+$/.test(file) || ODD_VOICE.test(tags.join(" ")) || FAINT.test(file + tags.join(" ")) !== weak) return [];
      if (heard.some((x) => other.includes(x)) && !heard.some((x) => mine.includes(x))) return [];
      const said = letters(file.replace(/\.\w+$/, "").replace(/^(LL-Q\d+[^-]*-.+?-(?=[^-]*$)|LL-Q\d+[^-]*-[^-]+-|en[- ](us|nyc|uk|gb|aus?|ca|nz|ie|sc|in|za)[- ](ck1 )?|en-)/i, ""));
      return ` ${said} `.includes(` ${w} `) ? [{ url: audioUrl(file), accent: accentOf(file, tags), extra: said.length - w.length }] : [];
    });
  });
  return (["us", "uk", "ca", "au", "otro"] as const).flatMap((accent) => {
    const best = all.filter((a) => a.accent === accent).sort((a, b) => a.extra - b.extra)[0];
    return best ? [{ url: best.url, accent }] : [];
  });
}
/** El AFI de la edición española, con las etiquetas que entiende `pickIpa`. */
export const spanishIpa = (rows: Row[]) => rows.flatMap((r) => r.sounds ?? []).flatMap((s) => {
  if (!s.ipa) return [];
  const tags = [...(s.tags ?? []), ...(s.raw_tags ?? [])].flatMap((t) => t.replace(/^[^:]*:\s*/, "").split(/, | y /)).flatMap((t) => {
    if (/^(á|tó)(tona|tono|nica|nico)$/i.test(t.trim())) return [/^á/i.test(t.trim()) ? "unstressed" : "stressed"];
    const a = placeAccent(t.trim());
    // «London», «Texas»: dónde se grabó el audio, no de dónde es el AFI
    return a === "us" || a === "uk" ? (/american|EE|estados|^US|received|reino|^UK|^RP|british/i.test(t) ? [a.toUpperCase()] : []) : [t];
  });
  return [{ text: s.ipa.replace(/ \([^)]*\)$/, ""), tags }];
});

// --------------------------------------------- Locuciones, compañía y frases

const PARTICLES = list("up out off down in on over away back around through along about into for to with after by across apart together ahead forward upon at of without aside behind under");
const PROPER = /\b(i|god|english|american|british|french|spanish|german|italian|chinese|japanese|russian|irish|dutch|greek|turkish|indian|mexican|african|european|roman|christmas|easter|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|april|june|july|september|october|november|december|new york|tv)\b/g;
/** «new york minute» → «New York minute»: Datamuse lo da todo en minúsculas. */
export const written = (s: string) => s.replace(PROPER, (w) => (w === "tv" ? "TV" : w.replace(/\b\p{L}/gu, (c) => c.toUpperCase())));
/** Locuciones que empiezan o acaban por la palabra. */
const getTalk = async (w: string) => {
  const [a, b] = await Promise.all([`${enc(w)}%20*`, `*%20${enc(w)}`].map((p) => getMuse(`words?sp=${p}&md=fp&max=100`)));
  return a && b && [...a, ...b];
};

const PAST: Record<string, string> = table({ made: "mak", took: "tak", taken: "tak", went: "go", gone: "go", ran: "run", got: "get", gave: "giv", given: "giv", came: "com", kept: "keep", had: "hav", has: "hav", stood: "stand", brought: "bring" });
/** «drag ones feet» y «drag one's feet», «made an issue» y «make an issue», «long runs» y «long run» son la misma. */
const sameTalk = (text: string) => text.toLowerCase().replace(/'/g, "").replace(/-/g, " ").split(" ").filter((w) => !/^(an?|the|to|ones?|your|its|own|my)$/.test(w)).map((w) => PAST[w] ?? w.replace(/(?<=..)(ing|e?s|ed|e)$/, "")).join(" ");
/** Las locuciones más útiles primero. Los tres últimos dígitos de `score` son en cuántos diccionarios aparece. */
export function rankExpressions(word: string, found: Muse[], more: { idioms?: string[]; verb?: boolean; pairs?: Pair[]; counts?: Counts } = {}): string[] {
  const w = word.toLowerCase(), idioms = more.idioms ?? [], known = new Set(idioms.map((x) => x.toLowerCase())), said = (more.pairs ?? []).map((p) => ` ${p.en.toLowerCase().replace(/[^a-z' -]/g, "")} `);
  const all = new Map<string, { text: string; score: number }>();
  if (w === "i") return [];
  const add = (text: string, score: number) => {
    const key = sameTalk(text), was = all.get(key);
    const better = !was || (text.includes("'") !== was.text.includes("'") ? text.includes("'") : score > was.score);
    all.set(key, { text: better ? text : was.text, score: Math.max(score, was?.score ?? -Infinity) });
  };
  for (const m of found) {
    const parts = m.word.split(" "), dicts = m.score % 1000, mine = known.has(m.word), long = parts.length > 2, phrasal = !!more.verb && !long && parts[0] === w && PARTICLES.has(parts[1]);
    if (!/^[a-z' -]+$/.test(m.word) || !` ${m.word} `.includes(` ${w} `) || parts.length > 6 || RUDE.test(m.word) || parts.some((p) => p.length === 1 && !/[ai]/.test(p)) || new Set(parts).size < Math.min(parts.length, 2)) continue;
    if (!mine) {
      // «the city», «would be» no son expresiones; «republic of turkey» es un país
      if ((!long && (MODALS.has(w) || /^(the|an?)$/.test(w))) || /\b(republic|capital|kingdom|gulf|battle|department|university|bureau) of\b/.test(m.word)) continue;
      if (dicts < (GRAMMAR.has(w) ? 14 : long ? 6 : 8)) continue;
      // «desert sand verbena»: si una de sus palabras casi no se oye, la expresión tampoco
      if (more.counts && dicts < 30 && parts.some((p) => p !== w && p.length > 3 && (more.counts!.get(p.replace(/'s?$/, "")) ?? 0) < 2)) continue;
    }
    const heard = Math.min(3, said.filter((s) => s.includes(` ${m.word} `)).length);
    // Tres palabras seguidas sin preposición ni artículo suelen ser un término técnico o un nombre: «left gastric artery»
    const term = long && !mine && (!parts.some((p) => GRAMMAR.has(p) || PARTICLES.has(p) || p === "one's") || /\b(memory|storage|chip|file|acid|virus|syndrome|constant|corporation|association|society|act|equation|theory)\b/.test(m.word));
    add(written(m.word), (long ? dicts * 0.75 : dicts / 2 + 6 * Math.log10((freqOf(m) || 0) + 0.01)) + (mine ? 8 : 0) + (phrasal ? 5 : 0) + heard * 4 - (term ? 9 : 0) - (m.tags?.includes("prop") ? 10 : 0));
  }
  for (const x of idioms) if (` ${x.toLowerCase()} `.includes(` ${w} `) && x.toLowerCase() !== w && !RUDE.test(x) && !all.has(sameTalk(x))) add(x, 9);
  return [...all.values()].sort((a, b) => b.score - a.score).slice(0, 20).map((x) => (/^\p{Lu}/u.test(word) ? x.text.replace(new RegExp(`\\b${escape(w)}\\b`), word) : x.text));
}

const VAGUE = list("own other same such certain various several different whole entire very only many much more most few little some any all every each no another first last next one two three new old good great big small large long his her its their our my your this that these those what which whose second third fourth fifth half single additional extra possible particular specific available appropriate typical mere real actual present original separate nearest based imposed looking near non pre semi mid ex said came made used given taken done got let put set regarding concerning following including");
/** Palabras que suelen ir pegadas, según la categoría: «final decision» y «decision process», «awkward silence», «make decisions». */
async function getCompany(word: string, pos: string): Promise<{ kind: string; words: Muse[] }[] | undefined> {
  const kinds = /^(okay|OK|gonna|wanna|gotta)$/.test(word) ? [] : pos === "noun" ? ["jjb", "bga"] : pos === "adjective" ? ["jja"] : pos === "verb" && !GRAMMAR.has(word) ? ["bga"] : [];
  const got = await Promise.all(kinds.map(async (kind) => ({ kind, words: await getMuse(`words?rel_${kind}=${enc(word.toLowerCase())}&md=fp&max=${kind === "bga" ? 40 : 20}`) })));
  return got.every((g) => g.words) ? (got as { kind: string; words: Muse[] }[]) : undefined;
}
function pickCompanions(word: string, pos: string, company: { kind: string; words: Muse[] }[], known: string[], counts?: Counts): string[] {
  const have = new Set(known.map(sameTalk));
  return company.flatMap(({ kind, words }) => words.filter((m) => /^[a-z]{3,}$/.test(m.word) && m.word !== word.toLowerCase() && !VAGUE.has(m.word) && !GRAMMAR.has(m.word) && !PARTICLES.has(m.word) && !RUDE.test(m.word) && !m.tags?.includes("prop") && (!counts || (counts.get(m.word) ?? 0) >= 4)
    && (kind !== "bga" || (pos === "noun" ? /^n$/ : /^(n|adj|adv)$/).test(m.tags?.[0] ?? ""))).flatMap((m) => {
    // «awkward moment» y «awkward moments»: con una basta
    const text = kind === "jjb" ? `${m.word} ${word}` : `${word} ${m.word}`, key = sameTalk(text);
    return have.has(key) ? [] : (have.add(key), [text]);
  }).slice(0, pos !== "noun" ? 11 : kind === "jjb" ? 9 : 4));
}

type Tatoeba = { data?: { text: string; translations: { text: string; is_direct: boolean }[] }[] };
/** Hasta cuándo no preguntarle a Tatoeba: si acaba de fallar, cada palabra nueva volvería a esperar todo el plazo. */
export const tatoeba = { quiet: 0 };
async function getSentences(word: string): Promise<Pair[] | undefined> {
  const saved = await savedSentences(word);
  if (saved.length >= (word.includes(" ") ? 4 : 8)) return saved;
  if (tatoeba.quiet > Date.now()) return saved.length ? saved : undefined;
  // Al azar y no por relevancia: así salen los distintos usos y no veinte veces el mismo
  const r = await getJson<Tatoeba>(`https://api.tatoeba.org/v1/sentences?lang=eng&q=${enc(/[ -]/.test(word) ? `"${word}"` : `=${word}`)}&word_count=4-11&is_unapproved=no&is_orphan=no&trans:lang=spa&trans:is_direct=yes&trans:is_native=yes&trans:is_unapproved=no&trans:is_orphan=no&sort=random&limit=40`);
  if (!Array.isArray(r?.data)) tatoeba.quiet = Date.now() + 90_000;
  const found = listOf<NonNullable<Tatoeba["data"]>[number]>(r?.data, (s) => Array.isArray(s.translations))?.flatMap((s) => { const t = s.translations.find((t) => t.is_direct); return t ? [{ en: s.text, es: t.text }] : []; });
  return found ?? (saved.length ? saved : undefined);
}
// «Vosotros» y «vos» confunden a quien estudia en Colombia; lo demás solo resta. «contás», «sentate» y «daos prisa» son de allá; «serás», «estás» y «quizás», no
export const FAR = /(?<!\p{L})(vos|sos|che|vosotr[oa]s|vuestr[oa]s?|os|\p{L}+(?:[áé]is|[íi]ais|abais|[aei]steis|[aeiu]rais|[aei]seis)|(?!(?:est|m|adem|quiz|jam|tom|comp|vir|g|nicol|pap|mam|sof)ás)\p{L}+(?<!r)ás|(?:pod|ten|quer|sab|hac|cre|deb|pon|conoc|entend|com|le|parec|perd)és|(?:ven|dec|viv|sal|sent|segu)ís|(?:volv|pon|hac|ten|com|corr|mov|aprend|met)é|(?:mir|and|esper|escuch|mastic|dej|tom|fij|call)á|(?:ven|dec|sal|segu)í|gilipollas|me chupa un huevo|(?!(?:c|l|bacal)aos)\p{L}+aos|\p{L}+[aei]d(?:me|nos|l[aeo]s?)|(?:ven|sal|dec|abr|segu|ped|o)[ií]d|(?:mir|esper|habl|call|dej|escuch|tom|pas|entr|ayud|llam|and|par)ad|(?:hac|pon|ten|tra|com|le|mov|volv|corr)ed|(?:sent|par|qued|call|fij|and|acord|levant|cont|dej|mir|esper|ayud|prest|perdon|escuch|llam|apur)a(?:te|me|nos|l[aeo])|(?:dec|segu|ven|ped)i(?:me|te|l[aeo])|(?:met|mov|pon|volv|hac)e(?:te|me)|\p{L}+éosl[aeo]s?)(?!\p{L})/iu;
const LOCAL = /(?<!\p{L})(órale|ándale|híjole|chido|chamba|boludo|pilchas?|nafta|chachi|tronco|chaval\p{L}*|güey|guay|mola|coches?|ordenador|móvil|tío|cog[eií]\p{L}*|gasoil|patatas?|zumo)(?!\p{L})/iu;
/** Las frases en que aparece esa palabra y no otra: «Polish» no vale para «polish», salvo si abre la frase. */
function withWord(pairs: Pair[], word: string): Pair[] {
  const text = escape(word).replace(/[ -]/g, "[ -]"), edge = (t: string) => `(?<![\\p{L}'])${t}(?![\\p{L}'])`;
  const any = new RegExp(edge(text), "iu"), exact = new RegExp(edge(text), "u"), first = new RegExp(`^\\P{L}*${edge(text)}|[.!?"] ${edge(text)}`, "iu");
  // «Turkey» y «turkey»: ni al principio de la frase se sabe cuál es
  if (TWO_CASES[word.toLowerCase()] && !MODALS.has(word)) return pairs.filter((p) => exact.test(p.en) && !(/^\p{Lu}/u.test(word) && first.test(p.en)));
  return pairs.filter((p) => exact.test(p.en) || (any.test(p.en) && (/^\p{Ll}/u.test(word) ? first.test(p.en) || word.includes("'") : /'/.test(word))));
}
/** Las frases más útiles: cortas, de sentidos distintos y con una traducción que se reconozca. */
export function pickExamples(pairs: Pair[], translations: string[], max = 12): Pair[] {
  const senses = translations.filter((t) => /^\p{L}/u.test(t) && !EVERYWHERE.test(plain(t))).map(seenAs);
  const left = pairs.filter((p) => !RUDE.test(p.en) && !RUDE_ES.test(p.es)).map((p) => {
    const n = p.en.split(" ").length, es = plain(p.es);
    const root = senses.findIndex((re) => re.test(es));
    return { ...p, root, base: (root >= 0 ? 2 : 0) - Math.max(0, n - 9) * 0.4 - Math.max(0, 5 - n) * 0.5 - (FAR.test(p.es) ? 6 : LOCAL.test(p.es) ? 1.5 : 0) - (/\b(Tom|Mary|Ken|Ziri|Yanni|Sami|Layla|Skura)\b/.test(p.en) ? 0.7 : 0) };
  });
  const out: Pair[] = [], used = new Map<number, number>();
  while (out.length < max && left.length) {
    // Cada vez que se repite un sentido vale menos
    const worth = (x: (typeof left)[0]) => x.base - (used.get(x.root) ?? 0) * 0.8;
    const best = left.reduce((a, b) => (worth(b) > worth(a) ? b : a));
    left.splice(left.indexOf(best), 1);
    const words = new Set(plain(best.en).match(/\p{L}+/gu));
    // «Ken needs to run fast.» y «Ken has to run fast.» sobran juntas
    if (worth(best) < -3 || out.some((p) => { const o = new Set(plain(p.en).match(/\p{L}+/gu)); return [...words].filter((x) => o.has(x)).length / Math.max(words.size, o.size) > 0.6; })) continue;
    used.set(best.root, (used.get(best.root) ?? 0) + 1);
    out.push({ en: best.en, es: best.es });
  }
  return out;
}

// ----------------------------------------------------- De qué palabra es forma

/** Coincidencias: «evening» no viene de «even», y quien busca «ground» casi nunca quiere el pasado de «grind». */
const OWN = list("shorts sis during evening morning according weed wicked rugged trigger drug willing beloved spick dogged crooked bonkers shenanigans caries laden abode overlay rid ground wound rose born bore bit lay dove stove rent shore remains headquarters odds thanks news bummer clothes goods customs riches manners overalls briefs hives glasses pants jeans scissors stairs data media series species lighter cooler cleaner stranger number flatter rather next near upper inner outer utter latter lesser more most less least further farther mine people");
/** Los «-ing» que se usan sobre todo como verbo. En los demás manda su propio significado: «building», «meeting». */
const VERBISH = list("being having doing going making getting coming looking taking saying giving trying thinking talking waiting running showing keeping knowing leaving seeing telling helping holding hearing finding losing eating drinking driving playing putting letting bringing sitting standing walking using turning calling asking wearing paying sending falling buying selling winning flying sleeping crying laughing singing dancing swimming killing dying lying hiding watching listening speaking staying moving breaking stealing choosing staring counting stopping beating picking remembering catching screaming praying jumping digging signing hitting sticking wasting chasing joking kidding guessing passing fighting working feeling happening starting wondering ringing hanging grunting shouting");
const ODD_FORM = /dialect|nonstandard|rare|archaic|obsolete|proscribed|southern us|now (colloquial|informal)/i;
/** «Learned»: «US, New Zealand and dialectal English». Lo normal en Estados Unidos no es raro. */
const odd = (labels: string[], text = "") => ODD_FORM.test(labels.join() + text) && !(labels.some((l) => /^(chiefly )?(us|canada)$/i.test(l)) && !/proscribed/i.test(labels.join()));

/** De las formas iguales de una misma palabra se dice una sola cosa: «pasado y participio». */
function firstForm(forms: Lemma[], heard: (w: string) => number): Lemma | undefined {
  // «does» figura antes como plural de «doe» que como «do»
  const f = forms.find((x) => forms.every((y) => heard(y.word) < 20 * (heard(x.word) + 1))) ?? forms[0], same = forms.filter((x) => x.word === f?.word).map((x) => x.relation);
  if (!f) return;
  if (same.includes("pasado y participio") || (same.includes("pasado simple") && same.includes("participio"))) return { word: f.word, relation: "pasado y participio" };
  return same.includes("plural") && same.includes("tercera persona del singular") ? { word: f.word, relation: BOTH } : f;
}
const BOTH = "plural y tercera persona";
// Las que no empiezan igual que su base; cualquier otra es un error de la fuente («tired», de «cansar»)
const SUPPLETIVE = /^(be|go|eat|good|well|bad|ill|badly|i|far|little|many|much)$/i;
export function lemmaOf(word: string, own: Spanish[], forms: Lemma[], entries: Entry[], heard: (w: string) => number = () => 0): Lemma | undefined {
  if (MODALS.has(word) || OWN.has(word.split(" ")[0])) return; // «lay off» tampoco es el pasado de «lie off»
  // «I have saw» lo dice alguna gente, y por eso figura como participio: no hay que enseñarlo
  const wrong = (s: Sense) => /participle/.test(s.def) && odd(s.labels, s.def.replace(/ of .*/, ""));
  // «Sank»: la española lo da también por participio; la inglesa, solo por pasado
  const never = (base: string) => { const all = entries.flatMap((e) => e.senses).filter((s) => /past|participle/.test(s.def) && formOf(s.def)?.word === base); return all.length > 0 && all.every((s) => wrong(s) || !/participle/.test(s.def)); };
  const ok = (f: Lemma) => !/ be$/.test(f.word) && f.word.toLowerCase().replace(/\.$/, "") !== word.toLowerCase() && !(f.relation === "participio" && never(f.word)) && (f.relation === "escritura incorrecta" || f.word[0].toLowerCase() === word[0].toLowerCase() || SUPPLETIVE.test(f.word) || !/pasado|participio|plural|-ing|persona/.test(f.relation));
  // «untill»: si todo es antiguo, vale lo antiguo
  const dead = entries.every((e) => e.senses.every((s) => s.old)), real = own.length || forms.length || heard(word) > 5;
  const english = entries.map((e) => {
    const now = e.senses.filter((s) => (!s.old || dead) && !wrong(s));
    return { n: now.length, forms: now.map((s) => {
      const short = own.length ? undefined : shortFor(s.def);
      const f = real && odd(s.labels, s.def) ? undefined : (formOf(s.def) ?? (short && !/ /.test(short.word) && heard(short.word) > 5 ? short : undefined));
      return f && ok(f) ? f : undefined;
    }) };
  });
  const whole = english.flatMap((e) => (e.n && e.forms.every(Boolean) ? (e.forms as Lemma[]) : []));
  // «Woken» es de «wake»: la española dice que de «woke», que se oye menos
  const given = forms.filter((f) => ok(f) && !whole.some((x) => /^(pasado|participio)/.test(f.relation) && x.relation === f.relation && x.word !== f.word && heard(x.word) > heard(f.word))), all = [...given, ...whole];
  if (own.length) {
    // «arms»: la española solo dice que es de «to arm»; la inglesa añade que es el plural
    const all = [...given, ...whole.filter((x) => /pasado|participio|-ing|ativo$/.test(x.relation) || given.some((g) => g.word === x.word))].filter((x) => x.relation !== "variante" && (x.relation !== "forma en -ing" || VERBISH.has(word)));
    return firstForm(all, heard);
  }
  const some = english.flatMap((e) => e.forms).filter((f) => f !== undefined), total = english.reduce((n, e) => n + e.n, 0);
  // «TV»: la primera acepción es «abreviatura de television»; las demás son siglas raras
  const short = english[0]?.forms[0];
  if (short && !given.length && /^(abreviatura|contracción)$/.test(short.relation)) return short;
  // «drank» también es, en jerga, un jarabe para la tos: el pasado de un verbo corriente va antes
  const past = english.some((e) => e.forms[0]?.relation.startsWith("pasado") && heard(e.forms[0].word) > 3);
  const main = !!english[0]?.n && english[0].forms.every(Boolean);
  // «throw up» no es «throwup» mal escrito, ni «hurdle», «hurtle», aunque lo digan de uno de sus usos
  const mine = [...all, ...some].filter((f) => (past ? /pasado|participio/.test(f.relation) : main || !/^(variante|escritura)/.test(f.relation) || (!word.includes(" ") && (f.relation === "variante" || heard(f.word) > heard(word)))));
  return all.find((f) => f.relation === "forma en -ing" && VERBISH.has(word)) ?? (past || given.length || mine.some((f) => f.relation === "escritura incorrecta") || main || some.length * 2 >= total ? firstForm(mine, heard) : undefined);
}

// -------------------------------------------------- Lo que ninguna fuente trae

/**
 * Palabras gramaticales, que las fuentes explican en vez de traducir; muy oídas en videos y mal resueltas allí;
 * y las que en Colombia se dicen de otro modo que en las fuentes, que miran a España.
 */
export const BY_HAND: Record<string, string[]> = table({
  the: ["el", "la", "los", "las"], a: ["un", "una"], an: ["un", "una"], this: ["este", "esta", "esto"], that: ["que", "ese", "esa", "eso", "aquel"], these: ["estos", "estas"], those: ["esos", "esas", "aquellos"],
  I: ["yo"], you: ["tú", "usted", "ustedes", "te"], he: ["él"], she: ["ella"], it: ["eso", "ello", "lo", "la"], we: ["nosotros", "nosotras"], they: ["ellos", "ellas"], me: ["me", "mí", "a mí"], him: ["lo", "le", "él"], her: ["ella", "su", "la", "le"], us: ["nos", "nosotros"], them: ["ellos", "los", "las", "les"],
  your: ["tu", "su", "tus", "sus"], its: ["su", "sus"], myself: ["yo mismo", "me", "mí mismo"], yourself: ["tú mismo", "te", "ti mismo"], one: ["uno", "una", "un"],
  to: ["a", "para", "hacia", "hasta"], of: ["de"], in: ["en", "dentro de", "de"], on: ["en", "sobre", "encima de", "encendido"], at: ["en", "a"], for: ["para", "por", "durante"], into: ["en", "dentro de", "a"], about: ["sobre", "acerca de", "alrededor de", "más o menos"], before: ["antes", "antes de", "ante"],
  any: ["algún", "cualquier", "ningún"], anyone: ["alguien", "cualquiera", "nadie"], anybody: ["alguien", "cualquiera", "nadie"], anything: ["algo", "cualquier cosa", "nada"], many: ["muchos", "muchas"], few: ["pocos", "unos cuantos"], anymore: ["ya no", "más"], women: ["mujeres"], ones: ["unos", "unas"], longer: ["más largo", "más tiempo"], both: ["ambos", "los dos"],
  if: ["si"], or: ["o"], as: ["como", "mientras", "tan"], so: ["así que", "tan", "entonces", "así"], what: ["qué", "lo que", "cuál"], how: ["cómo", "qué tan", "cuánto"], even: ["incluso", "aun", "ni siquiera", "par"], once: ["una vez", "en cuanto"], lot: ["mucho", "montón", "lote"],
  be: ["ser", "estar"], am: ["soy", "estoy"], is: ["es", "está"], are: ["eres", "estás", "son", "están"], was: ["era", "estaba", "fue", "estuvo"], were: ["eran", "estaban", "fueron", "eras"], been: ["sido", "estado"], being: ["siendo", "ser", "estar"], do: ["hacer"], have: ["tener", "haber"], has: ["tiene", "ha"], had: ["tenía", "tuvo", "había"],
  must: ["deber", "tener que", "deber de"], shall: ["-rá («irá», «hará»)", "deber"], will: ["-rá («irá», «hará»)", "voluntad", "testamento"], would: ["-ría («iría», «haría»)", "solía"], can: ["poder", "saber", "lata"], could: ["podía", "pudo", "podría"], may: ["puede que", "poder"], might: ["puede que", "quizá", "fuerza"], should: ["debería"], ought: ["debería"],
  "let's": ["vamos a", "vamos"], "y'all": ["ustedes"], "ain't": ["no es", "no está", "no hay"], gonna: ["voy a", "vas a", "va a", "vamos a", "van a"], gotta: ["tengo que", "tienes que"], wanna: ["quiero", "quieres", "querer"], kinda: ["algo", "un poco", "más o menos"], sorta: ["algo", "un poco", "más o menos"], while: ["mientras", "rato"], lemme: ["déjame"], dunno: ["no sé"], "c'mon": ["vamos"], "'cause": ["porque"], cuz: ["porque"],
  wow: ["guau", "vaya", "increíble"], whoa: ["vaya", "espera", "guau"], ha: ["ja"], ooh: ["uy", "oh"], hmm: ["mmm"], hey: ["oye", "hola", "eh"], oh: ["oh", "ah"], ah: ["ah"], uh: ["eh", "este"], um: ["eh", "este"], huh: ["eh", "qué"], okay: ["está bien", "de acuerdo", "bien"], OK: ["está bien", "de acuerdo", "bien"], sorry: ["lo siento", "perdón", "disculpa", "arrepentido"], awesome: ["genial", "increíble", "impresionante"], LOL: ["jaja", "me muero de risa"],
  AI: ["inteligencia artificial", "IA"], etc: ["etcétera"], "'em": ["los", "las", "les", "ellos"], alot: ["mucho", "un montón"], dude: ["amigo", "tipo", "hombre", "parce"], guy: ["tipo", "hombre", "chico", "muchacho"], guys: ["chicos", "muchachos", "ustedes", "gente"], Mr: ["señor"], Mrs: ["señora"], Ms: ["señora", "señorita"], Dr: ["doctor", "doctora"], "ma'am": ["señora"], news: ["noticias", "noticia"], USA: ["Estados Unidos"], US: ["Estados Unidos"],
  ice: ["hielo", "helar"], born: ["nacido", "nato"], evidence: ["pruebas", "evidencia"], wonderful: ["maravilloso", "estupendo"], grand: ["grandioso", "magnífico"], ridiculous: ["ridículo"], folks: ["gente", "amigos", "familia"], upon: ["sobre", "encima de", "al"], cop: ["policía", "agente"], boring: ["aburrido", "perforación"], cool: ["genial", "chévere", "fresco", "frío"],
  fuck: ["joder", "mierda", "tener sexo"], fucking: ["maldito", "puto", "jodidamente"], motherfucker: ["hijo de puta", "malparido"], bastard: ["desgraciado", "bastardo"], jerk: ["imbécil", "idiota", "tirón", "jalar"], suck: ["chupar", "ser malísimo", "apestar"], pissed: ["enojado", "furioso", "borracho"], butt: ["trasero", "nalgas", "culo"], dick: ["pene", "imbécil"], asshole: ["imbécil", "pendejo", "ano"], bullshit: ["tonterías", "mentiras", "pura mierda"], crap: ["porquería", "mierda", "basura"], goddamn: ["maldito"],
  car: ["carro", "auto", "automóvil", "coche"], bus: ["bus", "autobús"], cell: ["célula", "celda", "celular"], match: ["partido", "fósforo", "combinar", "pareja"], computer: ["computador", "computadora", "ordenador"], glasses: ["gafas", "anteojos", "lentes", "vasos"], apartment: ["apartamento", "departamento", "piso"], juice: ["jugo", "zumo"], potato: ["papa", "patata"], pretty: ["bonito", "lindo", "bastante", "muy"], polish: ["pulir", "lustrar", "esmalte", "betún"], china: ["porcelana", "loza"], deadline: ["fecha límite", "plazo"], weather: ["clima", "tiempo"], tough: ["duro", "difícil", "fuerte", "resistente"],
  all: ["todo", "todos", "completamente"], right: ["correcto", "derecha", "cierto", "derecho"], up: ["arriba", "hacia arriba"], down: ["abajo", "hacia abajo", "bajar"], out: ["fuera", "afuera"], off: ["apagado", "fuera", "lejos", "libre"], over: ["sobre", "encima de", "más de", "terminado"], along: ["a lo largo de", "junto con"],
  well: ["bien", "bueno", "pozo"], why: ["por qué"], when: ["cuando", "cuándo"], where: ["donde", "dónde", "adónde"], yes: ["sí"], some: ["algo de", "algunos", "unos", "alguno"], very: ["muy", "mismo"], little: ["pequeño", "poco"], call: ["llamar", "llamada"], than: ["que", "de lo que"], night: ["noche"], long: ["largo", "mucho tiempo"],
  place: ["lugar", "sitio", "poner", "colocar"], kind: ["tipo", "clase", "amable"], sort: ["tipo", "clase", "ordenar"], left: ["izquierda", "que queda", "dejó", "se fue"], else: ["más", "otro", "si no"], without: ["sin"], miss: ["extrañar", "echar de menos", "perder", "señorita"], guess: ["suponer", "adivinar", "conjetura"], everyone: ["todos", "todo el mundo"],
  gone: ["ido", "se fue", "desaparecido"], until: ["hasta", "hasta que"], lost: ["perdido", "perdió"], each: ["cada", "cada uno"], kid: ["niño", "niña", "chico", "hijo"], kids: ["niños", "hijos"], stuff: ["cosas", "rellenar"], damn: ["maldito", "maldición", "condenar"], whatever: ["lo que sea", "cualquier cosa", "da igual"], check: ["revisar", "comprobar", "cheque", "cuenta"],
  afraid: ["con miedo", "asustado"], scared: ["asustado", "con miedo"], quite: ["bastante", "totalmente"], least: ["menos", "mínimo"], married: ["casado", "se casó"], though: ["aunque", "sin embargo", "eso sí"], although: ["aunque", "si bien"], supposed: ["supuesto", "se supone que"], able: ["capaz"], shot: ["disparo", "tiro", "trago", "toma"], shoot: ["disparar", "filmar", "tirar"],
  become: ["volverse", "convertirse en", "hacerse"], living: ["vivo", "sustento", "vida"], ass: ["trasero", "culo", "burro", "idiota"], cannot: ["no puedo", "no poder"], meet: ["conocer", "encontrarse con", "reunirse"], used: ["usado", "solía", "acostumbrado"], husband: ["esposo", "marido"], sister: ["hermana"], office: ["oficina"], team: ["equipo"], fact: ["hecho", "dato"], alright: ["está bien", "bien", "de acuerdo"], trouble: ["problema", "lío", "dificultad"],
  tire: ["llanta", "cansar", "cansarse"], cheesy: ["cursi", "con queso"], bill: ["cuenta", "factura", "billete", "proyecto de ley"], fair: ["justo", "feria", "razonable"], assume: ["suponer", "dar por hecho", "asumir"], bummer: ["lástima", "fastidio", "decepción"], gross: ["asqueroso", "bruto"], familiar: ["conocido", "familiarizado", "familiar"],
  bro: ["hermano", "parce", "amigo"], chill: ["relajarse", "tranquilo", "frío"], cheers: ["salud", "gracias", "aclamación"], freak: ["bicho raro", "fanático", "enloquecer"],
  pitch: ["lanzar", "tono", "propuesta", "cancha"], slay: ["matar", "lucirse", "arrasar"], flex: ["presumir", "alardear", "flexionar"], retire: ["jubilarse", "retirarse"], sus: ["sospechoso", "raro"], continue: ["continuar", "seguir"], dime: ["moneda de diez centavos"], tears: ["lágrimas", "rasgar", "romper"], contents: ["contenido", "índice"],
  figure: ["figura", "cifra", "suponer"], just: ["solo", "justo", "acabar de", "simplemente"], anyway: ["de todas formas", "en fin", "bueno"], eventually: ["al final", "con el tiempo", "finalmente"], hardly: ["apenas", "casi no"], barely: ["apenas"], rather: ["más bien", "bastante", "en vez de"], instead: ["en cambio", "en su lugar", "en vez de"], toward: ["hacia"], towards: ["hacia"], beyond: ["más allá de", "más allá"], against: ["contra", "en contra de"], since: ["desde", "desde que", "ya que"], unless: ["a menos que", "a no ser que"], whether: ["si"],
  "kind of": ["más o menos", "un poco", "algo así como"], "sort of": ["más o menos", "un poco", "algo así como"], "of course": ["claro", "por supuesto"], "figure out": ["descubrir", "entender", "resolver"], "find out": ["descubrir", "enterarse de"], "a lot": ["mucho", "un montón"], "a lot of": ["mucho", "muchos"], "at all": ["para nada", "en absoluto"], "right now": ["ahora mismo"], "as well": ["también"], "by the way": ["por cierto", "a propósito"], "no way": ["ni hablar", "no puede ser", "de ninguna manera"],
  "come on": ["vamos", "anda", "por favor"], "go ahead": ["adelante", "seguir adelante"], "hang out": ["pasar el rato", "salir"], "pick up": ["recoger", "contestar", "aprender"], "used to": ["solía", "acostumbrado a"], "supposed to": ["se supone que"], "even though": ["aunque", "a pesar de que"], "at least": ["al menos", "por lo menos"], "instead of": ["en vez de", "en lugar de"], "as long as": ["siempre que", "mientras"], "in case": ["por si", "en caso de que"], "each other": ["el uno al otro", "entre sí"],
  "you know": ["¿sabes?", "tú sabes"], "I mean": ["o sea", "quiero decir"], "show up": ["aparecer", "presentarse"], "end up": ["terminar", "acabar"], "turn out": ["resultar"], "work out": ["hacer ejercicio", "salir bien", "resolver"], "make sure": ["asegurarse de"], "let go": ["soltar", "dejar ir"], "run out of": ["quedarse sin"], "get rid of": ["deshacerse de"], "get along": ["llevarse bien"], "catch up": ["ponerse al día", "alcanzar"], "make up": ["inventar", "reconciliarse", "maquillar"],
  "look forward to": ["tener ganas de", "esperar con ilusión", "no ver la hora de"], "break a leg": ["mucha suerte", "que te vaya bien"], "take care": ["cuídate", "cuidar", "encargarse de"], "get away with": ["salirse con la suya", "salir impune"], "freak out": ["perder el control", "enloquecer", "asustarse"], "show off": ["presumir", "lucirse"],
  "hit the road": ["ponerse en camino", "irse"], "no big deal": ["no es para tanto", "no pasa nada"], "piece of cake": ["pan comido", "muy fácil"], fridge: ["nevera", "refrigerador"], popcorn: ["crispetas", "palomitas de maíz"], shorts: ["pantalones cortos", "pantaloneta"], guts: ["agallas", "tripas"], sis: ["hermana"], gotcha: ["te tengo", "ya entendí", "caíste"],
  by: ["por", "junto a", "al lado de", "antes de"], now: ["ahora", "ya"], please: ["por favor", "complacer", "agradar"], together: ["juntos", "junto", "a la vez"], hold: ["sostener", "agarrar", "aguantar", "esperar"], friend: ["amigo", "amiga"], great: ["genial", "grandioso", "excelente", "gran"], phone: ["teléfono", "celular", "llamar"], men: ["hombres"], hell: ["infierno", "diablos"], hello: ["hola", "aló"], yep: ["sí", "sip"],
  doctor: ["doctor", "médico"], parents: ["padres", "papás"], murder: ["asesinato", "asesinar"], either: ["cualquiera de los dos", "tampoco", "o"], stand: ["pararse", "estar de pie", "soportar", "aguantar"], company: ["empresa", "compañía"], letter: ["carta", "letra"], wear: ["usar", "llevar puesto", "ponerse", "desgastar"], forever: ["para siempre", "eternamente"], anywhere: ["en cualquier parte", "en algún lugar", "en ninguna parte"],
  turn: ["girar", "voltear", "turno", "volverse"], race: ["carrera", "raza", "competir"], box: ["caja", "boxear"], trip: ["viaje", "paseo", "tropezar"], swear: ["jurar", "decir groserías"], mate: ["amigo", "compañero", "pareja"], mess: ["desorden", "lío", "desastre"], knock: ["tocar la puerta", "golpear", "golpe"], rights: ["derechos"], kidding: ["bromeando", "en broma"], brown: ["café", "marrón", "castaño"], max: ["máximo"],
  ID: ["identificación", "documento de identidad"],
  drive: ["manejar", "conducir", "llevar"], driver: ["conductor", "chofer"], catch: ["atrapar", "agarrar", "coger", "alcanzar"], park: ["parque", "estacionar", "parquear"], parking: ["parqueadero", "estacionamiento"], trunk: ["baúl", "tronco", "trompa"], sidewalk: ["andén", "acera"], ticket: ["boleta", "tiquete", "multa"], block: ["cuadra", "bloque", "bloquear"], outlet: ["tomacorriente", "salida"], bathroom: ["baño"],
  toilet: ["inodoro", "baño", "sanitario"], sink: ["hundirse", "lavaplatos", "lavamanos"], faucet: ["llave", "grifo"], blanket: ["cobija", "manta"], closet: ["clóset", "armario"], refrigerator: ["nevera", "refrigerador"], mop: ["trapero", "trapeador", "trapear"], laundry: ["ropa sucia", "ropa por lavar", "lavandería"], stapler: ["cosedora", "grapadora"],
  peach: ["durazno", "melocotón"], banana: ["banano", "plátano"], cake: ["torta", "pastel", "ponqué"], pie: ["pastel", "tarta"], soda: ["gaseosa", "refresco"], lollipop: ["colombina", "chupeta", "paleta"], straw: ["pitillo", "pajita", "paja"], shrimp: ["camarón"], bacon: ["tocineta", "tocino"], sausage: ["salchicha", "chorizo"], snack: ["refrigerio", "pasabocas", "merienda"], lunch: ["almuerzo", "almorzar"], chips: ["papas fritas"],
  fries: ["papas fritas"], mushroom: ["champiñón", "hongo"], waiter: ["mesero"], sweater: ["suéter", "saco", "buzo"], sweatshirt: ["buzo", "sudadera"], hoodie: ["buzo con capucha", "saco con capucha"], jeans: ["jeans", "bluyines"], sock: ["media", "calcetín"], sneakers: ["tenis", "zapatillas"], slippers: ["pantuflas", "chanclas"], swimsuit: ["vestido de baño", "traje de baño"], panties: ["calzones", "pantis"], dress: ["vestido", "vestirse", "vestir"],
  backpack: ["mochila", "morral"], purse: ["bolso", "cartera"],
  mad: ["enojado", "loco", "furioso"], upset: ["disgustado", "molesto", "alterado"], annoyed: ["molesto", "fastidiado", "irritado"], cute: ["lindo", "tierno", "bonito"], buddy: ["amigo", "compañero", "parce"], lazy: ["perezoso", "flojo"], broke: ["rompió", "dañó", "sin plata"], pregnant: ["embarazada"], interested: ["interesado"], bored: ["aburrido"], amazed: ["asombrado", "sorprendido"], shocked: ["impactado", "horrorizado"], terrified: ["aterrorizado"], thrilled: ["feliz", "emocionado"], stressed: ["estresado"], offended: ["ofendido"], involved: ["involucrado", "metido"], engaged: ["comprometido", "ocupado"], divorced: ["divorciado"], scary: ["que da miedo", "aterrador"], excited: ["emocionado", "entusiasmado"], surprised: ["sorprendido"], relax: ["relajarse", "descansar", "relajar"],
  lame: ["aburrido", "sin gracia", "cojo"], nuts: ["loco", "nueces"], creepy: ["espeluznante", "que da miedo", "raro"], heartbroken: ["con el corazón roto", "destrozado"], homesick: ["con nostalgia de su casa", "nostálgico"], hangover: ["resaca", "guayabo"], hungover: ["con resaca", "enguayabado"], tipsy: ["prendido", "medio borracho"], blonde: ["rubia", "mona"], babysitter: ["niñera"], teacher: ["profesor", "maestro"],
  dorm: ["residencia estudiantil"], freshman: ["estudiante de primer año", "novato"], grade: ["nota", "grado", "calificar"], major: ["mayor", "importante", "carrera"], paycheck: ["sueldo", "cheque de pago"], cubicle: ["cubículo"], sidekick: ["compañero", "ayudante", "mano derecha"], trailer: ["avance", "tráiler", "remolque"],
  lit: ["buenísimo", "encendido"], salty: ["salado", "resentido"], dope: ["genial", "droga"], cringe: ["pena ajena", "vergüenza ajena", "encogerse"], ghosting: ["desaparecer sin decir nada"], hype: ["emoción", "expectativa"], hella: ["muy", "un montón de"], lowkey: ["un poco", "en secreto"], "no cap": ["de verdad", "sin mentir"], fam: ["familia", "parce"], bae: ["amor", "mi amor"], YOLO: ["solo se vive una vez"], crush: ["amor platónico", "aplastar"],
  bestie: ["mejor amiga", "mejor amigo"], shoutout: ["saludo", "mención"], bruh: ["hermano", "parce"], ily: ["te quiero", "te amo"], nvm: ["olvídalo", "no importa"], smh: ["qué decepción"], ty: ["gracias"], thx: ["gracias"], pls: ["por favor"], np: ["de nada", "no hay problema"], hbu: ["¿y tú?"], wyd: ["¿qué haces?"], ikr: ["¿cierto que sí?", "exacto"], tmi: ["demasiada información"], bff: ["mejor amiga", "mejor amigo"],
  bf: ["novio"], gf: ["novia"], rn: ["ahora mismo"], bc: ["porque"], jk: ["es broma"], ttyl: ["hablamos luego"], faq: ["preguntas frecuentes"], diy: ["hazlo tú mismo"],
  "going to": ["ir a", "voy a", "va a"], "want to": ["querer", "quiero"], "need to": ["necesitar", "tener que"], "have to": ["tener que", "deber"], "has to": ["tiene que"], "had to": ["tuvo que", "tenía que"], "got to": ["tener que", "tengo que"], "have got to": ["tener que"], "ought to": ["debería"], "had better": ["más vale que", "es mejor que"], "would rather": ["preferiría"], "there is": ["hay"], "there are": ["hay"],
  "let me": ["déjame"], "a bit": ["un poco"], "a little bit": ["un poquito"], "a couple of": ["un par de"], "a bunch of": ["un montón de"], "a ton of": ["un montón de"], "lots of": ["mucho", "un montón de"], "plenty of": ["mucho", "bastante"], "each one": ["cada uno"], "every day": ["todos los días", "cada día"], "every single day": ["todos los días, sin falta"], "most of the time": ["casi siempre", "la mayor parte del tiempo"],
  "half an hour": ["media hora"], "for a while": ["por un rato", "por un tiempo"], "for the first time": ["por primera vez"], "in the middle of": ["en medio de", "a mitad de"], "in front of": ["frente a", "delante de"], "out of": ["de", "sin", "fuera de"], "because of": ["a causa de", "por culpa de", "por"], "so that": ["para que"], "as if": ["como si"], "and then": ["y luego", "y entonces"], "how old": ["¿cuántos años?"],
  "how often": ["¿cada cuánto?", "¿con qué frecuencia?"], "how about": ["¿qué tal?", "¿y qué tal si…?"], "what about": ["¿y qué hay de…?", "¿qué tal…?"], "what if": ["¿y si…?"], "what kind of": ["¿qué tipo de…?", "¿qué clase de…?"],
  "as far as I know": ["que yo sepa", "hasta donde sé"], "to be honest": ["para ser sincero", "la verdad"], "to tell you the truth": ["a decir verdad", "la verdad"], "by accident": ["sin querer", "por accidente"], "in trouble": ["en problemas", "en un lío"], "in love": ["enamorado"], "for sure": ["seguro", "sin duda"], "no wonder": ["con razón"], "not really": ["en realidad no", "no mucho"], "not anymore": ["ya no"],
  "not at all": ["para nada", "en absoluto", "no hay de qué"], "not a chance": ["ni loco", "de ninguna manera"], "all right": ["está bien", "de acuerdo", "bien"], "you too": ["tú también", "igualmente"], "you bet": ["claro que sí"], "you got it": ["claro que sí", "entendido", "lo lograste"], "I got you": ["te tengo", "te entiendo"], "I feel you": ["te entiendo"], "I guess": ["supongo"], "I bet": ["apuesto a que", "seguro que"],
  "I feel like": ["tengo ganas de", "siento que"], "I'd like to": ["me gustaría", "quisiera"], "I'd love to": ["me encantaría"], "I'm in": ["cuenta conmigo", "me apunto"], "I'm out": ["no cuentes conmigo", "me voy"], "I'm on it": ["yo me encargo"], "I'm done": ["ya terminé", "no más"], "I'm down": ["me apunto", "estoy de acuerdo"], "I'm broke": ["estoy sin plata", "estoy quebrado"], "can't wait": ["no ver la hora de", "morirse de ganas"],
  "let me think": ["déjame pensar"], "tell me": ["dime", "cuéntame"],
  "let's go": ["vamos", "vámonos", "dale"], "hurry up": ["apúrate", "apurarse", "date prisa"], "go away": ["vete", "irse", "lárgate"], "go back": ["volver", "regresar"], "go for it": ["hazlo", "dale", "ve por ello"], "get it": ["entender", "conseguirlo", "ya entiendo"], "got it": ["entendido", "ya entendí", "lo tengo"], "get on": ["subirse", "llevarse bien"], "get off": ["bajarse", "quitarse", "salir del trabajo"], "get ready": ["alistarse", "prepararse"],
  "get over it": ["supéralo"], "get along with": ["llevarse bien con"], "break up with": ["terminar con"], "hang out with": ["salir con", "pasar el rato con"], "catch up with": ["alcanzar a", "ponerse al día con"], "keep up with": ["seguirle el paso a"], "make up for": ["compensar"], "fed up with": ["harto de"], "hook up": ["tener algo con alguien", "conectar"], "make it": ["lograrlo", "llegar a tiempo"], "make money": ["ganar plata", "ganar dinero"],
  "take it": ["tómalo", "toma", "aguantar"], "take part": ["participar"], "take place": ["tener lugar", "ocurrir"], "take a shower": ["bañarse", "ducharse"], "take a picture": ["tomar una foto"], "keep in mind": ["tener en cuenta", "recordar"], "pissed off": ["furioso", "emputado"], "cell phone": ["celular"], jam: ["mermelada", "trancón", "atascar"], john: ["baño"], pleased: ["contento", "satisfecho"], "gas station": ["bomba de gasolina", "gasolinera"], "parking lot": ["parqueadero", "estacionamiento"], "traffic jam": ["trancón", "embotellamiento"],
  "stop it": ["basta", "ya basta", "deja eso"], "stop that": ["deja eso", "ya basta"], "watch out": ["cuidado", "ten cuidado"], "look out": ["cuidado"], "watch your mouth": ["cuida tus palabras"], "wait up": ["espera", "espérame"], "listen up": ["escuchen", "pon atención"], "stay with me": ["quédate conmigo"], "stay tuned": ["no te lo pierdas", "atento a lo que viene"], "don't forget": ["no olvides"], "do me a favor": ["hazme un favor"],
  "give me a hand": ["échame una mano", "ayúdame"], "give it a try": ["inténtalo", "pruébalo"], "get the hell out": ["lárgate"], "here you go": ["aquí tienes", "toma"], "there you go": ["ahí tienes", "eso es"], "here comes": ["aquí viene"], "that's it": ["eso es todo", "ya está", "eso es"], "that's why": ["por eso"], "that's awesome": ["qué genial", "qué chévere"], "it sucks": ["es horrible", "qué mal"], "it sounds like": ["parece que", "suena como"],
  "it's nothing": ["no es nada", "de nada"], "it's a pleasure": ["es un placer", "mucho gusto"],
  "what's up": ["¿qué más?", "¿qué tal?", "¿qué pasa?"], "what's wrong": ["¿qué pasa?", "¿qué tienes?"], "what's happening": ["¿qué está pasando?", "¿qué pasa?"], "what's going on": ["¿qué está pasando?", "¿qué pasa?"], "what are you gonna do": ["¿qué vas a hacer?"], "how could you": ["¿cómo pudiste?"], "how many times": ["¿cuántas veces?"], "how nice": ["qué bien", "qué lindo"], "how's life": ["¿cómo va todo?"], "have you ever": ["¿alguna vez has…?"],
  "do you want": ["¿quieres?"], "do you mind": ["¿te molesta?", "¿te importa?"], "are you with me": ["¿me sigues?", "¿estás conmigo?"], "when are you coming": ["¿cuándo vienes?"], "who knows": ["quién sabe"], "nice to meet you": ["mucho gusto", "encantado de conocerte"], "nice to see you": ["qué gusto verte"], "good to see you": ["qué gusto verte"], "how do you do": ["mucho gusto", "¿cómo está usted?"], "good evening": ["buenas noches", "buenas tardes"],
  "good idea": ["buena idea"], "good point": ["buen punto", "tienes razón"], "good to know": ["es bueno saberlo"], "nice job": ["buen trabajo"], "nice try": ["buen intento"], "have a good one": ["que te vaya bien"], "catch you later": ["nos vemos"],
  "blow up": ["explotar", "inflar"], "break down": ["dañarse", "vararse", "derrumbarse"], "break up": ["terminar", "separarse", "romper"], "bring back": ["traer de vuelta", "devolver"], "burn out": ["agotarse", "quemarse"], "call back": ["devolver la llamada"], "catch on": ["ponerse de moda", "entender"], "check in": ["registrarse"], "check out": ["echar un vistazo", "mirar", "dejar el hotel"], "cheer up": ["anímate", "ánimo", "alegrarse"],
  "come across": ["encontrarse con", "dar la impresión de"], "come along": ["venir", "acompañar"], "come around": ["pasar a visitar", "entrar en razón"], "come down": ["bajar"], "come through": ["lograrlo", "cumplir"], "come up": ["surgir", "acercarse"], "come up with": ["ocurrirse", "inventar", "idear"], "do over": ["volver a hacer"], "drop by": ["pasar a visitar"], "drop off": ["dejar", "entregar", "disminuir"], "drop out": ["dejar los estudios", "abandonar"],
  "fall for": ["enamorarse de", "caer en"], "fill in": ["llenar", "reemplazar", "poner al tanto"], "fill out": ["llenar", "diligenciar"], "get away": ["escaparse", "alejarse"], "get by": ["arreglárselas", "defenderse"], "get down": ["agacharse", "bajarse", "deprimir"], "get out": ["salir", "sal", "fuera"], "get together": ["reunirse", "juntarse"], "give away": ["regalar", "delatar"], "go on": ["seguir", "continuar", "pasar"],
  "go over": ["revisar", "repasar"], "head out": ["salir", "irse"], "help out": ["ayudar", "dar una mano"], "hold on": ["espera", "aguantar", "agarrarse"], "keep up": ["mantener", "seguir el ritmo"], "lead to": ["llevar a", "causar"], "leave out": ["omitir", "dejar por fuera"], "let down": ["decepcionar", "defraudar"], "let out": ["dejar salir", "soltar"], "live with": ["vivir con", "aguantar"], "look into": ["investigar"],
  "make out": ["besarse", "distinguir", "entender"], "mess up": ["embarrarla", "arruinar", "desordenar"], "mix up": ["confundir", "mezclar"], "move in": ["mudarse", "irse a vivir"], "move out": ["mudarse", "irse de la casa"], "pass out": ["desmayarse", "repartir"], "pay back": ["devolver", "pagar"], "pick out": ["elegir", "escoger"], "pull off": ["lograr", "sacar adelante"], "pull over": ["parar a un lado", "orillarse"],
  "put down": ["bajar", "soltar", "menospreciar"], "put off": ["aplazar", "posponer", "dejar para después"], "put out": ["apagar", "sacar"], "put up": ["colgar", "levantar", "alojar"], "rip off": ["estafar", "arrancar"], "run away": ["huir", "escaparse"], "run into": ["encontrarse con", "chocar con"], "run out": ["acabarse", "quedarse sin"], "sell out": ["agotarse", "venderse"], "send back": ["devolver"], "set up": ["montar", "preparar", "configurar"],
  "shut up": ["cállate", "callarse"], "sign in": ["iniciar sesión", "registrarse"], "sign up": ["inscribirse", "registrarse"], "slow down": ["ir más despacio", "más despacio", "frenar"], "speak up": ["hablar más fuerte", "hablar claro"], "stand by": ["esperar", "estar listo", "apoyar"], "stand out": ["destacarse", "sobresalir"], "stand up for": ["defender", "dar la cara por"], "stick around": ["quedarse"], "stick to": ["ceñirse a", "seguir con"],
  "stick with": ["seguir con"], "take apart": ["desarmar"], "take on": ["asumir", "enfrentarse a"], "take over": ["tomar el control", "encargarse"], "take up": ["empezar a practicar", "ocupar"], "talk back": ["contestar mal"], "team up": ["unirse", "formar equipo"], "throw up": ["vomitar"], "turn around": ["darse la vuelta", "voltearse"], "use up": ["gastar", "acabar"], "wake up": ["despertarse", "despertar", "despierta"],
  "walk away": ["irse", "alejarse"], "warm up": ["calentar", "entrar en calor"], "wash up": ["lavarse las manos", "lavar los platos"], "wear out": ["desgastar", "agotar"], "wind up": ["terminar", "acabar"], "work on": ["trabajar en"],
  "run late": ["ir tarde", "retrasarse"], overreact: ["exagerar"],
  "for good": ["para siempre", "definitivamente"], "time off": ["tiempo libre", "vacaciones"],
  "what'd": ["¿qué…? (en pasado)"], "where'd": ["¿dónde…? (en pasado)"], "how'd": ["¿cómo…? (en pasado)"], "why'd": ["¿por qué…? (en pasado)"], "what're": ["qué son", "qué están"], "who're": ["quiénes son", "quiénes están"], "where're": ["dónde están", "dónde son"], "how're": ["cómo están", "cómo son"], "there're": ["hay"], "there'd": ["habría", "había"], "there'll": ["habrá", "va a haber"], "there've": ["ha habido"],
  "might've": ["puede que haya", "quizá"], "must've": ["debió haber", "debe haber"], "shouldn't've": ["no debería haber"], "o'clock": ["en punto"], "'bout": ["sobre", "más o menos"], "'til": ["hasta"], betcha: ["te apuesto a que"], whatcha: ["qué estás", "qué"], lotta: ["mucho", "un montón de"], finna: ["voy a", "estar por"], tryna: ["tratando de"], Imma: ["voy a"], "I'mma": ["voy a"], "gonna be": ["va a ser"],
  nope: ["no", "nop"], yup: ["sí", "sip"], yay: ["yupi", "viva"], ew: ["guácala", "qué asco"], eww: ["guácala", "qué asco"], ugh: ["uf", "qué asco"], meh: ["más o menos", "ni fu ni fa"], "mm-hmm": ["ajá"], dang: ["caramba", "rayos"], frickin: ["maldito"], wassup: ["¿qué más?", "¿qué tal?"], sup: ["¿qué más?", "¿qué tal?"], bruv: ["hermano", "parce"], homie: ["parce", "amigo"], bloke: ["tipo", "hombre"], babe: ["amor", "mi amor", "bebé"],
  hun: ["cariño"], hon: ["cariño", "mi amor"], darling: ["cariño", "mi amor", "querido"], dork: ["tonto", "ñoño"], sucker: ["ingenuo", "incauto"], geek: ["ñoño", "fanático"], jock: ["deportista"], bully: ["matón", "acosador", "hacer bullying"], badass: ["duro", "genial", "tremendo"], boomer: ["persona chapada a la antigua"], rizz: ["labia", "encanto"], swag: ["estilo", "flow"], drip: ["gotear", "goteo", "estilo"], bougie: ["gomelo", "de gustos caros"],
  clingy: ["intenso", "pegajoso"], thirsty: ["sediento", "con sed"], stan: ["ser fanático de"], throwback: ["recuerdo", "vuelta al pasado"], clapback: ["respuesta tajante"], "glow up": ["cambio para mejor"], gaslighting: ["manipular", "hacer dudar de sí mismo"], ghosted: ["dejar de contestar", "desaparecer"], "for the win": ["lo mejor"],
  app: ["aplicación", "app"], post: ["publicación", "publicar", "poste"], stream: ["transmitir", "arroyo", "corriente"], subscribe: ["suscribirse"], "binge-watch": ["ver de una sentada", "maratonear"], cliffhanger: ["final de suspenso"], "spoiler alert": ["ojo, que cuento el final"], loot: ["botín", "saquear"], glitch: ["falla", "error"], respawn: ["reaparecer"], "low battery": ["batería baja"],
  "I'm tired": ["estoy cansado", "estoy cansada"],
  "24/7": ["las 24 horas", "todo el tiempo"], "1st": ["primero"], "2nd": ["segundo"], "3rd": ["tercero"],
  pull: ["jalar", "halar", "tirar"], breakfast: ["desayuno", "desayunar"],
  throughout: ["durante todo", "por todo", "a lo largo de"], roommate: ["compañero de cuarto", "compañera de cuarto"], picky: ["quisquilloso", "exigente"], creep: ["persona rara", "asqueroso", "moverse despacio"], ex: ["ex"],
  "right here": ["aquí mismo"], "since then": ["desde entonces"], "it turns out": ["resulta que"], "speaking of": ["hablando de"], "that being said": ["dicho esto"], "no matter how": ["no importa cómo", "por más que"], "in case you missed it": ["por si te lo perdiste"], "to be fair": ["siendo justos"], "fair enough": ["me parece justo", "está bien"], "my goodness": ["Dios mío"], "holy cow": ["no puede ser", "caramba"],
  "oh boy": ["ay, Dios", "vaya"], "knock it off": ["ya basta", "deja eso"], "cut it out": ["ya basta", "deja eso"], "there's no way": ["es imposible", "de ninguna manera"], "that's insane": ["es una locura"], "that's hilarious": ["qué risa"], "I messed up": ["la embarré", "metí la pata"], "I'm sick of it": ["estoy harto de esto"], "I'm telling you": ["te lo digo en serio"], "once in a blue moon": ["muy de vez en cuando", "cada muerte de obispo"],
  "under the weather": ["medio enfermo", "indispuesto"], "spill the beans": ["contar el secreto", "soltar la sopa"], "call it a day": ["dejarlo por hoy", "dar el día por terminado"], "cost an arm and a leg": ["costar un ojo de la cara"], "on the same page": ["de acuerdo", "en la misma onda"], "last straw": ["la gota que colmó el vaso", "el colmo"], "figure it out": ["resolverlo", "averiguarlo"], "work it out": ["resolverlo"],
  "pick me up": ["recógeme"], "turn it up": ["súbele"], "throw it away": ["bótalo", "tíralo"], "take it back": ["devuélvelo", "retira lo dicho"], "crack up": ["morirse de risa"], "cut back on": ["reducir"], "get fired": ["que lo echen a uno", "ser despedido"], "get hurt": ["lastimarse"], "get paid": ["que le paguen a uno"], "get rid of it": ["deshazte de eso"], "go crazy": ["volverse loco", "enloquecerse"], "hang tight": ["espera un momento", "aguanta"],
  "make fun": ["burlarse"], "pass by": ["pasar por"], "show around": ["mostrar el lugar"], "tear up": ["romper", "aguarse los ojos"], "awkward silence": ["silencio incómodo"],
  "in this video": ["en este video"], "as you can see": ["como puedes ver"], "let me show you": ["déjame mostrarte"], "let's get into it": ["entremos en materia"], "make sure to": ["asegúrate de"], "leave a comment": ["deja un comentario"], "hit the like button": ["dale me gusta"], "subscribe to my channel": ["suscríbete a mi canal"], "don't forget to subscribe": ["no olvides suscribirte"], "thanks for watching": ["gracias por ver el video"],
  "see you next time": ["nos vemos la próxima"],
  "a long time ago": ["hace mucho tiempo"], "a piece of advice": ["un consejo"], "all over again": ["otra vez desde el principio"], "all over the world": ["por todo el mundo"], "along the way": ["por el camino"], "and so on": ["y así sucesivamente", "etcétera"], "any time soon": ["pronto", "dentro de poco"], "as expected": ["como se esperaba"], "at any time": ["en cualquier momento"], "away from home": ["lejos de casa"],
  "beyond me": ["no lo entiendo"], "bring it on": ["que venga", "estoy listo"], "black and white": ["blanco y negro"], "by myself": ["solo", "yo solo"], "by the end of": ["para finales de", "al final de"], "close call": ["por poco", "casi"], "down the road": ["más adelante"], "even so": ["aun así"], "ever since": ["desde entonces"], "every other day": ["un día sí y otro no", "cada dos días"], "every now and then": ["de vez en cuando"],
  "excuse my French": ["perdón por la grosería"], "feel better": ["sentirse mejor", "mejórate"], "feel free to": ["con toda confianza", "no dudes en"], "for a living": ["para ganarse la vida"], "for free": ["gratis"], "for instance": ["por ejemplo"], "for no reason": ["sin razón", "porque sí"], "from scratch": ["desde cero"], "from the bottom of my heart": ["de todo corazón"], "get used to": ["acostumbrarse a"], "get it over with": ["salir de eso"],
  "give my regards": ["dar saludos"], "good enough": ["suficientemente bueno", "suficiente"], "hard to believe": ["difícil de creer"], "have a look": ["echar un vistazo", "mira"], "have a word with": ["hablar con"], "have breakfast": ["desayunar"], "hot dog": ["perro caliente"], "hold my beer": ["sostenme la cerveza"], "in advance": ["con anticipación", "por adelantado"], "in a way": ["en cierto modo"], "in the meantime": ["mientras tanto"],
  "in the morning": ["por la mañana"], "if you don't mind": ["si no te molesta"],
  "I beg your pardon": ["perdón", "¿cómo dijo?"], "I can tell": ["se nota", "me doy cuenta"], "I can't wait": ["no veo la hora", "me muero de ganas"], "I need a break": ["necesito un descanso"], "I need to talk to you": ["tengo que hablar contigo"], "I owe you one": ["te debo una"], "I was wondering": ["me preguntaba"], "I'll get it": ["yo contesto", "yo abro"], "I'm about to": ["estoy a punto de"], "I'm allergic to": ["soy alérgico a"],
  "I'm from Colombia": ["soy de Colombia"], "I'm glad": ["me alegro"], "I'm into you": ["me gustas"], "I'm not in the mood": ["no tengo ganas", "no estoy de humor"], "I'm stuck": ["estoy atascado"], "I've been there": ["ya pasé por eso", "he estado ahí"], "been there": ["ya pasé por eso"], "hurry back": ["vuelve pronto"],
  "is it okay if": ["¿está bien si…?"], "it depends on": ["depende de"], "it looks like": ["parece que"], "it was nice meeting you": ["fue un gusto conocerte"], "it's been a while": ["ha pasado un buen rato", "cuánto tiempo"], "it's gone": ["ya no está", "se acabó"], "it's just a joke": ["es solo una broma"], "it's so cute": ["qué lindo"], "it's weird": ["es raro"], "it's all good": ["todo bien"], "just a second": ["un segundo"],
  "keep calm": ["mantén la calma"], "last but not least": ["por último, pero no menos importante"], "learn by heart": ["aprender de memoria"], "let me check": ["déjame revisar"], "let it be": ["déjalo así"], "let's make a deal": ["hagamos un trato"], "let's not talk about it": ["no hablemos de eso"], "look me in the eyes": ["mírame a los ojos"], "look who's here": ["mira quién llegó"], "little by little": ["poco a poco"],
  "looks good": ["se ve bien"], "lose your mind": ["volverse loco"], "love it": ["me encanta"], "make noise": ["hacer ruido"], "mind your own business": ["métete en tus asuntos"], "my turn": ["me toca a mí", "mi turno"], "next door": ["al lado", "en la casa de al lado"], "next week": ["la próxima semana"], "nice work": ["buen trabajo"], "nice guy": ["buen tipo"], "no more": ["no más", "ya no"], "no need": ["no hace falta"],
  "not a big fan": ["no me gusta mucho"], "not me": ["yo no"], "on my way": ["voy en camino"], "now what": ["¿y ahora qué?"], "on vacation": ["de vacaciones"], "on the table": ["sobre la mesa"], "on the phone": ["por teléfono", "al teléfono"], "only you": ["solo tú"], "part of me": ["una parte de mí"], "peace of mind": ["tranquilidad"], "pay attention": ["poner atención", "prestar atención"], "personal space": ["espacio personal"],
  "pretty good": ["bastante bien", "muy bueno"], "pretty much": ["más o menos", "casi todo"], "quit it": ["ya basta", "deja eso"], "read my mind": ["leerme la mente"], "ready to go": ["listo para salir", "listo"],
  "get up": ["levantarse", "pararse", "levántate"],
  "how are you": ["¿cómo estás?", "¿qué tal?"],
  btw: ["por cierto", "a propósito"], brb: ["ya vuelvo"], omg: ["ay, Dios mío"], idk: ["no sé"], imo: ["en mi opinión"], tbh: ["la verdad", "para ser sincero"], ngl: ["la verdad", "no te voy a mentir"], lmao: ["me muero de risa", "jajaja"],
});
/** Dos palabras con la misma escritura: cada una con su sonido y lo que significa, primero la más oída. */
type Reading = { us: string; uk: string; translations: string[] };
const reading = (us: string, uk: string, ...translations: string[]): Reading => ({ us, uk, translations });
const TWINS: Record<string, [Reading, Reading]> = table({
  content: [reading("/ˈkɑn.tɛnt/", "/ˈkɒn.tɛnt/", "contenido"), reading("/kənˈtɛnt/", "/kənˈtɛnt/", "contento", "satisfecho")], lead: [reading("/liːd/", "/liːd/", "guiar", "liderar"), reading("/lɛd/", "/lɛd/", "plomo")],
  tear: [reading("/tɛɹ/", "/tɛə/", "rasgar", "romper"), reading("/tɪɹ/", "/tɪə/", "lágrima")], close: [reading("/kloʊs/", "/kləʊs/", "cerca", "cercano"), reading("/kloʊz/", "/kləʊz/", "cerrar")],
  bow: [reading("/boʊ/", "/bəʊ/", "arco", "lazo"), reading("/baʊ/", "/baʊ/", "reverencia", "inclinarse", "proa")], row: [reading("/ɹoʊ/", "/ɹəʊ/", "fila", "remar"), reading("/ɹaʊ/", "/ɹaʊ/", "pelea", "discusión")],
  wound: [reading("/wuːnd/", "/wuːnd/", "herida", "herir"), reading("/waʊnd/", "/waʊnd/", "enrolló", "enrollado")], live: [reading("/lɪv/", "/lɪv/", "vivir"), reading("/laɪv/", "/laɪv/", "en vivo", "en directo")],
  wind: [reading("/wɪnd/", "/wɪnd/", "viento"), reading("/waɪnd/", "/waɪnd/", "enrollar", "dar cuerda")], minute: [reading("/ˈmɪn.ɪt/", "/ˈmɪn.ɪt/", "minuto", "momento"), reading("/maɪˈnut/", "/maɪˈnjuːt/", "diminuto", "minucioso")],
  bass: [reading("/beɪs/", "/beɪs/", "bajo"), reading("/bæs/", "/bæs/", "lubina", "róbalo")], read: [reading("/ɹiːd/", "/ɹiːd/", "leer"), reading("/ɹɛd/", "/ɹɛd/", "leyó", "leído")],
  resume: [reading("/ɹɪˈzum/", "/ɹɪˈzjuːm/", "reanudar", "seguir"), reading("/ˈɹɛz.ə.meɪ/", "/ˈɹɛz.jʊ.meɪ/", "currículum", "hoja de vida")],
});
/** La fuente da varias sin decir cuál es la de cada lado, o solo la que se come las letras («yi»). */
const BY_EAR: Record<string, { us?: string; uk?: string }> = table({
  been: { uk: "/biːn/" }, "used to": { us: "/ˈjus.tə/", uk: "/ˈjuːs.tə/" }, "thank you": { uk: "/ˈθæŋk ˌjuː/" }, you: { us: "/ju/", uk: "/juː/" }, do: { us: "/du/", uk: "/duː/" }, thank: { us: "/θæŋk/", uk: "/θæŋk/" }, behind: { us: "/bɪˈhaɪnd/" }, either: { us: "/ˈiðɚ/" }, neither: { us: "/ˈniðɚ/" }, gentlemen: { us: "/ˈdʒɛn.təl.mɛn/", uk: "/ˈdʒɛn.təl.mɛn/" }, interesting: { us: "/ˈɪn.tɹə.stɪŋ/" }, absolutely: { uk: "/ˌæb.səˈluːt.li/" },
});
const WHO: Record<string, string[]> = {
  i: ["soy", "estoy", "he", "voy a", "había", "-ré («iré», «haré»)"], you: ["eres", "estás", "has", "vas a", "habías", "-rás («irás», «harás»)"], he: ["es", "está", "ha", "va a", "había", "-rá («irá», «hará»)"], we: ["somos", "estamos", "hemos", "vamos a", "habíamos", "-remos («iremos», «haremos»)"], they: ["son", "están", "han", "van a", "habían", "-rán («irán», «harán»)"],
};
const NOT: Record<string, string[]> = {
  do: ["no"], does: ["no"], did: ["no"], wo: ["no va a", "no voy a"], would: ["no", "no -ría («no iría»)"], is: ["no es", "no está"], are: ["no son", "no están", "no eres"], was: ["no era", "no estaba", "no fue"], were: ["no eran", "no estaban", "no fueron"],
  have: ["no he", "no han"], has: ["no ha"], had: ["no había"], ca: ["no puedo", "no puede"], could: ["no podía", "no pudo", "no podría"], should: ["no debería"], must: ["no debe"], might: ["puede que no"], need: ["no hace falta"],
};
function contraction(word: string): string[] | undefined {
  const w = word.toLowerCase(), not = w.match(/^(\w+)n't$/), m = w.match(/^(\w+)'(m|re|s|ve|ll|d)$/);
  if (not) return NOT[not[1]];
  const f = m && WHO[/^(she|it|that|there|who|what|where|how|here)$/.test(m[1]) ? "he" : m[1]];
  if (!f) return;
  const be = m[1] === "there" ? ["hay"] : m[1] === "that" ? ["eso es", "ese es"] : m[1] === "what" ? ["qué es", "qué está"] : m[1] === "who" ? ["quién es", "quién está"] : m[1] === "where" ? ["dónde está", "dónde es"] : m[1] === "how" ? ["cómo está", "cómo es"] : m[1] === "here" ? ["aquí está", "aquí tienes"] : f.slice(0, 2);
  return m[2] === "ve" ? [f[2]] : m[2] === "ll" ? [f[3], f[5]] : m[2] === "d" ? ["-ría («iría», «haría»)", f[4]] : m[2] === "s" && !/^(there|that|what|who|where|how|here)$/.test(m[1]) ? [...be, f[2]] : be;
}

// --------------------------------------------------------------- Consulta

/** Plazo de una consulta: `soon` espera a una fuente secundaria mientras quede tiempo y anota si faltó algo. */
export function budget(ms: number) {
  const end = Date.now() + ms;
  const b = {
    partial: false,
    /** Lo que queda. Hasta la que se pide al final merece una oportunidad. */
    left: (extra = 0) => Math.max(300, end + extra - Date.now()),
    soon: async <T>(p: Promise<T | undefined>, most = Infinity): Promise<T | undefined> => {
      const r = await within(p, Math.min(most, b.left()));
      if (r === undefined) b.partial = true;
      return r;
    },
  };
  return b;
}
export type Budget = ReturnType<typeof budget>;

type Page = { word: string; raw?: RawWord | null; rows: Row[]; own: Spanish[]; forms: Lemma[]; entries: Entry[]; english: Promise<Row[] | undefined>; also?: SpanishHit };
export class SourceDown extends Error {}
type Result = WordResponse & { /** Falló alguna fuente: no conviene guardarla mucho tiempo. */ partial?: boolean };

/** Si la fuente principal falla, la misma información sale de la copia de kaikki, sin anidar. */
const fromCopy = (rows: Row[]): RawEntry[] => rows.map((r) => ({
  partOfSpeech: POS_EN[r.pos] ?? r.pos,
  pronunciations: (r.sounds ?? []).flatMap((s) => (s.ipa ? [{ type: "ipa", text: s.ipa, tags: s.tags }] : [])),
  forms: (r.forms ?? []).map((f) => ({ word: f.form, tags: f.tags })),
  senses: r.senses.flatMap((s) => { const definition = (s.raw_glosses ?? s.glosses)?.at(-1); return definition ? [{ definition, tags: s.tags, examples: s.examples?.flatMap((e) => e.text ?? []) }] : []; }),
  synonyms: r.senses.flatMap((s) => s.synonyms?.map((x) => x.word) ?? []),
}));
/** Lo que dicen de una palabra los dos Wikcionarios. */
async function openPage(word: string, b: Budget): Promise<Page> {
  const free = getFree(word), english = getRows(EN, word), rows = await b.soon(getRows(ES, word)), { entries: own, forms } = readSpanish(rows ?? [], word), spanish = own.length || forms.length;
  // Sin definiciones en español, la principal es lo único que hay: vale la pena esperarla
  let raw = await within(free, b.left(spanish ? 0 : 4000));
  if (raw === undefined) {
    b.partial = true;
    const copy = await b.soon(english);
    if (copy) raw = copy.length ? { word, entries: fromCopy(copy) } : rows ? null : undefined;
    if (raw === undefined && !spanish) throw new SourceDown();
  }
  const all = (raw?.entries ?? []).map((e) => mapEntry(e, word)).filter((e) => e.senses.length);
  // «though: mala escritura de thought» estorba; en «wich», que casi no existe, es lo que se busca
  const good = spanish ? all.filter((e) => !e.senses.every((s) => /^misspelling of/i.test(s.def))) : all;
  return { word: raw?.word ?? word, raw, rows: rows ?? [], own, forms, entries: good.length ? good : all, english };
}

/** Cuánto dice una página por sí misma: 0 si no existe o solo remite a otra mayúscula («tv» → «TV»). */
const weight = (p: Page) => (p.own.length || p.forms.length ? 99 : p.entries.flatMap((e) => e.senses).filter((s) => s.formOf?.toLowerCase() !== p.word.toLowerCase()).length);
const PERSON = /^(apellido|nombre (de pila|propio|personal)|hipocorístico|diminutivo de)/i;
const onlyNames = (p: Page) => p.own.length > 0 && p.own.every((e) => e.senses.every((s) => PERSON.test(s.text)));
const small = (w: string) => w.toLowerCase().replace(/(?<![\p{L}'-])i(?=$|[ '])/gu, "I");
const capital = (w: string) => w.split(" ").map((x, i) => (i && /^(of|the|and|in|on|to|a|an|for)$/.test(x) ? x : x[0].toUpperCase() + x.slice(1))).join(" ");
const heard = async (w: string, b: Budget) => (await b.soon(getCounts("en")))?.get(w.toLowerCase()) ?? 0;

/** Qué página corresponde a lo que se escribió: con otras mayúsculas, sin «to» ni «'s»… O la respuesta, si no es inglés o no existe. */
async function findPage(input: string, low: string, b: Budget, sure: boolean, tags: Promise<Muse[] | undefined>): Promise<Page | Result> {
  // «dr», «ai»: al tocar una palabra de una frase se pierden las mayúsculas
  const known = low in BY_HAND ? undefined : [capital(low), low.toUpperCase()].find((w) => w in BY_HAND) ?? (low.includes(" ") || written(low) === low ? undefined : written(low)); // «german» no es «primo carnal»
  if (known) return openPage(known, b);
  const typed = input === low || !/\p{Lu}/u.test(input) ? undefined : openPage(input, b);
  typed?.catch(() => {}); // si falla, se verá al esperarla
  let page = await openPage(low, b);
  // «Polish» y «polish» son palabras distintas; «Will» con mayúscula es solo un nombre
  if (typed) {
    // «John» no es el baño; «General» sigue siendo «general», que antes que nada es adjetivo
    const p = await typed, kinds = (await b.soon(tags))?.[0]?.tags, name = kinds?.[0] === "n" && kinds.includes("prop") && !GRAMMAR.has(low);
    if (weight(p) && (name || weight(page) <= 3 || (p.own.length && !onlyNames(p)))) page = p;
  }
  const spanishSays = page.own.length || page.forms.length, none = !weight(page), senses = page.entries.flatMap((e) => e.senses);
  if (!spanishSays) {
    // Sin página en el Wikcionario español o es rara, o va con mayúsculas («english», «tv»), o no es inglés
    const variant = senses.find((s) => s.formOf && s.formOf !== page.word && s.formOf.toLowerCase() === low)?.formOf, name = !(low in BY_HAND) && !!(await b.soon(tags))?.[0]?.tags?.includes("prop");
    const others = (name || weight(page) <= 3) && /^[ -~]+$/.test(low) ? uniq([capital(low), variant ?? "", none && low.length < 6 ? low.toUpperCase() : ""]).filter((w) => w !== page.word) : [];
    const [hit, ...found] = await Promise.all([fromSpanish(low, b), ...others.map(async (w) => (none || w === variant || (await b.soon(getRows(ES, w)))?.length ? openPage(w, b) : undefined))]);
    const full = found.filter((p) => p !== undefined).filter(weight), proper = full.find((p) => p.own.length && (none || name || !onlyNames(p))) ?? full.find((p) => none || p.word === variant);
    // «usa» es más USA que «él usa»; «casa» no es una sigla
    const english = none && proper && (proper.own.length || (!hit?.exact && proper.entries.some((e) => e.senses.some((s) => !s.formOf))));
    const rare = !!hit && !none && (await heard(low, b)) < 8;
    // «resume», «archive»: también son inglés. Solo gana el español si se oye muchísimo más: «casa», «grande»
    const usual = rare && !(low in BY_HAND) ? await b.soon(getCounts("es")) : undefined, mine = (usual?.get(low) ?? 0) > 10 * ((await heard(low, b)) + 0.3);
    if (hit && !english && (none || (mine && !sure))) return { found: false, spanish: true, suggestions: [], partial: b.partial };
    if (rare && !/^\p{Lu}/u.test(input) && !hit.spanish.meanings[0].text.toLowerCase().split(/\P{L}+/u).includes(low)) page.also = hit.spanish;
    if (proper) page = proper;
    else if (none) {
      const bare = low.replace(/^(to|an?|the) (?=.{2})/, "").replace(/(?<=\p{L}{2})'s?$/u, "").replace(/(?<= .+) (of|to|with|for|on|from|at|in)$/, "");
      const again = bare === low ? undefined : await lookup(bare);
      return again?.found ? again : { found: false, suggestions: await similar(low, b), partial: b.partial };
    } else if (senses.every((s) => s.formOf) && (await heard(low, b)) < 2) {
      // «runing» figura como forma de «rune», que nadie busca
      const from = formOf(senses[0].def), near = from && !/incorrecta|variante/.test(from.relation) && (await heard(from.word, b)) < 2 ? await similar(low, b, 1) : [];
      if (near.length) return { found: false, suggestions: near, partial: b.partial };
    }
  }
  // «mother's» es «mother»; «it's», no
  if (/(?<=\p{L}{2})'s$/u.test(low) && !page.entries.some((e) => e.pos === "contraction") && !contraction(low) && !BY_HAND[low]) {
    const again = await lookup(low.slice(0, -2));
    if (again.found) return again;
  }
  return page;
}

const same = (a?: string, b?: string) => !!a && !!b && respell(a) === respell(b);
/** Dentro de cada categoría, delante la principal: «lead», liderar, y no emplomar; «ring», con «rang», y no con «ringed». */
function mainFirst(entries: Entry[], word: string): Entry[] {
  const irregular = (e: Entry) => { const past = e.forms.find((f) => f.label === "pasado")?.word; return !!past && !regularPast(word, past); };
  return uniq(entries.map((e) => e.pos)).flatMap((pos) => {
    const [first, ...rest] = entries.filter((e) => e.pos === pos);
    const times = (e: Entry) => (irregular(e) && !irregular(first) ? 1 : (e.us || e.uk) && (first.us || first.uk) && !same(e.us, first.us) && !same(e.uk, first.uk) ? 2 : Infinity);
    const main = rest.filter((e) => e.senses.length >= times(e) * first.senses.length).sort((a, b) => b.senses.length - a.senses.length)[0];
    return main ? [main, first, ...rest.filter((e) => e !== main)] : [first, ...rest];
  });
}

/** `sure`: se pidió la inglesa, aunque se use mucho más en español («sin», «pie»). */
export async function lookup(input: string, sure = false): Promise<Result> {
  const b = budget(SOON), low = small(input), words = low.split(/[ -]/), article = /^(the|an?)$/;
  // Todo se pide a la vez; cada cosa se espera más abajo, cuando hace falta
  const aside = {
    tags: getMuse(`words?sp=${enc(low)}&md=fp&max=1`), talk: getTalk(low), pairs: getSentences(low), heard: getCounts("en"), known: getCounts("es"),
    parts: words.length > 1 && words.length < 6 ? Promise.all(words.map((w) => (article.test(w) ? [] : getRows(ES, w)))) : undefined,
  };
  const page = await findPage(input, low, b, sure, aside.tags);
  if ("found" in page) return page;

  const { word, own, forms } = page, muse = (await b.soon(aside.tags))?.[0];
  const known = muse?.word === word.toLowerCase() ? muse : undefined, isName = word === low && !!known?.tags?.slice(0, 2).includes("prop");
  const tags = MODALS.has(word) ? ["v"] : (known?.tags ?? []).filter((t) => /^(n|v|adj|adv)$/.test(t));
  const sort = <T extends { pos: string }>(xs: T[]) => xs.map((x, i) => ({ x, at: placeOf(x.pos, i === 0, tags) })).sort((a, b) => a.at - b.at).map((y) => y.x);
  const entries = sort(mainFirst(page.entries, word)), spanish = sort(own), main = entries[0]?.pos;
  // «awkwards», «dudeing», «advices»: solo las formas de los usos reales, y de la entrada principal de cada uno
  entries.forEach((e, i) => {
    const real = i === 0 || !own.length || own.some((x) => x.pos === posEs(e.pos)), mass = e.pos === "noun" && (word in MASS || e.senses[0].labels.includes("uncountable"));
    if (!real || mass || /^\p{Lu}/u.test(word) || entries.findIndex((x) => x.pos === e.pos) < i) e.forms = [];
  });

  const counts = await b.soon(aside.heard);
  let lemma = lemmaOf(word, own, forms, entries, (w) => Math.min(...w.toLowerCase().split(" ").map((x) => counts?.get(x) ?? 0)));
  // Datamuse no distingue mayúsculas: en «Polish» saldría «nail polish», y en «turkey», el país
  const twoCases = !!TWO_CASES[word.toLowerCase()] || isName;
  const company = !lemma && words.length === 1 && main && !twoCases && !/'|^\p{Lu}+$/u.test(word) ? getCompany(word, main) : [];
  const base = lemma && (await b.soon(getRows(ES, lemma.word))), baseEn = lemma && base && !base.length ? await b.soon(getRows(EN, lemma.word)) : [];
  // «run» es también el participio de «rin», que nadie usa
  if (own.length && !base?.length && !forms.some((f) => f.word === lemma?.word)) lemma = undefined;
  // Lo puesto a mano («'til», «shoutout») se escribe así
  if (lemma?.relation === "escritura incorrecta" && BY_HAND[word]) lemma = undefined;
  // «ran»: antes el pasado de «run» que la medida de hilo
  const isForm = (e: Entry) => Number(!!lemma && e.senses.some((s) => s.formOf === lemma!.word));
  entries.sort((x, y) => isForm(y) - isForm(x));
  // «lied»: el plural «lieder» es de la canción alemana
  if (lemma) for (const e of entries) if (!isForm(e) && !own.some((x) => x.pos === posEs(e.pos))) e.forms = [];
  // La interfaz también mira aquí: si ya se decidió que no es una forma, que no lo parezca
  if (!lemma && entries[0]) delete entries[0].senses[0].formOf;

  const [talk, english, pairs, parts, usual] = await Promise.all([b.soon(aside.talk), b.soon(page.english), b.soon(aside.pairs), aside.parts && b.soon(aside.parts), b.soon(aside.known)]);
  // «break a leg» → «¡mucha mierda!»: las groserías, solo cuando la palabra inglesa lo es
  const rude = RUDE.test(word) || /^(motherf|bastard|bullshit|crap|butt|balls|boob|damn|goddamn|hell|poop|fart)/.test(word), decent = (t?: string) => rude || !RUDE_ES.test(t ?? "");
  for (const r of english ?? []) r.translations = r.translations?.filter((t) => decent(t.word));
  for (const s of entries.flatMap((e) => e.senses.flatMap(flat))) [s.es, s.examples] = [s.es.filter(decent), s.examples.filter((x) => rude || !RUDE.test(x))];
  attachTranslations(entries, english ?? []);
  const said = withWord(pairs ?? [], word), used = usage(said);
  // «kid»: «cabrito» va primero en la fuente, pero en las frases casi siempre es «niño». Y «please» es antes «por favor» que «satisfacer»
  const names = new Set(spanish.filter((e) => !/^(verbo|locución verbal)/.test(e.pos)).flatMap((e) => e.senses.flatMap((s) => equivalents(s.text).map(plain))));
  const proof = spanish.map((e) => {
    const each = e.senses.map((s) => Math.max(0, ...equivalents(s.text).map((t) => used(t, /^(verbo|locución verbal)/.test(e.pos) ? names : undefined)))), top = Math.max(...each), at = each.indexOf(top);
    if (at > 0 && top >= 0.2 && top >= 2 * each[0]) e.senses.unshift(...e.senses.splice(at, 1));
    return top;
  });
  const spanishInOrder = spanish.map((e, i) => ({ e, at: i - 4 * proof[i] })).sort((a, b) => a.at - b.at).map((x) => x.e);
  let meanings = translate(word, { entries, spanish, english: english ?? [], tags, lemma, base: base ?? [], baseEn: baseEn ?? [], used, lists: { es: usual, en: counts } });
  // «eyes» es también «él mira», pero casi siempre «ojos»; «looks», al revés
  if (lemma?.relation === BOTH) lemma.relation = meanings[0]?.kind === "v" ? "tercera persona del singular" : "plural";
  // «eyes»: ojos; «bigger» no es «grande», sino «más grande»
  if (lemma?.relation === "plural") meanings = meanings.filter((m) => m.kind !== "v").map((m) => (m.base ? { ...m, word: pluralize(m.word) } : m));
  if (/ativo$/.test(lemma?.relation ?? "")) meanings = meanings.map((m) => (m.base ? { ...m, word: `${lemma!.relation === "comparativo" ? "más" : "el más"} ${m.word}` } : m));
  const common = /^\p{Ll}/u.test(word);
  const allWays = uniq(meanings.map((m) => (common && !/^Dios/.test(m.word) ? m.word[0].toLowerCase() + m.word.slice(1) : m.word)).filter(decent)), ours = allWays.filter((t) => !FAR.test(t));
  // «John» no es «Juan, Iván, Fulano»: basta con saber que es un nombre
  const named = onlyNames(page) || (/^\p{Lu}/u.test(word) && (own.length ? !own.some((e) => e.pos === "adjetivo") && PERSON.test(own.find((e) => e.pos === "nombre propio")?.senses[0].text ?? "") : entries.some((e) => /given name|surname/.test(e.senses[0].def))));
  if (named) entries.sort((x, y) => Number(/name|proper/.test(y.pos)) - Number(/name|proper/.test(x.pos)));
  // «Comming» es lo mismo que «coming», con todo lo que allí se dice
  const right = lemma?.relation === "escritura incorrecta" ? await lookup(lemma.word, true).catch(() => undefined) : undefined;
  const translations = named ? ["nombre propio"] : right?.found ? right.data.translations : ours.length ? ours : allWays; // «os adoro» sobra si está «te adoro»
  if (usual) heardHere(entries, english ?? [], allWays, usual, counts);
  const idioms = uniq(page.rows.flatMap((r) => (r.idioms ?? []).map((i) => i.word)));
  const expressions = twoCases ? idioms : rankExpressions(word, talk ?? [], { idioms, verb: entries.some((e) => e.pos === "verb"), pairs: said, counts });
  const companions = pickCompanions(word, main ?? "", (await b.soon(Promise.resolve(company))) ?? [], expressions, counts);

  // Cómo suena: como la traducción que va primero («use» es antes «usar» que «uso»); las otras solo sirven para no confundir grabaciones
  const code = (pos: string) => CODES.find(([re]) => re.test(pos))?.[1], voiced = entries.filter((e) => e.us || e.uk);
  const first = voiced.find((e) => !lemma && code(e.pos) === meanings[0]?.kind) ?? voiced[0], alike = entries.filter((e) => same(e.us, first?.us) || same(e.uk, first?.uk)), backup = spanishIpa(page.rows);
  const both = TWINS[word];
  const say = (a: "us" | "uk") => {
    const all = [first?.[a], ...alike.map((e) => e[a]), pickIpa(backup, a, article.test(word))].filter((x) => x !== undefined);
    return both?.[0][a] ?? BY_EAR[word]?.[a] ?? all.find((x) => !evenly(x)) ?? joinIpa(words, parts, a) ?? all[0];
  };
  // «starts» trae «stɑːts» sin decir que es británico: en EE. UU. la erre siempre suena
  const american = say("us"), us = american && /[aeiou]r(?![aeiouyr])/i.test(word) && !/[ɹɚɝ]/.test(american) ? undefined : american, uk = say("uk"), mine = [us, uk].flatMap((x) => (x ? [respell(x)] : []));
  const other = entries.flatMap((e) => [e.us, e.uk]).flatMap((x) => (x && !mine.includes(respell(x)) ? [respell(x)] : []));
  const audio = pickAudio([...(english ?? []), ...page.rows], word, mine, other);
  // De la otra lectura solo valen las grabaciones que lo dicen: las de una entrada que suena así y de ninguna otra manera
  const sounds = both && [both[1].us, both[1].uk].map(respell), twin = both && { ...both[1], audio: pickAudio((english ?? []).filter((r) => { const all = (r.sounds ?? []).flatMap((s) => (s.ipa ? saysOf(s.ipa) : [])); return all.some((x) => sounds!.includes(x)) && !all.some((x) => mine.includes(x)); }), word, sounds) };

  // Dos medidas: libros y subtítulos. Vale la mayor; si no cargaron los subtítulos, solo se afirma lo evidente
  const books = freqOf(known) || 0, films = counts?.get(word.toLowerCase()) ?? 0;
  const frequency = GRAMMAR.has(word.toLowerCase()) ? Math.max(books, films, 100) : isName || words.length > 1 || /'/.test(word) || (!films && books < 100) ? undefined : Math.max(books, films);
  const examples = pickExamples(said, translations), wiki = enc(word.replace(/ /g, "_"));
  const shapes = await Promise.all(formsOf(entries, word).map(async (f) => {
    // «Gave up» no tiene frases guardadas aparte: salen de las de «gave»
    const real = withWord(await savedSentences(f.word.split(" ")[0]), f.word);
    const uses = f.kinds.map(({ kind, sure }) => ({ kind, sure, example: OURS[f.word]?.[kind] ?? pickExamples(real.filter((p) => shows(p.en, kind, f.word, f.word === word)), translations, 1)[0] }));
    return { word: f.word, uses: uses.filter((u) => u.sure || u.example).map(({ kind, example }) => ({ kind, example })) };
  }));
  const sources: [unknown, string, string][] = [
    [entries.length, "Wiktionary", page.raw?.source?.url ?? `https://en.wiktionary.org/wiki/${wiki}`],
    [page.rows.length, "Wikcionario", `https://es.wiktionary.org/wiki/${wiki}`],
    [examples.length, "Tatoeba", "https://tatoeba.org"],
    [expressions.length || companions.length, "Datamuse", "https://www.datamuse.com/api/"],
    [audio.length, "Wikimedia Commons", `https://commons.wikimedia.org/wiki/File:${audio[0]?.url.match(/\/([^/]+?)(?:\.mp3)?$/)![1]}`],
    [frequency, "FrequencyWords (OpenSubtitles)", "https://github.com/hermitdave/FrequencyWords"],
  ];
  return {
    found: true, partial: b.partial,
    data: {
      word, us, uk: us && uk /* sola no sirve: la página calcula la que toca */, audio, frequency, lemma, translations: both ? both.flatMap((x) => x.translations) : translations, twin, spanishToo: page.also, spanish: spanishInOrder.map(({ pos, senses }) => ({ pos, senses: senses.filter((s) => decent(s.text)) })).filter((e) => e.senses.length), entries, forms: shapes, expressions, companions, examples,
      sources: sources.flatMap(([yes, name, url]) => (yes ? [{ name, url }] : [])),
    },
  };
}

/** Las que en medio de una frase casi no suenan. */
const LIGHT: Record<string, string> = table({ the: "ðə", a: "ə", an: "ən", of: "əv", and: "ənd" });
/** El AFI de una locución, palabra por palabra. Si ninguna lleva acento, recae en la última que no sea una preposición ni un pronombre: «give ˈup», «break a ˈleg», «come ˈup with», «ˈget it». */
function joinIpa(words: string[], rows: (Row[] | undefined)[] | undefined, accent: "us" | "uk"): string | undefined {
  const all = rows?.map((r, i) => (TWINS[words[i]]?.[0][accent].slice(1, -1) ?? LIGHT[words[i]] ?? pickIpa(spanishIpa(r ?? []), accent)?.slice(1, -1)));
  if (!all?.length || !all.every(Boolean)) return;
  const said = all.join(" ").replace(/ðə(?= ˈ?[ɪiʊuɛeəɜɝɚæʌɑɒɔao])/g, "ði");
  const prep = /^(of|to|with|for|at|from|as)$/, who = /^(I|you|he|she|it|we|they|me|him|her|us|them)$/, end = words.length - 1, last = words.findLastIndex((w) => !prep.test(w));
  // Pero «where are you ˈfrom»
  const at = last >= 0 && !who.test(words[last]) ? last : last === end ? words.findLastIndex((w) => !prep.test(w) && !who.test(w)) : end, strong = at < 0 ? end : at;
  return `/${/ˈ/.test(said) ? said : said.split(" ").map((x, i) => (i === strong ? `ˈ${x}` : x)).join(" ")}/`;
}

/** «amigo» → «amigos», «canción» → «canciones», «joven» → «jóvenes», «arma de fuego» → «armas de fuego». */
export function pluralize(w: string): string {
  const [first, ...rest] = w.split(/ (?=de )/);
  if (rest.length) return [pluralize(first), ...rest].join(" ");
  if (/ |x$|^demás$/.test(w) || (/[^áéíóú]s$/.test(w) && beats(plain(w)) > 1)) return w;
  if (/[aeiouáéóú]$/.test(w)) return `${w}s`;
  if (/z$/.test(w)) return `${w.slice(0, -1)}ces`;
  if (/[áéíóú][ns]$/.test(w) && !/[aeo]ís$/.test(w)) return `${w.slice(0, -2)}${plain(w.slice(-2))}es`;
  return `${w}es`.replace(/([aeiou])([^aeiou]+)enes$/, (_, v, c) => `${"áéíóú"["aeiou".indexOf(v)]}${c}enes`);
}

/** Traducciones, de la más usada a la menos. */
function translate(word: string, d: { entries: Entry[]; spanish: Spanish[]; english: Row[]; tags: string[]; lemma?: Lemma; base: Row[]; /** De la inglesa, si la española no la trae */ baseEn: Row[]; used: Usage; lists: Lists }): Pick<Ranked, "word" | "kind" | "base">[] {
  // Lo puesto a mano ya está en orden
  const byHand = (list: string[], base = false) => list.map((word, i): Ranked => ({ word, score: 40 - i, place: 0, kind: "", base }));
  const hand = BY_HAND[word] ?? (/^\p{Lu}{2,}$/u.test(word) ? BY_HAND[word.toLowerCase()] : undefined) ?? contraction(word);
  if (hand) return byHand(hand);
  const { lemma } = d, own = weigh(d.entries, d.spanish, d.english, d.tags, d.used, d.lists), degree = /ativo$/.test(lemma?.relation ?? "");
  let all = own;
  if (lemma && !(degree && own.some((o) => /^ad/.test(o.kind)))) {
    // «ran» trae las del verbo «run»; «thought», además, lo suyo: «pensamiento»
    const verb = /pasado|participio|persona|presente|-ing/.test(lemma.relation) && lemma.relation !== BOTH, from = readSpanish(d.base, lemma.word).entries, right = from.filter((e) => (degree ? /^ad/ : verb ? /^verb/ : lemma.relation === BOTH ? /^(sust|verb)/ : /./).test(e.pos));
    // «places» son «lugares», no «poneres»: de lo puesto a mano también hay que saber qué es verbo o adjetivo
    const says = (re: RegExp) => new Set(from.filter((e) => re.test(e.pos)).flatMap((e) => e.senses.flatMap((s) => equivalents(s.text).map(plain)))), nouns = says(/^sust/), verbs = says(/^verb/), adjectives = says(/^adj/);
    const isA = (w: string) => (nouns.has(plain(w)) ? "n" : verbs.has(plain(w)) || /[aei]rse$/.test(w) ? "v" : adjectives.has(plain(w)) ? "adj" : "");
    const hand = byHand(BY_HAND[lemma.word] ?? [], true).map((o) => ({ ...o, kind: isA(o.word) || (/^\p{L}*[aei]r(?= |$)/u.test(o.word) ? "v" : "n") })), want = degree ? "adj" : verb ? "v" : lemma.relation === "plural" ? "n" : undefined, fits = hand.filter((o) => !want || o.kind === want);
    // «kidding» es de «kid», bromear, y lo puesto a mano de «kid» es solo «niño»: entonces manda el diccionario
    const base = fits.length || (hand.length && !right.length) ? (fits.length ? fits : hand) : weigh([], right.length ? right : from, d.baseEn.filter((r) => !want || r.pos.startsWith(want)), [], d.used, d.lists).map((o) => ({ ...o, base: true }));
    // «closed» es antes «cerrado» que «cerrar»
    const less = own.length && d.tags[0] === "adj" ? base : own, merged = new Map<string, Ranked>();
    for (const o of [...base, ...own]) {
      const key = plain(o.word), score = o.score * (less.includes(o) ? 0.7 : 1);
      if (score > (merged.get(key)?.score ?? 0)) merged.set(key, { ...o, score });
    }
    const top = Math.max(...[...merged.values()].map((o) => o.score));
    all = [...merged.values()].filter((o) => o.score >= top * 0.08);
  }
  const list = best(all, /plural/.test(lemma?.relation ?? "")), [fake, partly] = (FALSE_FRIENDS[word] ?? (lemma && FALSE_FRIENDS[lemma.word]))?.[0].split(" (") ?? [];
  // «advice» es «consejo»: el «aviso» de la fuente confunde. «Argumento (de una historia)» sí vale a veces: al final
  const good = list.filter((t) => t.word !== fake);
  return good.length ? [...good, ...(partly ? list.filter((t) => t.word === fake) : [])] : list;
}

// ------------------------------------------------------- Lo que no está en inglés

/** «casa» → house, home. Vacío si no es una palabra española. `exact`: figura tal como se escribió, no como forma de otra. */
async function fromSpanish(word: string, b: Budget, deep = true): Promise<{ spanish: SpanishHit; exact: boolean } | undefined> {
  const [rows, near] = await Promise.all([b.soon(getRows(SPANISH, word)), deep && !/[áéíóúüñ]/.test(word) ? b.soon(getMuse(`sug?v=es&max=10&s=${enc(word)}`)) : []]);
  const seen = new Set<string>();
  const meanings = (rows ?? []).flatMap((r) => r.senses.flatMap((s) => {
    // «muy»: «apocopic form of mucho; very»; «mayor»: «comparative degree of grande: bigger»
    const short = s.glosses?.at(-1)?.match(s.tags?.includes("apocopic") ? /(?:; |\(“)([^”]+)/ : /^comparative degree of \p{L}+: (.+)/u)?.[1];
    let text = short ?? s.glosses?.at(-1) ?? "";
    while (/\([^()]*\)/.test(text)) text = text.replace(/\([^()]*\)/g, " "); // los hay anidados
    text = text.replace(/\s+/g, " ").replace(/(^|[,;] )to (?=\w)/g, "$1").replace(/ ([,;])/g, "$1").replace(/[.:,; ]+$/, "").trim();
    if (!text || text.length > 60 || / \.\.\./.test(text) || RUDE.test(text) || /sexual|stripper/.test(text) || isLocal(s.tags) || (!short && (s.form_of || s.alt_of)) || seen.has(text) || s.tags?.some((t) => (short ? /vulgar/ : /form-of|alt-of|vulgar|slang|obsolete|archaic|dated|rare|historical/).test(t))) return [];
    seen.add(text);
    return [{ pos: POS_EN[r.pos] ?? r.pos, text }];
  }));
  const from = rows?.flatMap((r) => r.senses).flatMap((s) => s.form_of ?? s.alt_of ?? [])[0]?.word;
  // «son» es antes de «ser» que un son cubano
  const form = deep && !!from && ((await b.soon(getCounts("es")))?.get(from) ?? 0) > 1000;
  // «streaming» es la misma en los dos idiomas: se responde en inglés
  if (meanings.length && !form) return meanings[0].text.toLowerCase() === plain(word) ? undefined : { spanish: { word, meanings: meanings.slice(0, 12) }, exact: deep };
  if (!deep) return;
  const base = from ?? near?.find((m) => m.word !== word && plain(m.word) === plain(word))?.word ?? capital(word);
  return base === word ? undefined : fromSpanish(base, b, false);
}

/** Cuántas teclas las separan; cambiar dos de sitio cuenta como una. */
export const distance = (a: string, b: string) => {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
};
/** Las de esa lista que se escriben casi igual, la más usada primero. */
export function near(word: string, heard?: Counts): string[] {
  const p = plain(word), far = p.length > 5 ? 2 : 1;
  return [...(heard ?? [])].filter(([w, n]) => n > 1 && /^[\p{L}']+$/u.test(w) && Math.abs(w.length - p.length) <= far).map(([w, n]) => ({ w, n, d: distance(p, plain(w)) })).filter((x) => x.d <= far && x.w !== word).sort((x, y) => x.d - y.d || y.n - x.n).slice(0, 5).map((x) => x.w);
}
/** Palabras parecidas por cómo se escriben o cómo suenan, la más cercana primero. `common`: cuánto deben oírse, por millón. */
async function similar(word: string, b: Budget, max = 3, common = 0.5): Promise<string[]> {
  const [spelled, sound, counts] = await Promise.all([b.soon(getMuse(`sug?max=10&s=${enc(word)}`)), b.soon(getMuse(`words?sl=${enc(word)}&max=12`)), b.soon(getCounts("en"))]);
  const heard = (w: string) => counts?.get(w) ?? 0, far = Math.min(max, Math.max(1, Math.floor(word.length / 3)));
  // Datamuse no adivina «thnaks» ni «peolpe»
  return uniq([...near(word, counts), ...[...(spelled ?? []), ...(sound ?? [])].map((m) => m.word)]).map((w) => ({ w, d: distance(word, w) }))
    .filter((x) => x.w !== word && x.d <= far && !RUDE.test(x.w) && (!counts || heard(x.w) >= common)).sort((a, b) => a.d - b.d || heard(b.w) - heard(a.w)).map((x) => written(x.w)).slice(0, 5);
}

/** Las mejores locuciones que tienen significado en español. */
export async function phrases(word: string): Promise<{ list: Phrase[]; partial: boolean }> {
  const b = budget(4500), low = small(word);
  const [rows, talk, pairs, counts, spanish] = await Promise.all([b.soon(getRows(ES, word)), b.soon(getTalk(low)), within(getSentences(low), 800), b.soon(getCounts("en"), 1500), b.soon(getCounts("es"), 1500)]);
  const idioms = uniq((rows ?? []).flatMap((r) => (r.idioms ?? []).map((i) => i.word))), found: (Phrase | undefined)[] = [];
  const todo = rankExpressions(word, talk ?? [], { idioms, verb: (rows ?? []).some((r) => r.pos === "verb"), pairs: withWord(pairs ?? [], word), counts }).slice(0, 16);
  // Primero la definición española; si no hay, las traducciones de la inglesa, un par por acepción y sin las rebuscadas
  const meaning = async (en: string): Promise<string[]> => {
    if (BY_HAND[en]) return [BY_HAND[en].join(", ")];
    const own = readSpanish((await b.soon(getRows(ES, en))) ?? [], en).entries.flatMap((e) => e.senses).map((s) => s.text).filter((t) => t.length < 90);
    if (own.length) return own.slice(0, 2);
    const seen = new Set<string>(), key = (t: string) => plain(t).replace(/(?<=[aei]r)se(?= |$)/, "");
    const usual = (t: string) => t.length > 2 && !RUDE_ES.test(t) && !SPAIN.test(t) && !seen.has(key(t)) && (!spanish || t.split(" ").every((w) => spanish.has(w.toLowerCase()))) && !!seen.add(key(t));
    return ((await b.soon(getRows(EN, en))) ?? []).flatMap(groupsOf).flatMap((g) => g.words.map((w) => w.word).filter(usual).slice(0, 2).join(", ") || []).slice(0, 3);
  };
  const next = async (at: number): Promise<void> => {
    for (let i = at; i < todo.length; i += 4) {
      const es = await meaning(todo[i]);
      if (es.length) found[i] = { en: todo[i], es: uniq(es).join("; ") };
    }
  };
  await Promise.all([0, 1, 2, 3].map(next)); // cuatro a la vez
  return { list: found.filter((p) => p !== undefined), partial: b.partial };
}

// ------------------------------------------------------------- Frases sueltas

/** Lo que empieza así casi siempre es una frase hecha en el momento: si no está en la lista de locuciones, no vale la pena preguntarle al diccionario. */
const SAYS = /^(i|i'(m|ve|ll|d)|you('\w+)?|we('\w+)?|they('\w+)?|s?he('\w+)?|it('\w+)?|that's|there('s)?|this|these|those|what('\w+)?|where('\w+)?|when|why|who('\w+)?|how('\w+)?|let|let's|let me|do|does|did|is|are|am|was|were|can|could|would|will|should|have|has|my|your|his|our|their|please|thank|thanks|\w+n't)$/i;
const titled = (s: string) => s.replace(/(?<![\p{L}'-])i(?=$|[ ',.?!])/gu, "I").replace(/(?<!\.)\.$/, "");
/** Las frases guardadas que contienen esa: se buscan por su palabra menos corriente. */
async function around(text: string, counts?: Counts): Promise<Pair[]> {
  const bare = small(text).replace(/[^\p{L}\p{N}' ]+/gu, ""), rare = bare.split(" ").sort((a, b) => (counts?.get(a.toLowerCase()) ?? 0) - (counts?.get(b.toLowerCase()) ?? 0))[0];
  const re = new RegExp(`(?<![\\p{L}'])${escape(bare)}(?![\\p{L}'])`, "iu");
  return (await savedSentences(rare)).filter((p) => re.test(p.en.replace(/[’]/g, "'").replace(/[^\p{L}\p{N}' ]+/gu, "")));
}
/** Cómo la tradujo alguien, sin lo que aquí nadie dice («daos prisa», «sentate») ni repetir la misma con otros signos. */
async function translated(text: string): Promise<string[]> {
  const all = (await exact(text, "en")).filter((p) => !FAR.test(p.es) && !LOCAL.test(p.es) && (RUDE.test(text) || !RUDE_ES.test(p.es))).map((p) => asGloss(p.es, p.en));
  return all.filter((t, i) => all.findIndex((x) => exactKey(x) === exactKey(t)) === i);
}
/** Una frase que no está en el diccionario: sin red, lo que se sabe de ella por las frases guardadas. */
async function phrasePage(text: string, counts?: Counts): Promise<Result> {
  const word = titled(text), [same, more] = await Promise.all([translated(text), around(text, counts)]);
  const translations = BY_HAND[small(cleanWord(text) ?? text)] ?? same, examples = pickExamples(more, [], 6);
  const data: WordData = { word, phrase: true, audio: [], translations, spanish: [], entries: [], expressions: [], companions: [], examples, sources: same.length || examples.length ? [{ name: "Tatoeba", url: "https://tatoeba.org" }] : [] };
  return { found: true, data };
}
/** ¿Tiene página propia? undefined: no se supo a tiempo. */
async function hasPage(low: string): Promise<boolean | undefined> {
  const bare = low.replace(/^(to|an?|the) /, "");
  if (isListed(low) || isListed(bare) || BY_HAND[capital(low)]) return true;
  if (!BY_HAND[low]) {
    if (low.split(" ").length > 6 || SAYS.test(low.split(" ")[0])) return false;
    if (bare !== low && !bare.includes(" ")) return true; // «to run», «the house»
  } else if (!SAYS.test(low.split(" ")[0])) return true;
  const all = await within(Promise.all([getRows(EN, low), getRows(ES, low), getRows(EN, capital(low))]), 1000);
  return all?.some((r) => r?.length) ? true : all?.every((r) => r) ? false : undefined;
}
/** Sin el apóstrofo, como se escribe de prisa lo que se oyó: «cant», «hes», «whats». Las que son otra palabra («its», «were», «well», «ill») se quedan, salvo «its ok». */
const CLIPPED = /(?<![\p{L}'])(?:(?:ai|are|ca|could|did|does|do|had|has|have|is|must|need|should|was|were|wo|would)n(?=t)|i(?=m|ve)|(?:you|they)(?=re|ve|ll|d)|(?:it|that|there)(?=ll)|we(?=ve)|y(?=all)|(?:he|she|that|what|there|here|when|where|who|how)(?=s)|(?<=^\s*)it(?=s (?:ok|okay|fine|good|great|cool|true|late|cold|hot|raining|time|over|up|not|me|my|your|a|an|the|all|just|too|so|been|going|gonna|about|like|nothing|no)(?!\p{L})))(?=(?:t|m|re|ve|ll|all|s|d)(?![\p{L}']))/giu;
/** Lo escrito en la caja: palabra, expresión o frase corta. undefined si no es ninguna. */
export async function search(input: string | null, sure = false): Promise<Result | undefined> {
  const raw = input?.replace(/[’‘`´]/g, "'").replace(/\.{2,}/g, "…").replace(CLIPPED, "$&'").replace(/^\s*lets (?=\p{L})/iu, "let's "), text = cleanPhrase(raw) ?? raw?.match(/^\s*(\d+(?:[/:-]\d+|%))\s*$/)?.[1], word = cleanWord(raw);
  if (!text) return;
  const many = text.includes(" "), [en, es] = await Promise.all([within(getCounts("en"), 1500), within(getCounts("es"), 1500)]);
  const spanish: Result = { found: false, spanish: true, suggestions: [] };
  if (!sure && likelier(text, en ?? new Map(), es ?? new Map()) === "es" && (many || !word || es?.has(word.toLowerCase()) || !en?.has(word.toLowerCase()))) return spanish;
  if (!many) {
    // Sin las listas no se sabe si es más española: esa respuesta no se guarda una semana
    const unsure = !en || !es;
    if (!word) return { ...(await phrasePage(text, en)), partial: unsure }; // «24/7», «1st»: no están en el diccionario, pero se dicen
    const w = word.toLowerCase(), r = await lookup(word, sure);
    // «come», «red», «once»: al abrir la inglesa se avisa de lo que es en español
    if (!r.found || r.data.spanishToo || GRAMMAR.has(w) || (es?.get(w) ?? 0) < 8 || /^\p{Lu}/u.test(r.data.word)) return { ...r, partial: r.partial || unsure };
    const b = budget(1200), also = (await fromSpanish(w, b))?.spanish;
    // «times» también sería de «timar», que casi no se oye
    if (also && (also.word === w || (es?.get(also.word) ?? 0) > 5) && !also.meanings[0].text.toLowerCase().split(/\P{L}+/u).includes(w)) r.data.spanishToo = also;
    return { ...r, partial: r.partial || b.partial || unsure };
  }
  const low = word && small(word), page = low ? await hasPage(low) : false;
  if (!low || !page) return { ...(await phrasePage(text, en)), partial: page === undefined || !en || !es };
  const r = await lookup(word!, sure).catch(() => undefined);
  if (r?.found && BY_HAND[low] && r.data.word !== low) r.data = { ...r.data, word: low, us: undefined, uk: undefined, audio: [], translations: BY_HAND[low] }; // «run out of» abre la de «run out»
  else if (r?.found && !BY_HAND[r.data.word]) {
    // Primero las que dan el diccionario y quien la tradujo. De las demás, si es una frase entera («get out of here»), las de quien la tradujo entera;
    // si no, las que más salen en las frases: «so far» es «hasta ahora», no «¡qué lejos!»
    const known = r.data.translations, said = await translated(text), like = (x: string) => known.find((t) => exactKey(t) === exactKey(x)), used = usage(await around(text, en));
    const both = said.flatMap((x) => like(x) ?? []), others = known.filter((t) => !both.includes(t)), fresh = said.filter((x) => !like(x)).slice(0, 2);
    r.data.translations = [...both, ...(isSaying(r.data) || !used.any ? [...fresh, ...others] : [...others, ...fresh].sort((a, b) => used(b) - used(a)))];
  }
  return r?.found || (r && "spanish" in r) ? r : { ...(await phrasePage(text, en)), partial: !r || r.partial };
}

/** Una sola frase de hasta 9 palabras y 80 caracteres, con sus comas y números. */
export function cleanPhrase(input: string | null | undefined): string | undefined {
  const s = (input ?? "").normalize("NFC").replace(/[\u00AD\u200B-\u200D\u2060\uFEFF]/g, "").replace(/[’‘`´]/g, "'").replace(/[\s()[\]]+/g, " ").replace(/^[\s"“”«»\-–—,;:.…]+|[\s"“”«»\-–—,;:…]+$/g, "");
  return s.length <= 80 && s.split(" ").length <= 9 && /\p{L}/u.test(s) && !/[<>{}\\|^~=_*#@\n]|https?:/.test(s) ? s : undefined;
}
/** Normaliza lo que escribe la persona; undefined si no parece una palabra. */
export function cleanWord(input: string | null | undefined): string | undefined {
  const w = (input ?? "").normalize("NFC").replace(/[\u00AD\u200B-\u200D\u2060\uFEFF]/g, "").replace(/[’‘`´]/g, "'").replace(/[\u2010-\u2015]/g, "-")
    .replace(/^[\s"“”«»¿¡(\[…-]+|[\s"“”«»?!,;:…)\]-]+$/g, "").replace(/\s+/g, " ").replace(/^'(.+)'$/, "$1").replace(/^([^.]*)\.$/, "$1");
  return w.length <= 40 && /^'?\p{L}[\p{L}' .-]*$/u.test(w) ? w : undefined;
}
