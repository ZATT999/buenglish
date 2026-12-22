import type { Kind } from "./forms.ts";

/** Acepción en inglés (Wiktionary en inglés). */
export type Sense = { def: string; labels: string[]; old: boolean; formOf?: string; examples: string[]; es: string[]; children: Sense[] };
export type Entry = { pos: string; us?: string; uk?: string; forms: { label: string; word: string }[]; senses: Sense[]; synonyms: string[]; antonyms: string[] };
/** Definiciones escritas en español (Wikcionario). */
export type SpanishEntry = { pos: string; senses: { text: string; labels: string[] }[] };
export type AudioClip = { url: string; accent: "us" | "uk" | "au" | "ca" | "otro" };
export type Pair = { en: string; es: string };
export type WordData = {
  word: string;
  /** No está en el diccionario: es una frase que explica la IA. Sus `translations` son las de una frase real idéntica, si la hay. */
  phrase?: true;
  /** AFI con barras: «/ɹʌn/» */
  us?: string;
  uk?: string;
  /** Grabaciones humanas, la mejor primero. */
  audio: AudioClip[];
  /** Apariciones por millón de palabras. */
  frequency?: number;
  /** Si es una forma derivada: «ran» → { word: "run", relation: "pasado simple" }. */
  lemma?: { word: string; relation: string };
  /** Traducciones cortas, la más útil primero. */
  translations: string[];
  /** Se escribe igual pero suena distinto y significa otra cosa: «content», contento. Sus traducciones también están en `translations`, al final. */
  twin?: { us: string; uk: string; audio: AudioClip[]; translations: string[] };
  /** Lo escrito también es una palabra española: «resume», de «resumir». */
  spanishToo?: SpanishHit;
  spanish: SpanishEntry[];
  entries: Entry[];
  /** «runs», «ran», «running»: para qué sirve cada una y una frase real donde se ve. */
  forms?: { word: string; uses: { kind: Kind; example?: Pair }[] }[];
  /** Locuciones y phrasal verbs que la contienen, sin traducir («run out»). */
  expressions: string[];
  /** Palabras que suelen ir juntas («final decision»). */
  companions: string[];
  /** Frases reales con su traducción humana. */
  examples: Pair[];
  sources: { name: string; url: string }[];
};
export type SpanishHit = { word: string; meanings: { pos: string; text: string }[] };
/** GET /api/word?w= . `spanish`: lo escrito está en español y le toca la otra página. */
export type WordResponse = { found: true; data: WordData } | { found: false; spanish?: true; suggestions: string[] };

export type Register = "neutro" | "formal" | "informal" | "jerga" | "vulgar" | "técnico";
/** Una manera de decir en inglés algo que se buscó en español. */
export type Way = {
  /** Una sola opción: «hot» y «sexy» son dos. */
  en: string;
  /** En qué caso se dice así, en pocas palabras: «De buena calidad», «Al empezar a hablar» */
  when_es: string;
  /** A qué se refiere y qué la distingue de las otras. Puede venir vacía. */
  note_es: string;
  register: Register;
  examples: Pair[];
};
/** Lo que se sabe sin IA de una palabra o frase en español. */
export type SpanishData = {
  /** Bien escrita: «cómo estás» aunque se haya buscado «como estas» */
  word: string;
  phrase?: true;
  /** «buenas» → «bueno» */
  lemma?: { word: string; relation: string };
  /** Qué significa en español. */
  meanings: SpanishEntry[];
  /** Cómo se dice en inglés según el diccionario. */
  ways: Way[];
  /** Una inglesa igual o parecida que significa otra cosa: «red», rojo; «exit», salida, para «éxito». */
  english?: { word: string; translations: string[] };
  /** Frases reales que la llevan. */
  examples: Pair[];
  sources: { name: string; url: string }[];
};
/** GET /api/es?w= */
export type SpanishResponse = { found: true; data: SpanishData } | { found: false; suggestions: string[] };
/** GET /api/ai?es= : lo que explica la IA de una palabra o frase en español. */
export type AiSpanish = {
  /** Qué significa en español, en una o dos frases. */
  means_es: string;
  ways: Way[];
  /** Frases hechas con ella y cómo se dicen de verdad en inglés: «buenos días» → «good morning» */
  phrases: { es: string; en: string; note_es: string }[];
};
/** GET /api/suggest?s= */
export type Suggestion = { w: string; es?: true };
/** GET /api/phrases?w= : las locuciones que tienen significado en español. */
export type Phrase = { en: string; es: string };

/** Una palabra dentro de un texto, con su pronunciación en esa frase. */
export type SaidWord = {
  /** Como está escrita, con sus signos: «meeting,» */
  text: string;
  /** Limpia, para buscarla. Vacía si no es una palabra. */
  word: string;
  /** AFI sin barras: «ˈmiːɾɪŋ» */
  ipa: string;
  /** Escritura aproximada: «MII-ring» */
  say: string;
};
export type SaidSentence = { text: string; words: SaidWord[] };

/** Lo que explica la IA de un texto, frase por frase. Los campos vacíos no se muestran. */
export type TextAnalysis = {
  /** true si la persona escribió en español: `en` trae entonces la versión en inglés. */
  from_spanish: boolean;
  /** Qué dice el texto y con qué tono, en una o dos frases. */
  summary_es: string;
  sentences: {
    en: string;
    es: string;
    /** Qué quiere decir aquí, cuando la traducción no basta. */
    meaning_es: string;
    /** La estructura gramatical que conviene notar. */
    grammar_es: string;
    /** Cómo se oye de corrido: «whatcha gonna do». */
    connected: string;
    others: { en: string; note_es: string }[];
    pieces: { en: string; es: string; note_es: string }[];
    /** Si el inglés original tenía un error: la versión correcta y por qué. */
    fix: { en: string; why_es: string };
  }[];
};

export type Verdict = "bien" | "regular" | "mal";
export type SoundScore = { ipa: string; es: string; verdict: Verdict; /** AFI de lo que se oyó en su lugar; vacío si no sonó. */ heard?: string; hint?: string };
export type WordScore = { index: number; verdict: Verdict | "omitida"; sounds: SoundScore[]; start: number; end: number; tip?: string };
export type Score = { words: WordScore[]; /** 0 a 100 */ overall: number };
