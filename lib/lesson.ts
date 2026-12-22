// La clase de «Escuchar»: qué se dice, en qué idioma, en qué orden y con cuánto silencio detrás. Aquí no suena nada: de eso se encarga lesson-player.ts.
import { flowing, linksOf, ruleOf, type Link } from "./linked.ts";
import type { Reading } from "./reading.ts";
import type { SaidWord } from "./types.ts";

export type Said = { lang: "en" | "es"; text: string; slow?: boolean; ipa?: string };
export type Step = {
  kind: "intro" | "listen" | "think" | "slow" | "meaning" | "link" | "again" | "stanza" | "all" | "end";
  /** Renglón del que habla, contando todos los del texto seguidos. En «stanza» y «all», el primero de los que se oyen. */
  line?: number;
  /** Lo que se dice, cada trozo en su idioma. Vacío en «think». */
  say: Said[];
  /** Silencio después, en segundos. */
  wait: number;
  link?: Link;
};

// ───────────── Lo que dice la guía ─────────────
// El primer renglón explica cada paso; en los demás hay varias maneras de decirlo, y a ratos ninguna. Las listas tienen largos distintos para que no se repita la misma combinación.
const FIRST = { listen: "Primer renglón. Escucha.", think: "¿Qué alcanzaste a oír?", slow: "Ahora despacio, y ya lo puedes leer.", again: "Otra vez, a velocidad normal.", link: "Así se oye. Decirlo completo también está bien." };
const LISTEN = ["", "Escucha este.", "", "El que sigue.", "", "Oye este otro.", ""];
const SLOW = ["", "Más despacio.", "", "Despacio.", "Ahora, lento."];
const MEANING = ["Quiere decir:", "O sea:", "Es decir:", "En español:", "", "Quiere decir:", ""];
const AGAIN = ["", "Otra vez.", "", "Y a velocidad normal."];
const LINK = ["Fíjate en una cosa.", "Oye esto.", "", "Fíjate.", ""];
const SAME = ["Igual aquí:", "Aquí también:", "Lo mismo aquí:"];
const STANZA = ["Muy bien. Ahora, todo seguido.", "Vas muy bien. Escucha esta parte completa.", "Eso es. Otra vez, de corrido."];
const NEXT = ["Sigamos.", "Vamos con lo que sigue.", "Seguimos."];

