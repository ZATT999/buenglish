/** Acepción en inglés (Wiktionary en inglés). */
export type Sense = { def: string; labels: string[]; old: boolean; formOf?: string; examples: string[]; es: string[]; children: Sense[] };
export type Entry = { pos: string; us?: string; uk?: string; forms: { label: string; word: string }[]; senses: Sense[]; synonyms: string[]; antonyms: string[] };
/** Definiciones escritas en español (Wikcionario). */
export type SpanishEntry = { pos: string; senses: { text: string; labels: string[] }[] };
export type AudioClip = { url: string; accent: "us" | "uk" | "au" | "ca" | "otro" };
export type Pair = { en: string; es: string };
export type WordData = {
  word: string;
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
  /** Locuciones y phrasal verbs que la contienen, sin traducir («run out»). */
  expressions: string[];
  /** Palabras que suelen ir juntas («final decision»). */
  companions: string[];
  /** Frases reales con su traducción humana. */
  examples: Pair[];
  sources: { name: string; url: string }[];
};
export type SpanishHit = { word: string; meanings: { pos: string; text: string }[] };
/** GET /api/word?w= */
export type WordResponse = { found: true; data: WordData } | { found: false; spanish?: SpanishHit; suggestions: string[] };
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
