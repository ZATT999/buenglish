import type { Entry, WordData } from "./types.ts";
import { formOf, posEs, regularPast, table } from "./labels.ts";
import { respell, soundsOf } from "./pronunciation.ts";

export const FALSE_FRIENDS: Record<string, [parece: string, significa: string, correcta: string]> = table({
  actually: ["actualmente", "en realidad", "currently"], actual: ["actual", "real, verdadero", "current"], assist: ["asistir (ir a)", "ayudar", "attend"],
  attend: ["atender", "asistir a", "help / serve"], embarrassed: ["embarazada", "avergonzado", "pregnant"], library: ["librería", "biblioteca", "bookstore"],
  realize: ["realizar", "darse cuenta", "carry out"], carpet: ["carpeta", "alfombra", "folder"], exit: ["éxito", "salida", "success"], success: ["suceso", "éxito", "event"],
  sensible: ["sensible", "sensato", "sensitive"], sensitive: ["sensitivo", "sensible", "sensory"], constipated: ["constipado", "estreñido", "having a cold"],
  parents: ["parientes", "padres", "relatives"], pretend: ["pretender", "fingir", "intend"], argument: ["argumento (de una historia)", "discusión (también argumento)", "plot"],
  lecture: ["lectura", "conferencia, clase", "reading"], fabric: ["fábrica", "tela", "factory"], support: ["soportar", "apoyar", "stand / bear"], record: ["recordar", "grabar, registrar", "remember"],
  introduce: ["introducir (meter)", "presentar", "insert"], molest: ["molestar", "abusar sexualmente", "bother"], soap: ["sopa", "jabón", "soup"], rope: ["ropa", "cuerda", "clothes"],
  large: ["largo", "grande", "long"], bizarre: ["bizarro (valiente)", "extraño", "brave"], casualty: ["casualidad", "víctima, baja", "coincidence"], college: ["colegio", "universidad", "school"],
  compromise: ["compromiso", "acuerdo en que ambos ceden", "commitment"], deception: ["decepción", "engaño", "disappointment"], disgust: ["disgusto", "asco", "annoyance / upset"],
  discuss: ["discutir (pelear)", "hablar sobre", "argue"], eventually: ["eventualmente", "al final, con el tiempo", "occasionally"], idiom: ["idioma", "modismo", "language"],
  notice: ["noticia", "aviso; notar", "news"], policy: ["policía", "política (norma)", "police"], quiet: ["quieto", "callado, silencioso", "still"], recipient: ["recipiente", "destinatario", "container"],
  resume: ["resumir", "reanudar", "summarize"], ultimately: ["últimamente", "en última instancia", "lately"], vase: ["vaso", "florero", "glass"], career: ["carrera (de correr)", "trayectoria profesional", "race"],
  contest: ["contestar", "concurso", "answer"], mayor: ["mayor", "alcalde", "older"], nude: ["nudo", "desnudo", "knot"], dinner: ["dinero", "cena", "money"], tuna: ["tuna (fruta)", "atún", "prickly pear"],
  relevant: ["relevante (importante)", "pertinente al tema", "important"], advice: ["aviso", "consejo", "notice"], once: ["once (11)", "una vez", "eleven"], pie: ["pie", "pastel, tarta", "foot"],
  billion: ["billón", "mil millones", "trillion"], educated: ["educado (cortés)", "culto, con estudios", "polite"], excited: ["excitado", "emocionado", "aroused"], fault: ["falta (ausencia)", "culpa, defecto", "lack / absence"],
  luxury: ["lujuria", "lujo", "lust"], ordinary: ["ordinario (grosero)", "común, corriente", "rude / vulgar"], reunion: ["reunión (de trabajo)", "reencuentro", "meeting"], stranger: ["extranjero", "desconocido", "foreigner"],
  terrific: ["terrorífico", "genial", "terrifying"], topic: ["tópico (cliché)", "tema", "cliché"], costume: ["costumbre", "disfraz", "custom"], parade: ["parada", "desfile", "stop"], physician: ["físico", "médico", "physicist"],
  preservative: ["preservativo", "conservante", "condom"], sane: ["sano", "cuerdo", "healthy"], signature: ["asignatura", "firma", "subject"], target: ["tarjeta", "objetivo", "card"], ultimate: ["último", "máximo, definitivo", "last"],
  remove: ["remover (revolver)", "quitar", "stir"], assume: ["asumir (una responsabilidad)", "suponer", "take on"], carbon: ["carbón", "carbono", "coal"], eventual: ["eventual", "final, definitivo", "temporary / occasional"], injury: ["injuria", "lesión", "insult / slander"], son: ["son", "hijo", "are"], conductor: ["conductor", "director de orquesta", "driver"], retire: ["retirar", "jubilarse", "withdraw"],
});
/** Se cuentan en español, pero no en inglés; con la manera de contar una. */
export const MASS: Record<string, string> = table({
  advice: "a piece of advice", information: "a piece of information", furniture: "a piece of furniture", luggage: "a piece of luggage", baggage: "a piece of baggage", equipment: "a piece of equipment", evidence: "a piece of evidence", research: "a piece of research",
  software: "a piece of software", jewelry: "a piece of jewelry", gossip: "a piece of gossip", bread: "a slice of bread", toast: "a slice of toast", homework: "", knowledge: "", progress: "", traffic: "", permission: "", housing: "",
});
/** Lo que significan con minúscula y con mayúscula. */
export const TWO_CASES: Record<string, [string, string]> = table({ polish: ["pulir", "polaco"], march: ["marchar", "marzo"], may: ["puede que", "mayo"], august: ["augusto", "agosto"], china: ["porcelana", "China"], turkey: ["pavo", "Turquía"], us: ["nosotros", "Estados Unidos"] });
const LONG: Record<string, string> = table({ "'m": "am", "'re": "are", "'ve": "have", "'ll": "will", "won't": "will not", "can't": "cannot", "shan't": "shall not", "ain't": "am not / is not / are not", "let's": "let us", "y'all": "you all", "c'mon": "come on", gonna: "going to", wanna: "want to", gotta: "have got to", gimme: "give me", lemme: "let me", dunno: "don't know", kinda: "kind of", "'cause": "because" });