const es = (text: string): Said[] => (text ? [{ lang: "es", text }] : []);
/** «Estaba oscuro,» → «Estaba oscuro.»: la traducción se dice sola, así que la voz tiene que bajar al final. */
const closed = (s: string) => (/[.!?…][»”"']*$/.test(s) ? s : `${s.replace(/[\s,;:—–-]+$/, "")}.`);

// ───────────── El inglés de corrido ─────────────
/** Los sonidos del renglón como lo diría un nativo, con sus signos. Si la frase sigue en el de abajo, la voz se queda en alto, como ante una coma. */
function fluent(words: SaidWord[]): string {
  const sounds = flowing(words).map((ipa, i) => ipa + (words[i].text.match(/[,.;:?!…—–]+(?=[^\p{L}\p{N}]*$)/u)?.[0] ?? "")).filter(Boolean).join(" ").replace(/ (?=[,.;:?!…—–])/g, "");
  return sounds + (!sounds || /[,.;:?!…—–]$/.test(sounds) ? "" : ",");
}

// ───────────── Lo que se junta ─────────────
/** El porqué, en voz alta: lo español con una voz y lo inglés con la otra. Las letras y «cara» son nuestras; lo que no está en el renglón («gonna») es como suena. */
function explain({ why, text, ipa }: Link): Said[] {
  const out: Said[] = [];
  for (const [all, quote] of why.matchAll(/«([^»]+)»|[^«]+/g)) {
    const last = out.at(-1);
    if (quote && !/^(?:\p{L}|ch|cara)$/u.test(quote)) out.push({ lang: "en", text: quote, ...(!text.includes(quote) && { ipa: `${ipa}.` }) });
    else if (last?.lang === "es") last.text += all;
    else if (/\p{L}/u.test(all)) out.push({ lang: "es", text: all });
  }
  return out.map((x) => ({ ...x, text: x.text.trim() }));
}
/** Lo que solo se pega, sin cambiar de sonido: pasa en casi todos los renglones y sorprende menos. */
const PLAIN = /^el final|^como si|una sola vez/;
/** Qué se cuenta en cada renglón, contando con todo el texto: primero lo que más cambia, y con lo demás se llenan los renglones que quedaron sin nada. */
function choose(words: SaidWord[][]): Link[][] {
  const out = words.map((): Link[] => []), seen = new Map<string, number>(), all = words.map(linksOf);
  let left = Math.round(words.length * 0.55); // más cansa, y alarga la clase
  for (const plain of [false, true]) all.forEach((links, i) => {
    for (const link of links) {
      const rule = ruleOf(link), text = link.text.toLowerCase(), before = seen.get(rule) ?? 0;
      if (!left || PLAIN.test(rule) !== plain || seen.has(text) || before >= (/una sola vez/.test(rule) ? 1 : /^como si|corta|casi/.test(rule) ? 2 : 3)) continue;
      if (out[i].length && (plain || before || out[i].length > 1)) continue; // dos en un renglón, solo si la segunda es algo nuevo
      out[i].push(link);
      seen.set(rule, before + 1).set(text, 1);
      left--;
    }
  });
  return out;
}

/** «oh» y «bird» como se dicen en el Reino Unido: allá las palabras se juntan de otra manera. */
const BRITISH = /əʊ|ɒ|ɜː/;

/** La clase entera. `said`: cómo suena cada palabra de cada renglón, en inglés de EE. UU.; con otro, o sin él, la clase es la misma pero no cuenta qué se junta. */
export function lessonOf(reading: Reading, said: SaidWord[][]): Step[] {
  const words = said.some((w) => w.some(({ ipa }) => BRITISH.test(ipa))) ? [] : said;
  const lines = reading.stanzas.flatMap((s) => s.lines), normal = lines.map((l, i): Said => ({ lang: "en", text: l.en, ...(words[i]?.length && { ipa: fluent(words[i]) }) }));
  const turn = (list: string[], i: number) => es(list[i % list.length]), told = new Set<string>(), chosen = choose(words);
  let count = 0;
  /** La primera vez, con su porqué; las otras, solo haciéndola oír. */
  const links = (line: number) => (chosen[line] ?? []).map((link): Step => {
    const rule = ruleOf(link), first = !count, clear: Said = { lang: "en", text: link.text }, sound: Said = { lang: "en", text: link.why.match(/se queda en «([^»]+)»\.$/)?.[1] ?? link.text, ipa: `${link.ipa}.` };
    const say = told.has(rule) ? [...turn(SAME, count++), clear, ...es("suena"), sound] : [...turn(LINK, count++), ...(link.why.includes(`«${link.text}»`) ? [] : [clear]), ...explain(link), sound];
    told.add(rule);
    return { kind: "link", line, link, say: first ? [...say, ...es(FIRST.link)] : say, wait: 0.5 };
  });

  // Empieza con una frase entera, no con un «¡Hola!»: mientras suena da tiempo a preparar la siguiente
  const steps: Step[] = [{ kind: "intro", wait: 0.6, say: [...es("Hola, vamos a escuchar juntos un texto en inglés."), ...es("Primero oyes cada renglón sin verlo, y luego te lo muestro despacio."), ...es("Se llama"), { lang: "en", text: closed(reading.title) }] }];
  let line = 0;
  reading.stanzas.forEach((stanza, s) => {
    const first = line;
    for (const { en, es: meaning } of stanza.lines) {
      const i = line++;
      steps.push(
        { kind: "listen", line: i, say: [...(!i ? es(FIRST.listen) : i === first ? turn(NEXT, s) : turn(LISTEN, i)), normal[i], ...(i ? [] : es(FIRST.think))], wait: 0 },
        { kind: "think", line: i, say: [], wait: 2 },
        { kind: "slow", line: i, say: [...(i ? turn(SLOW, i) : es(FIRST.slow)), { lang: "en", text: en, slow: true }], wait: 0.4 },
        { kind: "meaning", line: i, say: es(`${MEANING[i % MEANING.length]} ${closed(meaning)}`.trim()), wait: 0.4 },
        ...links(i),
        { kind: "again", line: i, say: [...(i ? turn(AGAIN, i) : es(FIRST.again)), normal[i]], wait: 0.7 },
      );
    }
    if (stanza.lines.length > 1) steps.push({ kind: "stanza", line: first, say: [...turn(STANZA, s), ...normal.slice(first, line)], wait: 0.8 });
  });
  return [...steps,
    { kind: "all", line: 0, say: [...es("Y ahora, el texto completo. Ya vas a ver que lo entiendes."), ...normal], wait: 0.8 },
    { kind: "end", say: es("¡Listo! Ese fue todo el texto. Si algo no te quedó claro, pregúntame."), wait: 0 },
  ];
}
