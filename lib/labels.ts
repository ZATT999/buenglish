import type { WordData } from "./types.ts";

/** «constructor» también es una palabra inglesa: sin prototipo, una tabla de palabras no la confunde con lo suyo. */
export const table = <T>(t: Record<string, T>): Record<string, T> => Object.setPrototypeOf(t, null);

export const POS_ES: Record<string, string> = {
  noun: "sustantivo", verb: "verbo", adjective: "adjetivo", adverb: "adverbio", preposition: "preposición", postposition: "posposición", conjunction: "conjunción",
  pronoun: "pronombre", interjection: "interjección", determiner: "determinante", article: "artículo", numeral: "numeral", number: "número",
  phrase: "frase", proverb: "proverbio", prefix: "prefijo", suffix: "sufijo", affix: "afijo", interfix: "interfijo", "proper noun": "nombre propio", name: "nombre propio",
  particle: "partícula", contraction: "contracción", abbreviation: "abreviatura", symbol: "símbolo", letter: "letra", character: "letra", punctuation: "signo de puntuación",
  "prepositional phrase": "frase preposicional", "preposition phrase": "frase preposicional", "adverb phrase": "frase adverbial", "adverbial phrase": "frase adverbial",
};
const LABEL_ES: Record<string, string> = {
  transitive: "con objeto directo", intransitive: "sin objeto directo", ditransitive: "con dos objetos", countable: "contable", uncountable: "incontable", ergative: "con o sin objeto",
  reflexive: "reflexivo", copulative: "verbo de estado", auxiliary: "auxiliar", modal: "modal", impersonal: "impersonal", imperative: "en imperativo", passive: "en pasiva", interrogative: "en preguntas", relative: "relativo",
  plural: "plural", singular: "singular", "in the plural": "en plural", "in plural": "en plural", "plural only": "solo en plural", "in the singular": "en singular", collective: "colectivo", "in the negative": "en negativo", "in combination": "en compuestos",
  comparable: "comparable", "not comparable": "sin comparativo", attributive: "delante del sustantivo", "before the noun": "delante del sustantivo", postpositive: "detrás del sustantivo", "followed by an adjective": "seguido de un adjetivo", "with another verb": "con otro verbo", "in continuous tenses": "en tiempos continuos",
  "with infinitive": "con infinitivo", "with bare infinitive": "con infinitivo sin «to»", "with to-infinitive": "con infinitivo con «to»", 'with "the"': "con «the»", "with the": "con «the»", "with definite article": "con «the»", "of a person": "de una persona", "of people": "de personas",
  informal: "informal", colloquial: "coloquial", slang: "jerga", "military slang": "jerga militar", vulgar: "vulgar", offensive: "ofensivo", derogatory: "despectivo", pejorative: "despectivo", formal: "formal", literary: "literario", poetic: "poético", humorous: "humorístico", jocular: "humorístico",
  ironic: "irónico", sarcastic: "sarcástico", euphemistic: "eufemismo", childish: "infantil", endearing: "cariñoso", slur: "insulto", idiomatic: "expresión fija", figuratively: "figurado", figurative: "figurado", metaphorically: "figurado", literally: "literal", literal: "literal",
  hyperbolic: "exagerando", metonymic: "por extensión", metonymically: "por extensión", "by extension": "por extensión", broadly: "en sentido amplio", loosely: "en sentido amplio", strictly: "en sentido estricto",
  archaic: "arcaico", obsolete: "en desuso", dated: "anticuado", historical: "histórico", rare: "poco común", uncommon: "poco común", nonstandard: "no estándar", proscribed: "considerado incorrecto", dialectal: "dialectal", dialect: "dialectal", dialects: "dialectal", regional: "regional",
  us: "EE. UU.", uk: "Reino Unido", british: "Reino Unido", england: "Inglaterra", "northern england": "norte de Inglaterra", australia: "Australia", australian: "Australia", canada: "Canadá", canadian: "Canadá", ireland: "Irlanda", scotland: "Escocia", wales: "Gales", "new zealand": "Nueva Zelanda",
  "south africa": "Sudáfrica", india: "India", philippines: "Filipinas", singapore: "Singapur", "north america": "Norteamérica", commonwealth: "países de la Commonwealth", "southern us": "sur de EE. UU.", "midwestern us": "medio oeste de EE. UU.", "african-american vernacular": "inglés afroamericano",
  "text messaging": "chat y mensajes", internet: "internet", lgbtq: "comunidad LGBTQ", "cockney rhyming slang": "jerga rimada de Londres", "rhyming slang": "jerga rimada",
  law: "derecho", legal: "derecho", "law enforcement": "policía", crime: "delincuencia", politics: "política", government: "gobierno", military: "militar", heraldry: "heráldica", firearms: "armas",
  medicine: "medicina", pharmacology: "farmacología", pharmacy: "farmacia", anatomy: "anatomía", physiology: "fisiología", pathology: "patología", surgery: "cirugía", psychology: "psicología", psychiatry: "psiquiatría", dentistry: "odontología",
  computing: "informática", "computer science": "informática", informatics: "informática", "information technology": "informática", programming: "programación", software: "software", "data management": "bases de datos", networking: "redes", "graphical user interface": "interfaces", telecommunications: "telecomunicaciones", telephony: "telefonía",
  business: "negocios", commerce: "comercio", marketing: "mercadeo", finance: "finanzas", banking: "banca", accounting: "contabilidad", economics: "economía", sales: "ventas", retail: "comercio", manufacturing: "fabricación", insurance: "seguros",
  mathematics: "matemáticas", math: "matemáticas", arithmetic: "aritmética", algebra: "álgebra", geometry: "geometría", statistics: "estadística", logic: "lógica", "set theory": "teoría de conjuntos", physics: "física", mechanics: "mecánica", chemistry: "química", "organic chemistry": "química", biochemistry: "bioquímica",
  biology: "biología", genetics: "genética", ecology: "ecología", botany: "botánica", zoology: "zoología", ornithology: "aves", birdwatching: "observación de aves", entomology: "insectos", geology: "geología", geography: "geografía", hydrology: "hidrología", mineralogy: "minerales", meteorology: "meteorología", weather: "el clima", "of weather": "del clima", astronomy: "astronomía", astrology: "astrología",
  engineering: "ingeniería", "civil engineering": "ingeniería civil", electronics: "electrónica", electricity: "electricidad", "electrical engineering": "electricidad", construction: "construcción", architecture: "arquitectura", carpentry: "carpintería", masonry: "albañilería", metallurgy: "metalurgia", mining: "minería", textiles: "textiles", sewing: "costura", knitting: "tejido", surveying: "topografía",
  aviation: "aviación", aeronautics: "aviación", nautical: "náutica", sailing: "navegación", "rail transport": "trenes", railways: "trenes", transport: "transporte", automotive: "autos", travel: "viajes", agriculture: "agricultura", farming: "agricultura", horticulture: "jardinería", gardening: "jardinería", fishing: "pesca", hunting: "caza", archery: "tiro con arco", equestrianism: "equitación",
  cooking: "cocina", food: "comida", beverages: "bebidas", baking: "panadería", fashion: "moda", clothing: "ropa", music: "música", dance: "baile", theater: "teatro", theatre: "teatro", acting: "actuación", film: "cine", television: "televisión", broadcasting: "radio y televisión", radio: "radio", journalism: "periodismo", photography: "fotografía", printing: "imprenta", publishing: "edición", typography: "tipografía", art: "arte", painting: "pintura", literature: "literatura", comics: "cómics", entertainment: "espectáculos",
  sports: "deportes", "ball games": "juegos de pelota", baseball: "béisbol", basketball: "baloncesto", volleyball: "voleibol", tennis: "tenis", cricket: "críquet", golf: "golf", soccer: "fútbol", "american football": "fútbol americano", rugby: "rugby", hockey: "hockey", "ice hockey": "hockey sobre hielo", boxing: "boxeo", wrestling: "lucha", "martial arts": "artes marciales", swimming: "natación", athletics: "atletismo", cycling: "ciclismo", skiing: "esquí", skating: "patinaje", rowing: "remo", bowling: "bolos", snooker: "billar", billiards: "billar", pool: "billar", climbing: "escalada", "horse racing": "carreras de caballos",
  games: "juegos", "board games": "juegos de mesa", "card games": "juegos de cartas", "video games": "videojuegos", "roleplaying games": "juegos de rol", chess: "ajedrez", poker: "póquer", bridge: "bridge", gambling: "apuestas", backgammon: "backgammon", dominoes: "dominó",
  grammar: "gramática", linguistics: "lingüística", phonetics: "fonética", rhetoric: "retórica", education: "educación", philosophy: "filosofía", metaphysics: "filosofía", religion: "religión", religious: "religión", christianity: "cristianismo", biblical: "Biblia", judaism: "judaísmo", islam: "islam", mythology: "mitología", alchemy: "alquimia", tarot: "tarot", sciences: "ciencias", science: "ciencias", sex: "sexo", sexuality: "sexo", drugs: "drogas",
  chiefly: "sobre todo", usually: "normalmente", often: "a menudo", sometimes: "a veces",
  degree: "de grado", manner: "de modo", "sentence adverb": "modifica toda la frase", stative: "de estado", "usually present participle": "normalmente en -ing", gerund: "en -ing", subjunctive: "subjuntivo", diminutive: "diminutivo", "in the vocative": "para llamar a alguien", "used in the vocative": "para llamar a alguien", "in greetings": "en saludos", "of time": "del tiempo", "of animals": "de animales", "of horses": "de caballos",
  "obsolete outside dialects": "solo en dialectos", "otherwise archaic": "arcaico en lo demás", caribbean: "Caribe", jamaica: "Jamaica", "social media": "redes sociales", "computer graphics": "informática", "machine learning": "informática", "graph theory": "matemáticas", phonology: "fonética", drama: "teatro", cinematography: "cine", "fine arts": "arte", sculpture: "escultura", jewelry: "joyería", weightlifting: "pesas", metalworking: "metalurgia",
};
const QUALIFIER: Record<string, string> = {
  chiefly: "sobre todo", mainly: "sobre todo", mostly: "sobre todo", especially: "sobre todo", particularly: "sobre todo", usually: "normalmente", typically: "normalmente", generally: "normalmente", commonly: "normalmente", often: "a menudo", frequently: "a menudo",
  sometimes: "a veces", occasionally: "a veces", now: "hoy", originally: "en su origen", also: "también", only: "solo", rather: "algo", somewhat: "algo", mildly: "algo", possibly: "quizá", very: "muy", "less commonly": "a veces", "less common in": "menos común en",
};
const QUALIFIED = new RegExp(`^(${Object.keys(QUALIFIER).join("|")}) (.+)$`);
function find(k: string): string | undefined {
  if (LABEL_ES[k]) return LABEL_ES[k];
  const q = k.match(QUALIFIED), rest = q && find(q[2]);
  if (rest) return `${QUALIFIER[q[1]]} ${rest}`;
  const two = k.match(/^(.+?)(?: or | and |\/)(.+)$/), a = two && find(two[1]), b = two && find(two[2]);
  if (a && b) return a === b ? a : `${a} o ${b}`;
  const local = k.match(/^(.+) (slang|dialectal|dialects?)$/), of = local && find(local[1]);
  if (of) return `${local[2] === "slang" ? "jerga" : "dialectal"} de ${of}`.replace("de Reino", "del Reino");
  // «followed by of», «with "to"», «usually used with for»
  const word = k.match(/^(usually |often )?(?:used )?(followed by|with) ["'‘“]?([a-z]+)["'’”]?$/);
  return word ? `${word[1] ? QUALIFIER[word[1].trim()] + " " : ""}${word[2] === "with" ? "con" : "seguido de"} «${word[3]}»` : undefined;
}
/** Traduce una etiqueta; si no la conoce, la devuelve tal cual. */
export const labelEs = (l: string) => find(l.toLowerCase()) ?? l;
export const posEs = (p: string) => POS_ES[p.toLowerCase()] ?? p;
/** La traducción de una frase, como las demás: en minúscula y sin punto. Un nombre se escribe igual en los dos idiomas y se queda como está: «Peter ama a Jane». */
export function asGloss(es: string, en: string): string {
  const t = es.replace(/(?<![.\p{Lu}])\.$/u, ""), first = t.match(/\p{L}+/u)?.[0] ?? "";
  // «No hay problema» y «No problem» también empiezan igual
  const name = first === "Dios" || /^\p{Lu}{2}/u.test(first) /* «OK», «EE. UU.» */ || (first.length > 2 && /^\p{Lu}/u.test(first) && en.split(/[^\p{L}]+/u).includes(first));
  return name ? t : t.replace(first, first.charAt(0).toLowerCase() + first.slice(1)).replace(/^¡([^!]*)!$/, "$1");
}
/** «How are you», «no problem»: está en el diccionario, pero es algo que se dice entero, no una palabra como «give up». Lleva lo mismo que cualquier frase. */
export const isSaying = (d: WordData) => d.word.includes(" ") && (d.phrase === true || d.entries.some((e, i) => (!i || d.entries[0].pos !== "verb") && /^(phrase|interjection|proverb)$/.test(e.pos)));
// «historical» no cuenta: «knight» habla del pasado, pero la palabra se usa hoy
const OLD = /\b(archaic|obsolete|dated)\b/i;
export const isOld = (s: string) => OLD.test(s);

const SAME: Record<string, string[]> = {
  ambitransitive: ["transitive", "intransitive"], "auxiliary verb": ["auxiliary"], "dated slang": ["dated", "slang"], "vulgar slang": ["vulgar", "slang"], "archaic slang": ["archaic", "slang"], formally: ["formal"], of: [],
  "etc.": [], heading: [], physical: [], defective: [], catenative: [], conjunctive: [], personal: [], originally: [], "in particular": [], especially: [], "less commonly": [],
};
/** Separa «(transitive, slang) To do…» en etiquetas y definición. */
export function splitLabels(def: string): { labels: string[]; text: string } {
  const m = def.match(/^\(((?:[^()]|\([^()]*\)){2,200})\)\s+(\S[\s\S]*)$/);
  if (!m) return { labels: [], text: def };
  // «with verbs such as give, get, or fetch» es una sola nota, no cuatro etiquetas
  const parts = /such as|\bsee\b|as in/.test(m[1]) ? [m[1]] : m[1].split(/[,;]/).flatMap((s) => {
    const p = s.trim().replace(/^(or|and) /, "");
    const pair = p.split(/ or | and /);
    return pair.length === 2 && pair.every((x) => LABEL_ES[x.toLowerCase()]) ? pair : (SAME[p.toLowerCase()] ?? [p]);
  });
  // «billiards, snooker»: en español las dos son «billar»
  let labels = [...new Map(parts.filter((l) => l && l.length <= 45).map((l) => [labelEs(l), l])).values()];
  if (labels.includes("countable") && labels.includes("uncountable")) labels = labels.filter((l) => !/^(un)?countable$/.test(l));
  return { labels, text: m[2] };
}

// ------------------------------------------------ Formas de otras palabras
export type Lemma = { word: string; relation: string };
export const relationOf = (s: string): string | undefined =>
  /misspelling|incorrect|error|obsolete (spelling|form)/i.test(s) ? "escritura incorrecta" // «beautifull» se escribía así hace siglos: hoy es un error
  : /past.*past participle|pasado simple.*participio/i.test(s) ? "pasado y participio"
  : /persona.*pasado|past.*person|person.*past/i.test(s) ? "pasado simple"
  : /present participle|gerund|participio presente/i.test(s) ? "forma en -ing"
  : /(primera|segunda) persona|first-person|second-person|plural (simple )?present/i.test(s) ? "presente"
  : /participle|participio/i.test(s) ? "participio"
  : /third-person|tercera persona/i.test(s) ? "tercera persona del singular"
  : /\bpast\b|pasado|pretérito/i.test(s) ? "pasado simple"
  : /plural/i.test(s) ? "plural"
  : /comparativ/i.test(s) ? "comparativo"
  : /superlativ/i.test(s) ? "superlativo"
  : /spelling|form\b|grafía|forma|variante/i.test(s) ? "variante"
  : undefined;

// Delante de «of» solo valen términos gramaticales: «A form of government» no es una forma de «government»
const TERM = "simple|past|present|tense|participle|gerund|plural|singular|(?:first|second|third)-person|indicative|subjunctive|imperative|comparative|superlative|degree|form|spelling|misspelling|letter-case|alternative|obsolete|archaic|dated|rare|nonstandard|informal|standard|british|american|early|modern|eye|dialect|pronunciation|deliberate|common|and|or";
const FORM_OF = new RegExp(`^((?:(?:${TERM})[ ,/]+)*(?:past|present|tense|participle|gerund|plural|singular|indicative|degree|form|spelling|misspelling)) of (.+)$`, "i");
/** «simple past of run» → run, «pasado simple». */
export function formOf(text: string): Lemma | undefined {
  const m = text.match(FORM_OF);
  if (!m || /^form$/i.test(m[1])) return;
  const relation = relationOf(m[1]);
  // «present participle of run and…», pero «alternative spelling of rock and roll»
  const word = (relation === "variante" ? m[2] : m[2].replace(/ and .*/, "")).match(/^[A-Za-z][A-Za-z'’ .-]*?(?=\s*(?:[:;,(“]|\.(?:\s|$)|$))/)?.[0].replace(/’/g, "'");
  return word && relation && (/^(variante|escritura incorrecta)$/.test(relation) || !/^(an?|the) /.test(word)) ? { word, relation } : undefined;
}

/** «stop» → «stopped», «try» → «tried». «feed» → «fed» no lo es, aunque acabe en -ed. */
export const regularPast = (verb: string, past: string) => new RegExp(`^${verb.replace(/[ey]$/, "")}\\w{0,2}ed$`).test(past);

export function frequencyBand(f?: number): { es: string; level: number } | undefined {
  if (f === undefined) return undefined;
  if (f >= 100) return { es: "Muy común: la oirás todos los días", level: 4 };
  if (f >= 15) return { es: "Común: conviene saberla", level: 3 };
  if (f >= 2) return { es: "Poco común: la oirás de vez en cuando", level: 2 };
  return { es: "Rara: con reconocerla basta", level: 1 };
}