const V = "ɪiʊuɛeəɜɝɚæʌɑɒɔao";
/** Cómo se escribe, qué letra calla y qué se ve en el AFI cuando de verdad calla. */
const MUTE: [RegExp, string, RegExp][] = [
  [/^kn/, "k", /^n/], [/^wr/, "w", /^ɹ/], [/^gn/, "g", /^n/], [/gn$/, "g", /n$/], [/^p[sn]/, "p", /^[sn]/], [/^wh/, "w", /^h/], [/^h/, "h", new RegExp(`^[${V}]`)], [/mb$/, "b", /m$/], [/mn$/, "n", /m$/], [/bt/, "b", /^[^b]*$/],
  [/l[kfmvd]/, "l", /^[^l]*$/], [/st(en|le|m)|ften/, "t", /^[^t]*$/], [/gh/, "gh", /^(?!.*(ɡ|ft|.f$))/], [/^(is|ais)l/, "s", /^[^sz]*$/], [/^(sword|answer|two)/, "w", /^[^w]*$/], [/pt$|pb/, "p", /^[^p]*$/], [/scle/, "c", /^[^k]*$/], [/^gua|^buil/, "u", /^.[^wj]/],
];
const PHRASAL = /^(up|out|off|down|in|on|over|away|back|around|through|along|into|for|to|with|after|by|across|apart|together|forward|aside)$/;
/** Lo que ninguna regla deduce. */
const BY_WORD: Record<string, Tip> = table({
  the: { title: "Dos sonidos", body: "Antes de consonante suena «dha»: «the car». Antes de vocal suena «dhi»: «the apple»." },
  a: { title: "«a» o «an»", body: "Antes de un sonido de vocal se dice «an»: «an apple», «an hour». Manda el sonido, no la letra: «a university»." },
  people: { title: "Va en plural", body: "En español «la gente es»; en inglés se dice «people are», no «people is»." },
  police: { title: "Va en plural", body: "En español «la policía es»; en inglés se dice «the police are», no «the police is»." },
  news: { title: "Parece plural, pero va en singular", body: "Se dice «the news is good». Una sola noticia se dice «a piece of news»." },
  lie: { title: "Son dos verbos", body: "«Mentir» es regular: lie → lied → lied. «Estar acostado» no: lie → lay → lain." },
  get: { title: "Verbo irregular", body: "Apréndelo como un trío: get → got → gotten. En el Reino Unido el tercero también es «got»." },
  hang: { title: "Verbo irregular", body: "Apréndelo como un trío: hang → hung → hung. Solo para «ahorcar» se usa «hanged»." },
  "look forward to": { title: "Detrás va -ing", body: "Se dice «I look forward to seeing you», no «to see you»." },
  "used to": { title: "Dos usos", body: "«I used to smoke» es «yo fumaba». En cambio, «I'm used to it» es «estoy acostumbrado»." },
});
// De estas sí conviene saber que son además pasado: «lay» de «lie», «ground» de «grind»
const COMMON = /^(lie|wind|rise|bear|bite|dive|grind|ring|bind|feed|shoot|speak|steal|tear|wear|leave|find|see|sew|saw|build|meet|train|paint|draw|open|end|begin|park|shop|wed|drink|eat|cook|swim|hear|understand|mean|medium|leaf|life|live)$/;
const SPOKEN: Record<string, string> = { "pasado simple": "el pasado", "pasado y participio": "el pasado y el participio", participio: "el participio", plural: "el plural", "forma en -ing": "la forma en -ing", "tercera persona del singular": "la tercera persona" };

