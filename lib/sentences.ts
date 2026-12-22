// Parte un texto en frases. No usa Intl.Segmenter: cambia con cada navegador, y el servidor y la página tienen que contar las mismas.
const set = (s: string) => new Set(s.split(" "));

/** Siempre llevan algo detrás: «Mr. Smith», «vs. them». */
const NEVER = set("mr mrs ms mx messrs dr dra prof sra srta ud uds vd lic ing ee vs cf viz e.g i.e");
/** Lo mismo, pero solo con mayúscula: «Gen. Lee» abrevia y «the next gen.» no. */
const TITLES = set("Gen Col Capt Cmdr Lt Sgt Sen Rep Gov Pres Rev Hon Arq");
/** Abrevian delante de un número: «No. 5», «p. 12», «Cra. 7». */
const NUMBERED = set("no nos núm p pp pág págs vol ch cap fig art tel ext av cl cra");
/** Cierran la frase solo si sigue una mayúscula: «etc. and more», «Jan. 5», «at 5 p.m. We left». */
const SOFT = set("etc a.m p.m approx dept est min max ej jan feb mar apr jun jul aug sep sept oct nov dec mon tue tues wed thu thur thurs fri");
/** Pueden ir en medio aunque siga una mayúscula («the U.S. Army»): cierran si lo que sigue es una palabra que suele abrir frase. */
const MAYBE = set("inc ltd co corp bros jr sr st mt ft ave blvd rd uu");
const OPENERS = set(
  "i he she it we you they this that these those there here the a an my his her our your their its and but so or because if when while as after before since although then now today tomorrow yesterday " +
  "what who where why how which is are was were do does did don didn doesn isn wasn won can could will would should have has had yes no yeah oh well ok okay please let in on at for from with by to not " +
  "some many most all every each both another one maybe perhaps later finally however also just even never always see thanks thank hi hey hello everyone everybody nobody someone something nothing everything " +
  "el la los las un una yo tú él ella nosotros ellos ellas usted esto eso ese esa este esta mi su y pero o si cuando como porque entonces ahora hoy mañana ayer luego después qué quién cómo dónde por para con en sin sí también",
);
const AFTER_PM = /^(?:(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day|[ECMP][SD]?T|GMT|UTC)\b/;
/** Quién habla, detrás de unas comillas: «"Stop!" Tom said.» */
const SPEAKER = /^(?:[\p{L}'’.]+ ){1,3}(?:said|says|asked|asks|replied|answered|added|shouted|yelled|cried|whispered|muttered|called|thought|continued|dijo|preguntó|respondió|gritó|añadió)(?!\p{L})/u;

const EMOJI = "[\\p{Extended_Pictographic}\\u{1F3FB}-\\u{1F3FF}\\u{1F1E6}-\\u{1F1FF}\\u200D\\uFE0F]";
const EMOJI_END = new RegExp(`${EMOJI}+$`, "u");
/** Emojis, caritas o un cierre suelto: pertenecen a lo que ya se dijo. */
const TAIL = new RegExp(`^(?:${EMOJI}+|[:;=][-']?[)(DPpO3|/*]+|<3+|[»”)\\]]+)$`, "u");
const BEFORE = /^[\s"'“‘«([¿¡*_•—–-]+/u;

/** ¿Termina la frase en la última palabra de `said`? `rest` es lo que sigue. */
function ends(said: string[], rest: string): boolean {
  const [last, ...tail] = said.at(-1)!.split(" ");
  const word = last.replace(EMOJI_END, "");
  const next = rest.replace(BEFORE, "");
  const upper = /^\p{Lu}/u.test(next), lower = /^\p{Ll}/u.test(next);
  const first = next.match(/^\p{Lu}\p{L}*(?!\p{L}|\.\p{L}|\. \p{Lu}\.)/u)?.[0] ?? "";
  const opens = (first.length > 1 || /^[AIY](?!\.)/.test(next)) && OPENERS.has(first.toLowerCase());

  const m = word.match(/([.!?…]+)(["'”’»)\]*_]*)$/u);
  if (!m) return (word !== last || tail.length > 0) && said.length > 1 && opens; // solo un emoji: «I love it 😍 See you»
  const [, sign, close] = m;
  if (/^[—–-]\p{Ll}/u.test(rest)) return false; // «—¿Qué? —preguntó»
  if (close && (lower || (/["'”’»]/.test(close) && SPEAKER.test(next)))) return false; // «"What?" he asked»
  if (/[!?]/.test(sign)) return true;
  // Los puntos suspensivos son una pausa salvo que ya haya una frase dicha: «Well... I don't know»
  if (sign !== ".") return !lower && said.length > (/^I\b/.test(next) ? 4 : 2);

  const bare = word.slice(0, m.index).replace(BEFORE, "");
  const key = bare.toLowerCase();
  if (NEVER.has(key) || (TITLES.has(bare) && upper) || (NUMBERED.has(key) && /^\d/.test(next))) return false;
  if (said.filter((w) => /[\p{L}\p{N}]/u.test(w)).length === 1 && /^(?:\d{1,3}|\p{L}|[ivx]{2,4})$/iu.test(bare)) return false; // «1. Open the door»
  if (SOFT.has(key) || /^\p{Ll}$/u.test(bare)) return upper && !(/m$/.test(key) && AFTER_PM.test(next));
  if (MAYBE.has(key) || (/^\p{Lu}$/u.test(bare) && bare !== "I") || /^\p{L}{1,3}(?:\.\p{L}{1,3})+$/u.test(bare)) return opens; // «George W. Bush», «U.S.», «Ph.D.»
  return true;
}

const LONG = 300, PIECE = 220;
/** Un texto sin puntos (los subtítulos automáticos) no puede ser una sola frase de mil palabras: se corta donde se haría una pausa. */
function cut(s: string): string[] {
  if (s.length <= LONG) return [s];
  const head = s.slice(0, PIECE);
  const pause = [/[;:,—–](?= )/gu, / (?=(?:and|but|so|because|then|which|when|y|pero|porque|entonces|cuando) )/giu, / /g]
    .map((re) => [...head.matchAll(re)].map((m) => m.index + (m[0] === " " ? 0 : 1)).filter((i) => i >= 60).at(-1))
    .find((i) => i !== undefined) ?? PIECE;
  return [s.slice(0, pause).trim(), ...cut(s.slice(pause).trim())];
}

/** Lo más largo que explica la IA: el texto entero viaja en cada tanda como contexto, y la cuota gratis es corta. */
export const MAX_TEXT = 3000;

/** Las frases de un texto, con sus signos. Los saltos de línea separan; lo que no tiene letras ni números no cuenta como frase. */
export function splitSentences(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.normalize("NFC").replace(/[\u00AD\u200B\u2060\uFEFF]/g, "").split(/[\r\n\u2028\u2029]+/)) {
    // «home.Then», «—Hi.—Hello»: falta el espacio
    const line = raw.replace(/\p{Ll}{2}[.!?…]+(?=\p{Lu}\p{Ll})|(?:\p{Ll}\.|[!?…])(?=[—–][\p{Lu}¿¡])/gu, "$& ").trim();
    const words: string[] = [];
    for (const w of line.split(/\s+/)) TAIL.test(w) && words.length ? (words[words.length - 1] += ` ${w}`) : words.push(w);
    const found: string[] = [];
    let said: string[] = [];
    words.forEach((w, i) => {
      said.push(w);
      if (i < words.length - 1 && !ends(said, words.slice(i + 1, i + 6).join(" "))) return;
      const s = said.join(" ");
      said = [];
      if (/[\p{L}\p{N}]/u.test(s)) found.push(s);
      else if (found.length) found[found.length - 1] += ` ${s}`;
    });
    out.push(...found.flatMap(cut));
  }
  return out;
}