export type Tip = { title: string; body: string };

/** «En «wanted»…»: cómo suena la terminación -ed según el sonido anterior. */
const ending = (before: string) => (/^[td]$/.test(before) ? "«id», como sílaba aparte" : /^(p|k|f|s|ʃ|tʃ|θ)$/.test(before) ? "«t», sin añadir una sílaba" : "«d», sin añadir una sílaba");

export function buildTips(d: WordData): Tip[] {
  const tips: Tip[] = [];
  const add = (title: string, body: string) => tips.push({ title, body });
  const w = d.word.toLowerCase(), ipa = d.us ?? d.uk ?? "", sounds = soundsOf(ipa), one = !/[ -]/.test(w);
  // Solo cuentan los usos de verdad: el diccionario grande tiene «to hello»
  const kinds = d.spanish.length ? d.spanish.map((e) => e.pos.split(" ")[0]) : d.entries.slice(0, 2).map((e) => posEs(e.pos));
  const real = (pos: string) => kinds.includes(posEs(pos)) || d.entries[0]?.pos === pos;
  // En qué puesto de las traducciones asoma cada categoría: «run» es «correr» (0) y «carrera» (3); «give», solo «dar»
  const rank = (pos: string) => d.translations.findIndex((t) => !/ /.test(t) && (d.spanish.some((e) => e.pos === posEs(pos) && e.senses.some((s) => s.text.split(/[,;/] ?| o | u | y /).includes(t))) || d.entries.some((e) => e.pos === pos && e.senses.some((s) => s.es.includes(t)))));
  const within = (pos: string, top: number) => rank(pos) >= 0 && rank(pos) < top;
  const verb = real("verb") && !d.lemma && (d.entries[0]?.pos === "verb" || within("verb", 5)) ? d.entries.find((e) => e.pos === "verb") : undefined;

  const ff = FALSE_FRIENDS[w];
  if (ff) add("Falso amigo", `Se parece a «${ff[0]}», pero significa «${ff[1]}». Para lo otro se dice «${ff[2]}».`);

  const two = TWO_CASES[w], big = w === "us" ? "US" : w[0].toUpperCase() + w.slice(1);
  if (two) add("La mayúscula cambia el significado", d.word === w ? `Con mayúscula, «${big}» ${two[1] === big ? "es el país" : `significa «${two[1]}»`}.` : `Con minúscula, «${w}» significa «${two[0]}».`);
  else if (/^\p{Lu}\p{Ll}/u.test(d.word) && /^\p{Ll}/u.test(d.translations[0] ?? "")) add("Siempre con mayúscula", `En inglés «${d.word}» se escribe siempre así, aunque en español «${d.translations[0]}» vaya en minúscula.`);

  if (/^(can|could|may|might|must|shall|should|will|would)$/.test(w)) add("Verbo modal", `Detrás va el verbo solo, sin «to»: «I ${w} go». Y no lleva -s con «he» ni con «she».`);
  const mine = BY_WORD[w === "an" ? "a" : w];
  if (mine) tips.push(mine);

  const cut = w.match(/'(m|re|ve|ll)$/)?.[0], stem = w.replace(/'\w+$/, "");
  const long = LONG[w] ?? (cut ? `${stem} ${LONG[cut]}` : /n't$/.test(w) ? `${w.slice(0, -3)} not` : /'(s|d)$/.test(w) && d.entries.some((e) => /contraction|verb/.test(e.pos)) ? `${stem} ${w.endsWith("s") ? "is" : "would"}` : undefined);
  if (long) {
    const say = long.replace(/^i /, "I ");
    const also = /'s$/.test(w) && w !== "let's" ? ` Antes de un participio se dice «${stem} has».` : /'d$/.test(w) ? ` Antes de un participio se dice «${stem.replace(/^i$/, "I")} had».` : "";
    add("Forma larga", `Completa se dice «${say}».${also} ${/'/.test(w) ? "Al hablar casi siempre se usa la corta." : "Es como suena al hablar rápido; no la uses en un texto formal."}`);
  }

  const [first, ...rest] = d.entries.filter((e) => e.us || e.uk), CONTENT = /^(noun|verb|adjective|adverb)$/;
  const say = (e?: Entry) => { const s = e?.us ?? e?.uk; return s ? respell(s) : ""; };
  const usual = (e: Entry) => { const at = d.translations.findIndex((t) => e.senses.some((s) => s.es.includes(t))); return at < 0 ? 99 : at; };
  // Entre las que suenan distinto, la que trae una traducción más usada: «lead», guiar, y «lead», plomo
  const twin = one && first && CONTENT.test(first.pos) ? rest.filter((e) => CONTENT.test(e.pos) && say(e) !== say(first) && (e.us ? first.us : first.uk) && !e.senses.every((s) => s.old) && (e.senses.some((s) => s.es.length) || SPOKEN[formOf(e.senses[0].def)?.relation ?? ""])).sort((a, b) => usual(a) - usual(b) || b.senses.length - a.senses.length)[0] : undefined;
  if (first && twin && !d.twin) {
    const as = (e: Entry) => {
      const f = formOf(e.senses[0].def), es = (usual(e) < 4 ? d.translations[usual(e)] : undefined) ?? e.senses.find((s) => s.es.length)?.es[0] ?? d.translations.find((t) => d.spanish.some((x) => x.pos === posEs(e.pos) && x.senses.some((s) => s.text === t)));
      return f && SPOKEN[f.relation] ? `Como ${SPOKEN[f.relation].replace(/^(el|la) /, "").replace(" el ", " ")}${f.word === w ? "" : ` de «${f.word}»`}` : `Como ${posEs(e.pos)}${es ? ` («${es}»)` : ""}`;
    };
    add("Se escribe igual, suena distinto", `${as(first)} suena «${say(first)}». ${as(twin)}, «${say(twin)}».`);
  }

  const forms = (label: string) => verb?.forms.find((f) => f.label === label)?.word;
  const past = forms("pasado"), part = forms("participio"), [head, ...tail] = w.split(" ");
  const isRegular = past !== undefined && regularPast(head, past.split(" ")[0]);
  const spoken = soundsOf(verb?.us ?? verb?.uk ?? ipa).at(-1);
  // «gotta» no se conjuga, y «used to → used to → used to» no enseña nada
  if (past && !isRegular && !(mine && /→/.test(mine.body)) && !(w in LONG) && !(tail.length && past === w)) add("Verbo irregular", `Apréndelo como un trío: ${w} → ${past} → ${part ?? past}.`);
  else if (past && isRegular && !tail.length && spoken && (d.entries[0].pos === "verb" || within("verb", 3))) add("El pasado en -ed", `En «${past}» la terminación suena ${ending(spoken.ipa)}.`);
  else if (d.lemma && /pasado|participio/.test(d.lemma.relation) && regularPast(d.lemma.word, w) && sounds.length > 2) add("El pasado en -ed", `Aquí la terminación suena ${ending(sounds.at(-1)!.ipa === "t" ? "p" : /^[ɪə]$/.test(sounds.at(-2)!.ipa) && /[td]e?d$/.test(w.replace(/ed$/, "d")) ? "t" : "b")}.`);

  if (w in MASS) add("No se cuenta", `En inglés no existen «${/^[aeiou]/.test(w) ? "an" : "a"} ${w}» ni «${w}s». ${MASS[w] ? `Una cantidad suelta se dice «${MASS[w]}»` : `Se dice «some ${w}»`}.`);
  const noun = real("noun") ? d.entries.find((e) => e.pos === "noun") : undefined, plural = noun?.forms.find((f) => f.label === "plural")?.word;
  if (plural && !d.lemma && plural.toLowerCase() !== w && !/s$/.test(plural) && one) add("Plural irregular", `El plural es «${plural}», no «${w}s».`);

  const also = d.entries.flatMap((e) => e.senses).flatMap((s) => (s.formOf && !s.old ? formOf(s.def) ?? [] : [])).find((f) => f.word !== d.word && f.word !== d.lemma?.word && COMMON.test(f.word) && SPOKEN[f.relation]);
  if (also && !twin) add("También viene de otra palabra", `Además es ${SPOKEN[also.relation]} de «${also.word}». La frase te dice cuál es.`);

  const bare = ipa.replace(/[/ˈˌ. ]/g, "");
  const mute = one && bare ? MUTE.find(([spelled, , heard]) => spelled.test(w) && heard.test(bare)) : undefined;
  if (mute) add("Letra muda", `La «${mute[1]}» no se pronuncia.`);
  if (/^s[^aeiouyh]/.test(w) && sounds[0]?.ipa === "s" && sounds[1] && !sounds[1].vowel) add("Sin «e» al inicio", `Empieza directo en la «s»: di «sss${w.slice(1)}», no «e${w}».`);
  if (one && d.us?.includes("ɾ")) add("La «t» americana", `En EE. UU. suena como la «r» de «cara»${/ɹɾ/.test(d.us.replace(/\./g, "")) || /ɚɾ|ɝɾ/.test(d.us.replace(/\./g, "")) ? ", casi una «d» rápida" : ""}: «${respell(d.us)}». La «d» entre vocales suena igual: por eso «latter» y «ladder» se confunden. En el Reino Unido se dice con «t».`);

  if (!twin && !/^(can|could|may|might|must|shall|should|will|would)$/.test(w) && within("noun", 4) && within("verb", 3)) add("Sirve de sustantivo y de verbo", "Fíjate en lo que la rodea: tras «to» suele ser verbo; tras «a» o «the», sustantivo.");
  const pairs = d.expressions.filter((e) => { const p = e.toLowerCase().split(" "); return p.length === 2 && p[0] === w && PHRASAL.test(p[1]); });
  if (verb && pairs.length > 2) add("Cambia mucho según la palabra que sigue", `Aprende las combinaciones enteras, por ejemplo «${pairs.slice(0, 3).join("», «")}».`);
  return tips.slice(0, 6);
}
