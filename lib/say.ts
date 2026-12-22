// Cómo suena un texto, palabra por palabra. Los sonidos los da espeak (WebAssembly, 1,3 MB), que se carga la primera vez que hace falta.
// En una frase espeak pega palabras («in the» → «ɪnðə»), así que se le pregunta palabra por palabra: ningún sonido puede pasarse a la vecina.
// Lo que depende de la frase (formas débiles, «read» en pasado, cómo se lee «$5») se decide aquí.
import { respell, type Accent } from "./pronunciation.ts";
import { splitSentences } from "./sentences.ts";
import type { SaidSentence, SaidWord } from "./types.ts";

const words = (s: string) => new Set(s.trim().split(/\s+/));
/** «mr mister; dr doctor» → { mr: "mister", dr: "doctor" } */
const table = (s: string): Record<string, string> => Object.assign(Object.create(null), Object.fromEntries(s.trim().split(/\s*;\s*/).map((e) => [e.slice(0, e.indexOf(" ")), e.slice(e.indexOf(" ") + 1)])));

// ───────────── De lo escrito a lo que se dice: «$5» → «five dollars» ─────────────

const ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const SIZES: [number, string][] = [[1e12, "trillion"], [1e9, "billion"], [1e6, "million"], [1e3, "thousand"], [100, "hundred"]];
const ORDINAL = table("one first; two second; three third; five fifth; eight eighth; nine ninth; twelve twelfth");

function count(n: number, uk: boolean): string {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10) - 2] + (n % 10 ? ` ${ONES[n % 10]}` : "");
  const [size, name] = SIZES.find(([v]) => n >= v)!, rest = n % size;
  return `${count(Math.floor(n / size), uk)} ${name}${rest ? `${uk && rest < 100 ? " and" : ""} ${count(rest, uk)}` : ""}`;
}
const ordinal = (s: string) => s.replace(/\w+$/, (w) => ORDINAL[w] ?? (w.endsWith("y") ? `${w.slice(0, -1)}ieth` : `${w}th`));
const digits = (s: string) => s.replace(/\D/g, "").replace(/\d/g, (d) => (d === "0" ? "oh " : `${ONES[+d]} `)).trim();

/** «1,250», «3.5», «007»; con `year`, «1999» en parejas. */
function number(s: string, uk: boolean, year = false): string {
  const [whole, dec] = s.replace(/,/g, "").split("."), n = +whole;
  const said = !whole ? "" : (whole[0] === "0" && whole.length > 1) || n >= 1e15 ? digits(whole)
    : year && !dec && /^(1[1-9]|[12]0[1-9])/.test(s) && s.length === 4 ? `${count(Math.floor(n / 100), uk)} ${n % 100 ? (n % 100 < 10 ? "oh " : "") + count(n % 100, uk) : "hundred"}` : count(n, uk);
  return dec ? `${said} point ${digits(dec).replace(/oh/g, "zero")}`.trim() : said;
}

const MONEY: Record<string, [string, string]> = { $: ["dollar", "cent"], "€": ["euro", "cent"], "£": ["pound", ""], "¥": ["yen", ""] };
const BIG = /^(hundred|thousand|[mbt]r?illion)$/i, SHORT = table("k thousand; m million; b billion; bn billion; t trillion");
const UNIT = table(`km kilometer; m meter; cm centimeter; mm millimeter; kg kilogram; g gram; mg milligram; lb pound; lbs pound; oz ounce; ft foot; mi mile; ml milliliter; l liter; mph mile per hour;
  kph kilometer per hour; km/h kilometer per hour; fps frame per second; gb gigabyte; mb megabyte; kb kilobyte; tb terabyte; mbps megabit per second; ghz gigahertz; mhz megahertz; hz hertz; w watt; kw kilowatt;
  hr hour; hrs hour; h hour; min minute; mins minute; sec second; secs second; ms millisecond; mp megapixel; ¢ cent; °c degree Celsius; °f degree Fahrenheit; ° degree`);
const units = (one: boolean, s: string) => (one ? s : s.replace(/^\w+/, (w) => (w === "foot" ? "feet" : /hertz|yen/.test(w) ? w : `${w}s`)));
const PART = table("2 half; 3 third; 4 quarter; 5 fifth; 8 eighth; 10 tenth");
const SYMBOL = table("½ one half; ¼ one quarter; ¾ three quarters; ⅓ one third; ⅔ two thirds; & and; + plus; = equals; @ at; % percent; × times; ÷ divided by; # hashtag; ° degrees; € euros; £ pounds; $ dollars");

const SHORTHAND = table("mr mister; mrs missus; ms miz; dr doctor; prof professor; jr junior; sr senior; vs versus; etc et cetera; approx approximately; dept department; w/ with; w/o without; thx thanks; pls please; plz please; u you; ur your; ppl people; bc because; b/c because; cuz because; n and; 'n and");
/** Solo abrevian con mayúscula y punto: «Gen. Lee», no «the next gen.» */
const DOTTED = table("Gen general; Col colonel; Capt captain; Lt lieutenant; Sgt sergeant; Sen senator; Rep representative; Gov governor; Rev reverend; Inc incorporated; Ltd limited; Corp corporation; Co company; Ave avenue; Blvd boulevard; Rd road; Apt apartment; Mt mount; Ft fort; Jan January; Feb February; Mar March; Apr April; Jun June; Jul July; Aug August; Sep September; Sept September; Oct October; Nov November; Dec December; Mon Monday; Tue Tuesday; Tues Tuesday; Wed Wednesday; Thu Thursday; Thurs Thursday; Fri Friday; Sat Saturday; Sun Sunday");
const DAYS = /^(Mon|Tues?|Wed|Thu|Thurs|Fri|Sat|Sun)[-–](Mon|Tues?|Wed|Thu|Thurs|Fri|Sat|Sun)$/;
const MONTH = /^(Jan(uary)?|Feb(ruary)?|Mar(ch)?|Apr(il)?|May|June?|July?|Aug(ust)?|Sept?(ember)?|Oct(ober)?|Nov(ember)?|Dec(ember)?)$/;
const KING = /^(Henry|Louis|Elizabeth|Charles|George|Edward|James|William|Richard|Philip|Paul|Benedict|Francis|Catherine|Peter|Nicholas|Alexander|Frederick|Leo|Pius|Carlos|Felipe|Napoleon)$/;
const ROMAN = /^(?=[IVXL]{2})(XL|L?X{0,3})(IX|IV|V?I{0,3})$/;
const roman = (s: string) => [...s].reduce((n, c, i) => { const v: Record<string, number> = { I: 1, V: 5, X: 10, L: 50 }; return n + (v[c] < (v[s[i + 1]] ?? 0) ? -v[c] : v[c]); }, 0);
/** Palabras cortas que también se escriben en mayúsculas para subrayarlas. Las demás de dos o tres letras son siglas: «FBI», «TV». */
const COMMON = words(`no so all yes not you the and but now why who how out off bad big new old any my me he she we i in on at is are was be do did go get got can one two ten too way hey hi wow ugh huh oh ah man men mom dad god car cat dog sex war
  run sit eat say see try win buy use ask let put cut end add ago age air art boy guy kid job lot mad sad hot ice key law lie low map mix oil pay pop red sky son sun tax tea tip top toy yet zoo her his him our its for from has had if or of to by up as an own off few day big fun
  ow gif pin ram rom sim zip ted jif cad`);
const SPELLED = words("asap adhd ucla lgbt lgbtq aka eta idk faq vat iq ucsd aarp vip diy usa aws");

const URL_ = /^(?:https?:\/\/)?(?:www\.)?((?:[\w-]+\.)+(?:com|org|net|io|edu|gov|co|tv|app|dev|ai|me|info|es|uk|us|ly))(?:[/?#:]\S*)?$/i, EMAIL = /^([\w.+-]+)@((?:[\w-]+\.)+\w+)$/;
const NUM = "(\\d[\\d,]*(?:\\.\\d+)?|\\.\\d+)";
const PRICE = new RegExp(`^[A-Z]{0,3}([$€£¥])${NUM}(k|m|bn?|t)?$`, "i"), COINS = new RegExp(`^${NUM}([$€£¥])$`), MONEY_RANGE = new RegExp(`^([$€£¥])${NUM}[-–]\\1?${NUM}$`), RANGE = new RegExp(`^${NUM}[-–—]${NUM}(\\D*)$`), WITH_UNIT = new RegExp(`^${NUM}([^\\d\\s.,]+)$`);
const PIECE = new RegExp(`${NUM}|\\p{L}+(?:'\\p{L}+)*|[½¼¾⅓⅔&+=@%×÷#°€£$]`, "gu");
const CAPS = /^\p{Lu}[\p{Lu}']*$/u;

/** Lo que se dice al leer un trozo ya sin los signos de alrededor. Lo que se deletrea sale en mayúsculas («AM», «FBI») y lo demás en minúsculas. */
function spoken(s: string, prev: string, next: string, dot: boolean, shout: boolean, uk: boolean): string {
  const low = s.toLowerCase(), after = /\d$/.test(prev), num = (x: string, year = false) => number(x, uk, year), title = /^\p{Lu}/u;
  let m: RegExpMatchArray | null;
  if (/^[\p{L}']+$/u.test(s)) {
    if (/^[ap]m$/i.test(s) && after) return s.toUpperCase();
    if (after && /^[MB]$/.test(s)) return SHORT[low];
    if (after && low in UNIT) return units(/(^|\D)1$/.test(prev), UNIT[low]);
    if (BIG.test(s) && (m = prev.match(PRICE)) && !m[3]) return `${low} ${units(false, MONEY[m[1]][0])}`;
    if (low === "no" && dot && /^\d/.test(next)) return "number";
    if (s === "St") return title.test(next) ? "saint" : "street";
    if (s in DOTTED && (dot || (MONTH.test(s) && (after || /^\d/.test(next))))) return DOTTED[s];
    if (low in SHORTHAND && s !== "MS") return SHORTHAND[low];
    if (ROMAN.test(s) && !/^(XL|XX|L[LVX])$/.test(s) && (title.test(prev) || /^(part|chapter|type|phase|level|act|volume|section|stage)$/.test(prev))) return KING.test(prev) ? `the ${ordinal(count(roman(s), uk))}` : count(roman(s), uk);
    if (s === "I" && /^(War|Part|Type|Phase|Chapter|Act)$/.test(prev)) return "one";
    if (s === "A") return (!prev || shout || title.test(next)) && !/^(or|to|and|is|was|for|in|plus|minus)?$/i.test(next) ? "a" : "A";
    if (SPELLED.has(low) || low === "phd") return s.toUpperCase();
    if (low === "polish") return s;
    if ((m = s.match(/^(\p{Lu}{2,})('?s)$/u))) return spoken(m[1], prev, next, dot, shout, uk) + m[2]; // «CEOs», «NASA's»
    if (CAPS.test(s) && s.length > 1) return (shout && /[AEIOUY]/.test(s)) || s.includes("'") || COMMON.has(low) || (s.length > 3 && /[AEIOUY]/.test(s)) ? low : s;
    if (/^\p{Lu}$/u.test(s) && s !== "I") return s;
    if (/\p{Ll}\p{Lu}{2,}$/u.test(s)) return s.replace(/(\p{Lu}{2,})$/u, " $1").replace(/^i /, "I "); // «ChatGPT», «iOS»
    return /^\p{Ll}{2,}\p{Lu}\p{Ll}|\p{Ll}\p{Lu}.*\p{Ll}\p{Lu}/u.test(s) ? s.replace(/(\p{Ll})(?=\p{Lu})/gu, "$1 ").toLowerCase() : low; // «getUserName»; «YouTube» va entera
  }
  if ((m = s.match(EMAIL))) return `${m[1].replace(/\W+/g, " ")} at ${m[2].replace(/\./g, " dot ")}`;
  if (!/^[\d.]+$/.test(s) && (m = s.match(URL_))) return m[1].replace(/\./g, " dot ").replace(/-/g, " ").toLowerCase();
  if (low in SHORTHAND) return SHORTHAND[low];
  if (after && low in UNIT) return units(/(^|\D)1$/.test(prev), UNIT[low]);
  if ((m = s.match(DAYS))) return `${DOTTED[m[1]]} to ${DOTTED[m[2]]}`.toLowerCase();
  if (/^(\p{L}\.)+\p{L}$|^ph\.d$/iu.test(s)) return /^e\.g$/i.test(s) ? "for example" : /^i\.e$/i.test(s) ? "that is" : s.replace(/\./g, "").toUpperCase();
  if (!/[\d½¼¾⅓⅔&+=@%×÷#°€£¥¢$]/.test(s)) return (s.match(PIECE) ?? []).map((p) => spoken(p, prev, next, false, shout, uk)).join(" ");

  if ((m = s.match(PRICE))) {
    const [name, cent] = MONEY[m[1]], [whole, dec] = m[2].split(".");
    if (m[3]) return `${num(m[2])} ${SHORT[m[3].toLowerCase()]} ${units(false, name)}`;
    if (BIG.test(next)) return num(m[2]);
    const main = whole ? `${num(whole)} ${units(whole === "1", name)}` : "";
    return !+dec ? main : `${main}${main && cent ? " and" : ""} ${count(+dec.padEnd(2, "0").slice(0, 2), uk)}${cent && ` ${units(false, cent)}`}`;
  }
  if ((m = s.match(COINS))) return `${num(m[1])} ${units(m[1] === "1", MONEY[m[2]][0])}`;
  if ((m = s.match(/^(\d{1,2}):(\d\d)(?::(\d\d))?([ap]\.?m)?$/i))) {
    const min = +m[2] ? (m[2][0] === "0" ? "oh " : "") + count(+m[2], uk) : m[4] || /^[ap]\.?m/i.test(next) || +m[1] > 12 ? "" : "o'clock";
    return `${count(+m[1], uk)} ${min} ${m[3] ? count(+m[3], uk) : ""} ${m[4]?.replace(".", "").toUpperCase() ?? ""}`;
  }
  if ((m = s.match(/^(\d{1,2})([ap])\.?m$/i))) return `${count(+m[1], uk)} ${m[2].toUpperCase()}M`;
  if ((m = s.match(/^(\d[\d,]*)(st|nd|rd|th)$/i))) return ordinal(count(+m[1].replace(/,/g, ""), uk));
  if ((m = s.match(/^'?(\d\d)?(\d)0'?s$/))) return `${m[1] ? count(+m[1], uk) : ""} ${m[2] === "0" ? "hundreds" : m[2] === "1" ? "tens" : TENS[+m[2] - 2].replace(/y$/, "ies")}`;
  if ((m = s.match(/^(\d+)\/(\d+)$/)) && +m[1] < +m[2] && m[2] in PART) return `${count(+m[1], uk)} ${units(m[1] === "1", PART[m[2]]).replace("halfs", "halves")}`;
  if (/^\d{4}-\d\d-\d\d$|^\d{1,2}([/.])\d{1,2}\1\d{2,4}$|^\d{1,3}\/\d{1,3}$/.test(s)) return s.split(/\D/).map((x) => num(x.replace(/^0(?=\d)/, ""), true)).join(" ");
  if (/^(911|999)$/.test(s) || (/^\d{3}$/.test(s) && /^\d{3}-\d{4}/.test(next)) || (s.length < 20 && /^\+?\(?\d{1,4}\)?([-.]?\(?\d{3,4}\)?)+$/.test(s) && /[-()+]/.test(s) && s.replace(/\D/g, "").length > 6 && !/^\d{4}-\d{4}$/.test(s))) return digits(s);
  if ((m = s.match(/^(\d{1,2})(\d\d)p$/i))) return `${count(+m[1], uk)} ${count(+m[2], uk)} P`;
  if ((m = s.match(WITH_UNIT)) && /^[MB]$/.test(m[2])) return `${num(m[1])} ${SHORT[m[2].toLowerCase()]}`; // «1.5M»; los metros, con minúscula
  if ((m = s.match(WITH_UNIT)) && m[2].toLowerCase() in UNIT && !/^\d+[GKMTW]$/.test(s)) return `${num(m[1])} ${units(m[1] === "1", UNIT[m[2].toLowerCase()])}`;
  if (/^\d{3}$/.test(s) && /^(Boeing|Airbus|Room|Flight|Highway|Route|Suite|Interstate)$/i.test(prev)) return `${ONES[+s[0]]} ${+s.slice(1) ? (s[1] === "0" ? "oh " : "") + count(+s.slice(1), uk) : "hundred"}`;
  if ((/^\d{3}$/.test(s) && /^\d{3,4}$/.test(next)) || (/^\d{4}$/.test(s) && /^\d{3}$/.test(prev))) return digits(s); // «555 123 4567»
  if (/^\d{1,2}$/.test(s) && +s > 0 && +s < 32 && (MONTH.test(prev) || MONTH.test(next))) return ordinal(count(+s, uk));
  if (s[0] === "#") return /^#\d+$/.test(s) ? `number ${num(s.slice(1))}` : `hashtag ${s.slice(1).replace(/(\p{Ll}|\d)(?=\p{Lu})/gu, "$1 ").toLowerCase()}`;
  if (/^[A-G]#$/.test(s)) return `${s[0]} sharp`;
  if (/^-\d/.test(s)) return `minus ${spoken(s.slice(1), prev, next, dot, shout, uk)}`;
  if ((m = s.match(RANGE))) return `${num(m[1], true)} to ${m[3] ? spoken(m[2] + m[3], prev, next, dot, shout, uk) : num(m[2], true)}`;
  if ((m = s.match(/^(\d+)([½¼¾⅓⅔])$/))) return `${num(m[1])} and ${SYMBOL[m[2]].replace("one half", "a half")}`;
  if (/^[\d,.]+$/.test(s)) {
    if (/\..*\./.test(s)) return s.split(".").filter(Boolean).map((x) => num(x)).join(" point "); // «1.2.3»
    return /,/.test(s) && !/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s) ? s.split(",").filter(Boolean).map((x) => num(x, true)).join(" ") : num(s, true);
  }
  if ((m = s.match(MONEY_RANGE))) return `${num(m[2])} to ${num(m[3])} ${units(false, MONEY[m[1]][0])}`;
  if (/.[-–—/]./.test(s)) return s.split(/[-–—/]+/).map((p) => spoken(p, "", "", false, shout, uk)).join(/^\d[^/]*[-–]\d/.test(s) ? " to " : " "); // «7:30-9:00»
  return (s.match(PIECE) ?? []).map((p) => (/^[\d.]/.test(p) ? num(p) : SYMBOL[p] ?? (/^\p{L}$|^\p{Lu}{2,3}$/u.test(p) ? p.toUpperCase() : spoken(p, "", "", false, shout, uk)))).join(" ");
}

// ───────────── De espeak a los símbolos del diccionario ─────────────

/** Mientras se arregla una transcripción, cada diptongo es una sola letra: así «aɪə» no se confunde con «ɪə». */
const GLIDES: [string, string][] = [["eɪ", "E"], ["aɪ", "I"], ["ɔɪ", "O"], ["aʊ", "U"], ["oʊ", "W"], ["əʊ", "X"]];
const V = "aeiouæɑɒɔəɛɜɝɚɪʊʌEIOUWX";
const VOWEL = new RegExp(`[${V}]`), START = new RegExp(`^[ˈˌ]?[${V}]`);
/** Una expresión con V de vocal y C de consonante. */
const at = (s: string) => new RegExp(s.replace(/V/g, `[${V}]`).replace(/C/g, `[^${V}ˈˌ]`), "g");
/** Con qué puede empezar una sílaba. «sl» y «sm», solo detrás de schwa: «əˈsliːp», pero «dɪsˈlaɪk». */
const ONSET = /(?:s[ptk][ɹlwj]?|[ptkbdɡfθʃ]ɹ|[pbkɡf]l|[tdkɡθ]w|[pbtdkɡfvszmnlhθ]j|(?<=ə)s[lmnw]|tʃ|dʒ|[ptkbdɡfvθðszʃʒhmnlɹjwx])$/;

const EVEN: [RegExp, string][] = [
  [/ /g, ""], [/r/g, "ɹ"], [/ɹɹ/g, "ɹ"], [/ʔ/g, "t"], [/ʲ/g, "j"], [/ɐ/g, "ə"], [/ᵻ/g, "ɪ"], [/n̩/g, "ən"], [/(?<=[tdzs])nt$/, "ənt"], [at("h(?![ˈˌ]?(?:V|j))"), ""], [/ˈ(?=.*ˈ)/g, "ˌ"],
  // Los prefijos sin acento: «ɪkˈspɛkt» pero «ˌɛkspɛkˈteɪʃən», «ɪnˈkluːd», «əbˈsɛst»
  [at("^[ɛɪ](?=(?:ks|ɡz)C*V)"), "ˌɛ"], [at("(?<=^(?:ˌ?ʌn)?)ɛ(?=(?:ks|ɡz|[mnŋs])C*[ˈˌ])"), "ɪ"], [at("(?<=^(?:k?ə|ɪ|ʌ|mæ|n?ɒ|n?ɑː))ŋ(?=[kɡ]C*[ˈˌ])"), "n"], [at("^(?:ɒ|ɑː)(?=bC*ˈ)"), "ə"],
  [at("(?<![ˈˌ])(ɪ|iː)(?=[ˈˌ]?V)"), "i"], [at("(?<![ˈˌ])uːw?(?=[ˈˌ]?V)"), "u"], [at("(?<=V.*[jʒʃ])uː(?!(?:t|ɾ)(?:ɪd|ɪŋ|ɚz?|əz?)$)(?=C+[ˈˌ]?V)"), "ʊ"], [/ŋɡ(?=[zd]?$)/, "ŋ"], [/([ptkfθsʃ])d$/, "$1t"], [/([ptkfθ])z$/, "$1s"],
  [at("(?<=[WXUəʊ])w(?=V)"), "ˌw"], // «nowhere»: la «w» abre sílaba, no alarga la vocal anterior
];
const EVEN_US: [RegExp, string][] = [[/(?<=l)ɾ/g, "t"], [/(dʒ|tʃ)j/g, "$1"], [at("(?<![ˈˌ])lɪɹ(?=z?$)"), "ljɚ"], [/oːɹ|ɔɹ/g, "ɔːɹ"], [/ɔː(?!ɹ)/g, "ɔ"], [at("ɜːɹ(?=[ˈˌ]V)"), "əɹ"], [/ɜːɹ?/g, "ɝ"], [at("ʌɹ(?=V)"), "ɝ"], [at("ɚɹ(?=[ˈˌ]?V)"), "əɹ"], [/iəɹ/g, "ɪɹ"], [/ˈiə/, "ˈiːə"]];
const EVEN_UK: [RegExp, string][] = [[/(?<![ˈˌ])ɪ$/, "i"], [/ˈiə/, "ˈɪə"]];

/** «million», «Italian», «canyon»: tras vocal corta, «ljən» y no «liən». */
const SHORT_LI = at("(?<=ˈC*[ɪæɛʌ][ln])i(?=əC|ɚ)");
/** «necessary», «category», «ceremony» conservan la vocal en EE. UU. */
const LONG_ARY = at("(?<=ˈC*VC*VC*)ə([ɹn])(?=iz?$)");
/** En EE. UU. «monster», «curiosity» y «quality» llevan la vocal de «father», no la de «long». */
const LOT = /onst|osit|ostum|zont|bloss|qua[ln]|swall|wall(et|o)|^wand/;
/** Aquí el británico de espeak se equivoca de «a»: «pants» no es «pɑːnts», y «advance» sí es «ədˈvɑːns». */
const SHORT_A = /^(pant|fant|franc(?!e$|is)|santa|atlanti|pasta|phantom|gigantic|mant|gymnast|passiv|masturb|frantic|blasphem|tantrum|dismantl|taco|sebast|camden|alaska|sanct|fastid|planta|bancroft|[a-z]+asti[ck])/, LONG_A = /^(france$|francis$|advanc|autograph|asshole|disastrous|command|implant)/;

/** El prefijo que significa «otra vez», «antes» o lo contrario se dice entero: «ˌɹiːˈstɑːɹt». */
const FULL_PREFIX = /^(re(?=start|load|boot|set(?!tl)|writ|wrot|build|built|nam|think|thought|mak|made|charg|fill|visit|liv[ei]|run|mix|tweet|stock|work|shoot|shot|tak|took|wind|marr|factor|brand)|pre(?=paid|heat)|de(?=cod|frost|bug|compos))/;

/** «mˈiːɾɪŋ» de espeak → «ˈmiːɾɪŋ»: mismos símbolos que el diccionario y el acento delante de la sílaba, no de la vocal. */
function clean(raw: string, w: string, us: boolean): string {
  let s = GLIDES.reduce((t, [from, to]) => t.replaceAll(from, to), raw);
  for (const [from, to] of [...EVEN, ...(us ? EVEN_US : EVEN_UK)]) s = s.replace(from, to);
  if (/(ie|ey)[sd]$/.test(w)) s = s.replace(/(?<![ˈˌ])ɪ([zd])$/, "i$1");
  if (/^(any|every)/.test(w)) s = s.replace(/^(ˈɛ(?:n|vɹ))ɪ/, "$1i");
  if (/[ln]ions?$/.test(w)) s = s.replace("iən", "jən");
  s = s.replace(SHORT_LI, "j");
  if (us && /(ar|or|mon)(y|ies)$/.test(w)) s = s.replace(LONG_ARY, (_, c) => (c === "n" ? "Wn" : w.match(/ar(y|ies)$/) ? "ɛɹ" : "ɔːɹ"));
  if (us && /(ier|iar)s?$/.test(w)) s = s.replace(/(?<![ˈˌ])ɪɹ(z?)$/, "iɚ$1");
  if (FULL_PREFIX.test(w)) s = s.replace(/^(p?ɹ|d)(?:ɪ|ˈiː)(?=.*[ˈˌ])/, "ˌ$1iː").replace(/ˌ(?!.*ˈ)(?=[^ˌ]*$)/, "ˈ");
  if (us && /^(over|under|super|hyper)[aeiou]/.test(w)) s = s.replace(/əɹ(?=[ˈˌ])/, "ɚ");
  if (/^(inc|inq|concre|pancake)/.test(w)) s = s.replace(/^([kp]?[ˈˌ]?[ɪɒæɑ]ː?)ŋ/, "$1n");
  if (/^e[mx]/.test(w)) s = s.replace(/^ˈɪ/, "ˈɛ");
  if (us && LOT.test(w)) s = s.replace(/ɔ(?!ː)/, "ɑː");
  if (/^grand(?=[mpfck]|so)/.test(w)) s = s.replace("nd", "n"); // en «grandma» nadie dice la «d»
  if (!us && SHORT_A.test(w)) s = s.replace(/ɑː(?!.*ɑː)/, "æ");
  if (!us && LONG_A.test(w)) s = s.replace("æ", "ɑː");
  if (/ones?$/.test(w)) s = s.replace(/w([ˈˌ]?)ɒn/, "w$1ʌn");
  let out = "";
  for (const part of s.split(/(?=[ˈˌ])/)) {
    if (!/^[ˈˌ]/.test(part)) { out += part; continue; }
    const cut = VOWEL.test(out) ? out.length - (out.match(ONSET)?.[0].length ?? 0) : 0;
    out = out.slice(0, cut) + part[0] + out.slice(cut) + part.slice(1);
  }
  if (/^(un|dis)[aeiou]/.test(w)) out = out.replace(/^(ˌ?(?:ʌ|dɪ))([ˈˌ])([ns])/, "$1$3$2"); // «ʌnˈeɪbəl», no «ʌˈneɪbəl»
  return GLIDES.reduce((t, [to, from]) => t.replaceAll(from, to), out);
}

// ───────────── Lo que espeak dice mal ─────────────

/** Una sola escritura para los dos acentos (`local` la adapta). Con «|», EE. UU. y Reino Unido. */
const FIX = table(`houses ˈhaʊzɪz; closes ˈkloʊzɪz; none ˈnʌn; nonetheless ˌnʌnðəˈlɛs; husband ˈhʌzbənd; resistance ɹɪˈzɪstəns; resistant ɹɪˈzɪstənt; lousy ˈlaʊzi; jersey ˈdʒɝzi; scissors ˈsɪzɚz; trousers ˈtɹaʊzɚz; cheesy ˈtʃiːzi; lesbian ˈlɛzbiən; islamic ɪzˈlæmɪk; lisbon ˈlɪzbən;
  raspberry ˈɹæzˌbɛɹi|ˈɹɑːzbəɹi; crimson ˈkɹɪmzən; damsel ˈdæmzəl; windsor ˈwɪnzɚ; charisma kəˈɹɪzmə; charismatic ˌkæɹɪzˈmæɾɪk; dissolve dɪˈzɒlv; residue ˈɹɛzɪduː|ˈɹɛzɪdjuː; reside ɹɪˈzaɪd; muslim ˈmʌzlɪm|ˈmʊzlɪm; acquisition ˌækwɪˈzɪʃən; doomsday ˈduːmzdeɪ;
  interfere ˌɪntɚˈfɪɹ; interference ˌɪntɚˈfɪɹəns|ˌɪntəˈfɪəɹəns; interrupt ˌɪntəˈɹʌpt; interest ˈɪntɹəst; perfectly ˈpɝfɪktli; figure ˈfɪɡjɚ|ˈfɪɡə; vegetable ˈvɛdʒtəbəl; secretary ˈsɛkɹəˌtɛɹi|ˈsɛkɹətɹi; failure ˈfeɪljɚ; nuclear ˈnuːkliɚ|ˈnjuːkliə; reverend ˈɹɛvɹənd;
  thanksgiving ˌθæŋksˈɡɪvɪŋ; envelope ˈɛnvəloʊp; frustrate ˈfɹʌstɹeɪt|fɹʌˈstɹeɪt; distribute dɪˈstɹɪbjuːt; internship ˈɪntɝnʃɪp; upbringing ˈʌpbɹɪŋɪŋ; exquisite ɪkˈskwɪzɪt; cupboard ˈkʌbɚd; coup ˈkuː; finale fɪˈnæli|fɪˈnɑːli; handkerchief ˈhæŋkɚtʃɪf; hangover ˈhæŋoʊvɚ; hangar ˈhæŋɚ;
  geisha ˈɡeɪʃə; gestapo ɡəˈstɑːpoʊ; kimchi ˈkɪmtʃi; macho ˈmɑːtʃoʊ|ˈmætʃəʊ; salsa ˈsɑːlsə|ˈsælsə; chauffeur ʃoʊˈfɝ|ˈʃəʊfə; python ˈpaɪθɑːn|ˈpaɪθən; almond ˈɑːmənd; medieval ˌmiːdiˈiːvəl|ˌmɛdiˈiːvəl; resurrection ˌɹɛzəˈɹɛkʃən; paranoia ˌpæɹəˈnɔɪə; nominee ˌnɒmɪˈniː; algorithm ˈælɡəˌɹɪðəm;
  headquarters ˈhɛdkwɔːɹɾɚz; underwear ˈʌndɚˌwɛɹ; underground ˈʌndɚɡɹaʊnd; yourself jɚˈsɛlf|jɔːˈsɛlf; yourselves jɚˈsɛlvz|jɔːˈsɛlvz; ours ˈaʊɚz; cannot ˈkænɒt; corridor ˈkɔːɹɪdɚ|ˈkɒɹɪdɔː; monarch ˈmɑːnɑːɹk|ˈmɒnək; missus ˈmɪsɪz; versus ˈvɝsəs; whereas ˌwɛɹˈæz; whomever huːmˈɛvɚ;
  premiere pɹɪˈmɪɹ|ˈpɹɛmieə; shaman ˈʃɑːmən|ˈʃeɪmən; counterfeit ˈkaʊntɚfɪt; mannequin ˈmænɪkɪn; pathology pəˈθɒlədʒi; manure məˈnʊɹ|məˈnjʊə; marshmallow ˈmɑːɹʃmɛloʊ|ˌmɑːʃˈmæləʊ; graduate ˈɡɹædʒueɪt; cafe kæˈfeɪ|ˈkæfeɪ; jalapeno ˌhɑːləˈpeɪnjoʊ|ˌhæləˈpeɪnjəʊ; naive naɪˈiːv; deja ˌdeɪˈʒɑː; vu ˈvuː; senor sɛnˈjɔːɹ; bueno ˈbweɪnoʊ;
  exposé ˌɛkspoʊˈzeɪ|ɪkˈspəʊzeɪ; passé pæˈseɪ|ˈpæseɪ; brûlée bɹuːˈleɪ; crème ˈkɹɛm; beyonce biˈɒnseɪ; vlog ˈvlɒɡ; backend ˈbækɛnd; frontend ˈfɹʌntɛnd; async ˈeɪsɪŋk; coronavirus kəˌɹoʊnəˈvaɪɹəs; protester ˈpɹoʊtɛstɚ; euro ˈjʊɹoʊ|ˈjʊəɹoʊ; europe ˈjʊɹəp|ˈjʊəɹəp; european ˌjʊɹəˈpiːən|ˌjʊəɹəˈpiːən; linkedin ˌlɪŋktˈɪn; uber ˈuːbɚ; airbnb ˌɛɹbiːənˈbiː; huawei ˈwɑːweɪ; xiaomi ˈʃaʊmi; nike ˈnaɪki; playstation ˈpleɪsteɪʃən; miz ˈmɪz; cetera ˈsɛɾəɹə; se ˈseɪ; miyah ˈmiːə;
  expectation ˌɛkspɛkˈteɪʃən; poetry ˈpoʊətɹi; transportation ˌtɹænspɚˈteɪʃən|ˌtɹænspɔːˈteɪʃən; inquiry ˈɪnkwəɹi|ɪnˈkwaɪəɹi; hooray hʊˈɹeɪ; dreamt ˈdɹɛmt; madman ˈmædmæn; phenomenon fɪˈnɑːməˌnɑːn|fɪˈnɒmɪnən; rehab ˈɹiːhæb; recap ˈɹiːkæp; resend ˌɹiːˈsɛnd; relocate ˌɹiːˈloʊkeɪt|ˌɹiːləʊˈkeɪt; biweekly ˌbaɪˈwiːkli; subcategory ˈsʌbkæɾəɡɔːɹi|ˈsʌbkætəɡəɹi;
  underestimate ˌʌndɚˈɛstɪmeɪt; overestimate ˌoʊvɚˈɛstɪmeɪt; psst ˈpst; brr ˈbɝ; alejandro ˌælɪˈhændɹoʊ; medellin ˌmɛdəˈjiːn; cartagena ˌkɑːɹɾəˈheɪnə; lucia luˈsiːə; nachos ˈnɑːtʃoʊz|ˈnætʃəʊz; buffet bəˈfeɪ|ˈbʊfeɪ; garçon ɡɑːɹˈsoʊn|ˈɡɑːsɒn; francois ˌfɹɑːnˈswɑː|ˈfɹɒnswɑː; pentagon ˈpɛntəˌɡɒn|ˈpɛntəɡən; gracias ˈɡɹɑːsiəs; diagnosed ˌdaɪəɡˈnoʊst|ˈdaɪəɡnoʊzd; contractor ˈkɒntɹæktɚ|kənˈtɹæktə; automobile ˈɔːɾəməˌbiːl; excused ɪkˈskjuːzd; intercourse ˈɪntɚkɔːɹs; intercom ˈɪntɚkɒm; multiply ˈmʌltɪplaɪ; upcoming ˈʌpkʌmɪŋ; southeast ˌsaʊθˈiːst; northeast ˌnɔːɹθˈiːst; southwest ˌsaʊθˈwɛst; northwest ˌnɔːɹθˈwɛst;
  arsehole ˈɑːɹsˌhoʊl; subpoena səˈpiːnə; theoretically ˌθiəˈɹɛɾɪkli|ˌθɪəˈɹɛtɪkli; kangaroo ˌkæŋɡəˈɹuː; hola ˈoʊlə; picasso pɪˈkɑːsoʊ|pɪˈkæsəʊ; oprah ˈoʊpɹə; linus ˈlaɪnəs; serum ˈsɪɹəm|ˈsɪəɹəm; boulevard ˈbʊləvɑːɹd|ˈbuːləvɑːd; guru ˈɡʊɹuː|ˈɡʊɹuː; mouthing ˈmaʊðɪŋ; espresso ɛˈspɹɛsoʊ; sheikh ˈʃeɪk; snowman ˈsnoʊmæn; nauseous ˈnɔːʃəs|ˈnɔːsiəs; yang ˈjæŋ; claus ˈklɔːz; mae ˈmeɪ; tae ˈteɪ; jae ˈdʒeɪ; wong ˈwɔːŋ|ˈwɒŋ; roberto ɹəˈbɛɹɾoʊ; antoine ænˈtwɑːn; sonia ˈsoʊnjə|ˈsɒniə; monroe mənˈɹoʊ; sofia soʊˈfiːə|ˈsəʊfiə; helena ˈhɛlənə; angelo ˈændʒəloʊ; luis luˈiːs; mafia ˈmɑːfiə|ˈmæfiə; frasier ˈfɹeɪʒɚ|ˈfɹeɪziə; donovan ˈdɒnəvən; nolan ˈnoʊlən; jerome dʒəˈɹoʊm; gotham ˈɡɒθəm; lorenzo ləˈɹɛnzoʊ; solomon ˈsɒləmən; montgomery məntˈɡʌməɹi; phyllis ˈfɪlɪs; marissa məˈɹɪsə; kobe ˈkoʊbi; plato ˈpleɪɾoʊ; celine sɪˈliːn;
  korea kəˈɹiːə|kəˈɹɪə; korean kəˈɹiːən|kəˈɹɪən; israel ˈɪzɹiəl|ˈɪzɹeɪl; virginia vɚˈdʒɪnjə; california ˌkælɪˈfɔːɹnjə; francisco fɹænˈsɪskoʊ; disneyland ˈdɪznilænd; tucson ˈtuːsɒn; la ˈlɑː; las ˈlɑːs|ˈlæs; los ˈlɔːs|ˈlɒs; li ˈliː; mi ˈmiː; que ˈkeɪ; eli ˈiːlaɪ; gabriel ˈɡeɪbɹiəl; louise luˈiːz; olivia əˈlɪviə; elena ˈɛlənə; lucas ˈluːkəs; carlos ˈkɑːɹloʊs|ˈkɑːlɒs; jonas ˈdʒoʊnəs; douglas ˈdʌɡləs; nicolas ˈnɪkələs; marcos ˈmɑːɹkoʊs|ˈmɑːkɒs; santos ˈsæntoʊs|ˈsæntɒs; judas ˈdʒuːdəs;
  rosa ˈɹoʊzə; rosie ˈɹoʊzi; josie ˈdʒoʊzi; megan ˈmeɪɡən|ˈmɛɡən; jose hoʊˈzeɪ; levi ˈliːvaɪ; luther ˈluːθɚ; isaac ˈaɪzək; moses ˈmoʊzɪz; caleb ˈkeɪləb; rudy ˈɹuːdi; damon ˈdeɪmən; murray ˈmɝi|ˈmʌɹi; isabelle ˈɪzəbɛl; isabella ˌɪzəˈbɛlə; eleanor ˈɛlənɔːɹ|ˈɛlənə; theresa təˈɹiːsə; christine kɹɪˈstiːn; irene aɪˈɹiːn; suzanne suːˈzæn; simone sɪˈmoʊn; schneider ˈʃnaɪdɚ; miranda mɪˈɹændə; diaz ˈdiːæz; mcgee məˈɡiː; xi ˈʃiː;
  accent ˈæksɛnt|ˈæksənt; across əˈkɹɔs|əˈkɹɒs; downstairs ˌdaʊnˈstɛɹz; downtown ˌdaʊnˈtaʊn; whatever wʌˈɾɛvɚ|wɒˈtɛvə; sandwich ˈsænwɪtʃ; handsome ˈhænsəm; retrograde ˈɹɛtɹəˌɡɹeɪd; libra ˈliːbɹə; caveman ˈkeɪvmæn; mailman ˈmeɪlmæn; repairman ɹɪˈpɛɹmæn; cameraman ˈkæmɹəmæn; handyman ˈhændimæn; hitman ˈhɪtmæn; spiderman ˈspaɪdɚmæn; oboe ˈoʊboʊ; reggae ˈɹɛɡeɪ; paprika pəˈpɹiːkə; shone ˈʃoʊn|ˈʃɒn;
  gonna ˈɡʌnə; dunno dəˈnoʊ; ma'am ˈmæm; yeah ˈjɛə|ˈjeə; eh ˈeɪ; nah ˈnæ|ˈnɑː; hmm ˈhm; hm ˈhm; mm ˈm; mmm ˈm; shh ˈʃ; sh ˈʃ; ew ˈiːuː; eww ˈiːuː; aww ˈɔː; ow ˈaʊ; uhh ˈʌ; umm ˈʌm; ooh ˈuː; oooh ˈuː`);

const TO_UK: [RegExp, string][] = [[/oʊ/g, "əʊ"], [/ɾ/g, "t"], [/ɚ/g, "ə"], [/ɝ/g, "ɜː"], [at("ɛɹ(?=V)"), "eəɹ"], [at("(ɔː|ɑː)ɹ(?!V)"), "$1"], [at("ɛɹ(?!V)"), "eə"], [at("ɪɹ(?!V)"), "ɪə"], [at("ʊɹ(?!V)"), "ʊə"]];
const FLAP = at("(?<=V|ː)t$");
/** De la escritura común a la de cada acento. */
function local(ipa: string, us: boolean): string {
  const [a, b = a] = ipa.split("|");
  return us ? a.replace(/ɒ/g, "ɑː").replace(/ɔː(?!ɹ)/g, "ɔ") : TO_UK.reduce((t, [from, to]) => t.replace(from, to), b);
}
/** «interrupted» sale de «interrupt»; «husband's», de «husband». */
function inflect(ipa: string, end: string, us: boolean): string {
  if (!us && end === "ing" && /[əɔɑɜ]ː?$/.test(ipa)) return `${ipa}ɹɪŋ`;
  if (/s/.test(end)) return ipa + (/[szʃʒ]$/.test(ipa) ? "ɪz" : /[ptkfθ]$/.test(ipa) ? "s" : "z");
  if (end === "ed" && !/[td]$/.test(ipa)) return ipa + (/[pkfθsʃ]$/.test(ipa) ? "t" : "d");
  return (us ? ipa.replace(FLAP, "ɾ") : ipa) + (end === "ing" ? "ɪŋ" : "ɪd");
}

/** Lo que ya está en FIX, también en plural, posesivo, pasado o gerundio. */
function fixed(w: string, us: boolean): string | undefined {
  if (w in FIX) return local(FIX[w], us);
  const m = w.match(/^(.{3,}?)('s|s'|ies|s|ed|ing)$/);
  const base = m && [m[1], m[1] + (m[2] === "ies" ? "y" : /[ed]/.test(m[2]) ? "e" : "")].find((b) => b.length > 3 && b in FIX);
  const ipa = base && local(FIX[base], us);
  return ipa ? inflect(ipa, m[2] === "ies" ? "s" : m[2], us) : undefined;
}

// ───────────── Palabras con dos pronunciaciones ─────────────

/** espeak sabe las dos lecturas: detrás de «the» da la de nombre o adjetivo (0) y detrás de «to», la de verbo (1). */
const BOTH = words(`abuse house close use refuse record object project present progress protest permit conduct conflict contract contrast convert convict contest desert escort exploit export extract implant increase insert pervert rebel refund suspect
  survey transfer transport update upgrade upset compound console torment misuse construct defect digest live wind tear bow
  separate estimate graduate appropriate approximate coordinate deliberate elaborate moderate associate delegate duplicate initiate isolate advocate animate aggregate designate articulate degenerate subordinate affiliate syndicate`);
/** Las que espeak no distingue o dice mal, escritas «0/1»; con «|», EE. UU. y Reino Unido. */
const PAIR = table(`perfect ˈpɝfɪkt/pɚˈfɛkt; produce ˈpɹoʊduːs/pɹəˈduːs|ˈpɹɒdjuːs/pɹəˈdjuːs; excuse ɪkˈskjuːs/ɪkˈskjuːz; subject ˈsʌbdʒɪkt/səbˈdʒɛkt; import ˈɪmpɔːɹt/ɪmˈpɔːɹt; decrease ˈdiːkɹiːs/dɪˈkɹiːs; insult ˈɪnsʌlt/ɪnˈsʌlt; reject ˈɹiːdʒɛkt/ɹɪˈdʒɛkt;
  resume ˈɹɛzəmeɪ/ɹɪˈzuːm|ˈɹɛzjʊmeɪ/ɹɪˈzjuːm; invite ˈɪnvaɪt/ɪnˈvaɪt; combine ˈkɒmbaɪn/kəmˈbaɪn; transform ˈtɹænsfɔːɹm/tɹænsˈfɔːɹm; discount ˈdɪskaʊnt/dɪˈskaʊnt; recall ˈɹiːkɔːl/ɹɪˈkɔːl; alternate ˈɔːltɚnət/ˈɔːltɚneɪt|ɔːlˈtɜːnət/ˈɔːltəneɪt; dove ˈdʌv/ˈdoʊv; sow ˈsaʊ/ˈsoʊ;
  read ˈɹiːd/ˈɹɛd; lead ˈliːd/ˈlɛd; minute ˈmɪnɪt/maɪˈnuːt|ˈmɪnɪt/maɪˈnjuːt; content ˈkɒntɛnt/kənˈtɛnt; invalid ɪnˈvælɪd/ˈɪnvəlɪd; wound ˈwuːnd/ˈwaʊnd; row ˈɹoʊ/ˈɹaʊ; bass ˈbeɪs/ˈbæs; does ˈdʌz/ˈdoʊz; used ˈjuːzd/ˈjuːst; polish ˈpɒlɪʃ/ˈpoʊlɪʃ; learned ˈlɝnd/ˈlɝnɪd; blessed ˈblɛst/ˈblɛsɪd; supposed səˈpoʊzd/səˈpoʊst`);
/** Aquí 0 y 1 no son nombre y verbo: solo valen sus propias reglas. */
const OWN = words("read lead minute content invalid wound row bass does used polish learned blessed supposed");
/** Sin pistas alrededor, la lectura más frecuente es la 1. */
const MOSTLY_1 = words("closes use uses refuse refuses produce produces progresses excuse convert converts reject rejects invite invites combine combines transform transforms insert extract exploit construct digest resume recall upset upsets live tear sow initiate isolate animate designate coordinate articulate");

/** Grupos de palabras que las reglas citan por su nombre en mayúsculas. */
const GROUP: Record<string, string> = {
  AUX: "to|will|would|can|could|should|shall|may|might|must|do|does|did|(?:do|does|did|ca|could|wo|would|should|must)n't|cannot|[a-z]+'(?:ll|d)|let's|please|gonna|wanna|gotta|helps?|helped",
  SUBJ: "i|you|we|they|who|people|police|children|kids|men|women|parents|students|experts|others",
  BE: "am|is|are|was|were|be|been|being|(?:is|are|was|were)n't|ain't|[a-z]+'(?:re|m)|(?:he|she|it|that|who|what|there|here|everything|everyone)'s",
  HAVE: "have|has|had|having|(?:have|has|had)n't|[a-z]+'ve",
  DET: "a|an|the|my|your|his|her|its|our|their|this|that|these|those|some|any|no|every|each|another|both|whose|what|more|most|much|many|other|WORD(?<!\\b(?:let|it|he|she|that|what|who|there|here|how|where))'s|[a-z]+s'",
  PREP: "of|in|on|at|by|with|from|for|about|into|under|between|without|against|during|like|as|than|per|via|through",
  OBJ: "a|an|the|my|your|his|her|its|our|their|this|that|these|those|it|them|him|me|us|you|everything|something|anything|nothing|someone|anyone|everyone|what|how|all|both|[a-z]+sel(?:f|ves)",
  ADV: "never|always|also|just|still|even|not|really|ever|only|then|already|often|sometimes|now|soon|[a-z]+ly",
  ADJ: "good|great|bad|new|old|big|small|first|last|next|best|worst|same|own|only|such|high|low|long|real|main|final|whole|world|personal|fresh|local|lame|poor",
  PRON: "i|you|he|she|it|we|they|anyone|someone|anybody|everybody|everyone",
  NAME: "[A-Z][a-z']+",
  WORD: "[A-Za-z']+",
};
const expand = (s: string): string => s.replace(/[A-Z]{2,}/g, (g) => (g in GROUP ? `(?:${expand(GROUP[g])})` : g));
type Rule = [RegExp, 0 | 1];
/** Cada renglón: la lectura y una expresión sobre «antes _ después», con «,» en cada pausa. Vale la primera que encaje. */
const rules = (s: string): Rule[] => s.trim().split(/\n\s*/).map((l) => [new RegExp(` ${expand(l.slice(2))} `.replace(/_ \(\?!(.*)\) $/, "_ (?!(?:$1) )")), +l[0] as 0 | 1]);

const GENERIC = rules(`1 (do|does|did|will|would|can|could|should|(?:do|does|did|ca|wo|could|would|should)n't) PRON (ADV )*_
  0 BE PRON (ADV )*_
  1 (let|lets|help|helps|helped) (me|us|him|her|it|them|you|people) (ADV )*_
  1 (AUX|SUBJ|which) (ADV )*_
  0 (BE|HAVE|DET|PREP|ADJ) (ADV )*_
  0 (DET|PREP) WORD(?<![^siu']s) _
  1 _ OBJ
  1 [a-z]+[^siu']s (that )?(ADV )*_
  0 _ (of|is|was|are|were|has|had|will)`);
/** Lo mismo para las formas en -s: «she records», «the records». */
const GENERIC_S = rules(`1 (he|she|it|who|which|that|this|one|everyone|everybody|someone|somebody|nobody|NAME) (ADV )*_
  0 (DET|PREP|BE|HAVE|AUX|ADJ) _
  0 _ (of|are|were|have|that|and|,)
  1 (a|an|the|my|your|his|her|its|our|their|this|that|each|every) (WORD )?WORD(?<![^siu']s) _
  1 _ OBJ
  0 _ (of|is|was|are|were|have|had|will)`);
const RULES: Record<string, Rule[]> = {
  read: rules(`0 (BE|a|the|as|,) _ (only|write)
    0 , (?:(?:and|or|then|please|just|always|never) )?_ (?!by|to by|in)
    1 (BE|HAVE|get|got|gets|[a-z]+'d) (ADV |well |much )*_
    1 (HAVE) (PRON|DET WORD) (ADV )*_
    1 _ (aloud )?by
    0 (AUX|let's|suggests? (?:you|PRON)|ima|people|actually|quick|fast|good|great) (ADV )*_
    0 (do|does|did|will|would|can|could|should|(?:do|does|did|ca|wo|could|would|should)n't|let|make|makes|made|help|watch|hear|see|saw) (DET )?WORD (ADV )*_
    1 (he|she|it|who|NAME|sign|signs|label|labels|note|headline) (ADV )*_
    0 _ (receipts?|lengths?|through)
    0 (a|an|good|great|quick|easy|fun|fast|long|short|light|hard|WORDing) _ (?!OBJ|about|to me)
    1 (?:my|your|his|her|its|our|their|the|this|that|each|every) (WORD )?(?!(?:people|children|men|women|police|kids) )WORD(?<![^siu']s) _ (?!,)
    0 _ (WORD ){0,4}(every|daily|usually|a lot)
    0 (if|whenever|unless|until|while) (i|we|they|you) (ADV )*_
    1 _ (WORD ){0,4}(yesterday|ago|last (?:night|week|month|year)|once)
    1 (WORDed|went|came|sat|got|took|found|had|was|saw|told|began) (WORD ){0,5}(and|then) (ADV )*_
    1 (DET) (WORD )?WORD(?<![^siu']s) _ (?!,)
    1 (i|we|they|you) (ADV )*_ (my|his|her|their)
    1 (i|we|they) (ADV )*_ OBJ
    0 (never|always|usually|often|almost) _
    1 (i|we) (ADV )*_ (about|somewhere|in|on|one|some)
    1 , (?!(?:please|just|always|never|then|now|people|children|kids|men|women|and|or|to|i|you|we|they|when|if) )[a-z]+(?<![^siu']s) _ OBJ`),
  live: rules(`1 long _
    0 _ (music|shows?|streams?|streaming|tv|television|broadcasts?|performances?|concerts?|bands?|audiences?|events?|coverage|videos?|versions?|recordings?|albums?|feeds?|chats?|action|wires?|animals?|sessions?|sets?|news|reports?|sports?|demos?|calls?|entertainment|studio|theat(?:er|re)|ammunition|ammo|rounds?|interviews?|updates?|commentary|match|matches|games?|bait|birth|dates|crowd|nation|blog|wallpaper|translation|captions?|chicken|fire|grenades?|bombs?|virus|cells?|tour|stage)
    0 (BE|go|goes|going|went|gone) (PRON )?(ADV )*_
    1 (let|lets|make|makes|help|helps|helped) (me|us|him|her|it|them|people) _
    0 (to you|for you|it|them|him|her|us|me|this) _
    0 (perform|play|record|broadcast|air|stream|sing|watch|appear|show|report|tweet)(?:s|ed|ing)? (WORD ){0,3}_
    0 (sang|sung|shown|coming|brought|broadcast|seen|saw|see|worldwide) (WORD ){0,2}_
    1 (AUX|SUBJ|that|which) (ADV )*_
    0 (DET|PREP|ADJ|two|three|first|and|or) _ (?!in|with|here|there|on|at|and|together|alone|like|off|by|near|for|next|,|WORDly)
    0 _ (oaks?|flies|aid|to (?:an|the) audience|from new)
    0 , _ (from|at|on|in)`),
  lives: rules(`1 (he|she|it|who|that|one|everyone|everybody|nobody|somebody|someone|NAME) (ADV )*_
    0 (DET|PREP|ADJ|two|three|four|five|nine|all|human|private|past|daily|everyday|sav(?:e|es|ed|ing)|los(?:e|t|ing)|costs?|risk(?:ed|ing)?|ruin(?:ed|ing|s)?|chang(?:e|ed|es|ing)|tak(?:e|en|es|ing)|took|claimed|destroy(?:ed|s|ing)?|touch(?:ed|es|ing)?|improv(?:e|ed|es|ing)|people's) _
    1 _ (in|on|at|with|here|there|alone|next|near|by|under|across|down|up|inside|outside|together|nearby|within|among|off|and works)
    1 (now|currently|still|presently) _`),
  lead: rules(`1 _ (pipes?|paints?|poisoning|poison|pencils?|balloons?|bullets?|weights?|acid|free|based|exposure|levels|contamination|shot|sheets?|glass|aprons?|content|oxide|batter(?:y|ies)|pellets?|mines?|mining|ore|crystal|solder|toxicity|dust)
    1 (contain(?:s|ed|ing)?|like|red|white|molten|liquid|pure|metallic|into|(?:mercury|arsenic|copper|zinc|tin|iron|asbestos|gold)(?: and| or)?) _
    1 _ in (?:the |our |their |your )?(water|paint|blood|pipes|soil|gasoline|petrol|air|drinking)
    1 (of|with|in|as|from) _ (,|and|or|in|is|was|from|constructed)
    1 , _ (is|has|was) (?!by|vocal|sing)`),
  close: rules(`0 _ (to|enough|together|friends?|family|relatives?|relationships?|ties|calls?|contact|attention|range|proximity|look|ups?|second|quarters|combat|encounters?|match|race|games?|associates?|ally|allies|shave|watch|eye|knit|personal|neighbou?rs?|as|behind)
    0 (get|gets|getting|got|come|comes|came|coming|stay|stays|stayed|staying|keep|keeps|kept|hold|sit|sat|stand|stood|so|too|very|pretty|that|this|how|as|quite|real|look|draw|feel|felt|nowhere|anywhere|even|it|them|him|her|me|us) (ADV )*_ (?!the|your|my|his|her|our|their|down)
    1 _ (down|off|out|at|early|soon|tomorrow|tonight)`),
  house: rules(`1 (to|can|could|will|would|should|must) (PRON )?(ADV )*_ (OBJ|up|more|over|WORDs)
    1 (they|we|that|which) _ (?!,|of|is|was|and|party|music)
    0 _`),
  upset: rules(`0 (a|an|the|big|major|huge|stomach|another) _
    1 _`),
  record: rules(`1 (press|pressed|hit|click|clicked) _`),
  objects: rules(`1 _ to`),
  refuse: rules(`0 _ (collection|management|disposal|dump|dumps|bins?|bags?|trucks?|collectors?|and)
    1 _ to
    0 (household|garbage|dumping|WORDed) _`),
  refuses: rules(`1 _ to`),
  extract: rules(`0 (vanilla|almond|lemon|plant|yeast|malt|short|WORD's) _`),
  rebel: rules(`1 _ against`),
  graduate: rules(`1 _ (from|early|together)`),
  alternate: rules(`1 _ between`),
  elaborate: rules(`1 _ on`),
  perfect: rules(`0 _ (?!OBJ|and)`),
  produce: rules(`0 _ (section|aisle|market|department|stand)`),
  use: rules(`0 (didn't|did|did PRON) (ADV )*_ to
    0 (put|puts|putting|multi|single|dual|daily|personal|drug|water|land|energy) (it |them )?(to |to good )?_
    0 (mak(?:e|es|ing)|made) _`),
  excuses: rules(`0 (make|makes|making|made|no|and) _`),
  wind: rules(`0 (DET|PREP|strong|cold|high|solar|and) _
    1 _ (up|down|back|around|through|forward)`),
  winds: rules(`0 _ (up )?(to|of)
    0 (DET|PREP|strong|high|heavy|gusty|north|south|east|west|trade|cold|warm) _
    1 _ (up|down|through|around|its|along|back|between|past|over)`),
  wound: rules(`1 _ (up|down|around|round|tight|tightly|back|through|its|onto)
    0 (DET|PREP|AUX|and|flesh|stab|gunshot|bullet|knife|head|open) _
    1 (HAVE|BE|he|she|it|we|they|i|you|tightly|loosely|hand|custom|wire) (ADV )*_`),
  tear: rules(`0 _ (gas|drops?|ducts?|stained|jerker|jerkers|filled|streaked|rolled|rolling|fell|ran|rolls|solution|in (?:my|your|his|her|their|the|both) eyes?|down (?:my|your|his|her|their) (?:cheeks?|face))
    1 _ (in|of|sheets?|proof|resistant|up|down|apart|off|out|away|into|open|through)
    1 _ (sheet|gas mask|you|me|him|her|them|us|it)
    0 (single|every|each|sad|one) _
    1 (ACL|MCL|suffered a|muscle|ligament|meniscus|cartilage|cuff|labrum|retinal|partial|complete|hamstring|tendon|and) _`),
  tears: rules(`0 _ (of|in|from|up (?:,|when|every|at|just|whenever))
    1 (he|she|it|who|that|NAME) (ADV )*_
    1 _ (OBJ|apart|off|open|into|through|away)`),
  bow: rules(`0 (arrows?|violin|cello|archers?|draw|drew|drawn)
    0 _ (and arrows?|ties?|tied|legged|hunting|hunters?|string|fishing|window)
    1 (AUX|SUBJ|tak(?:e|es|ing|en)|took|and) (WORD ){0,2}_
    1 (deep|low|slight|polite|respectful|formal|final|starboard|port|bulbous) _
    1 _ (down|out|before|to|your|his|her|their|our|my|wow|section|shock|guns?|doors?|first|and stern|or stern|waves?|thrusters?|of (?:the|a) (?:ship|boat|vessel|gondola|canoe|yacht|ferry))
    1 (in|at|by|off|of|over|under|across|beyond) (the|her) _
    1 (ship's|ships?|boats?|vessels?|stern|hull|torpedo|starboard|deck|sinking|sank|anchor)`),
  bows: rules(`1 (he|she|it|who|NAME) (ADV )*_
    1 _ (down|out|before|to|his|her)`),
  minute: rules(`1 _ (details?|amounts?|quantit(?:y|ies)|particles?|traces?|differences?|changes?|variations?|fractions?|organisms?|scale|size|pieces?|portions?|creatures?|insects?|teeth|dots?|glands?)
    1 (species of|genus of|series of|very|extremely|incredibly|so) _`),
  content: rules(`0 (DET|PREP|make|makes|making|create|creates|creating|post|watch|video|web|new|adult|digital|original|media|online|great|good) _
    1 (BE|feel|feels|felt|feeling|seem|seems|seemed|perfectly|quite|fairly|remain|remained|heart's) (ADV )*_
    1 _ (with|to (?:be|let|just|sit|stay|live|do|have|leave|keep|watch|wait)|OBJ)`),
  invalid: rules(`1 (a|an|the|my|his|her|your|confirmed|permanent|chronic|become an|helpless) _ (,|and|for|who|until|since|wife|husband|mother|father|brother|sister|son|daughter|with|at|from|is|was|in|by|corps)`),
  learned: rules(`1 _ (man|men|woman|scholars?|persons?|friend|judge|professor|monks?|counsel|colleagues?|gentleman|fellow|societ(?:y|ies)|master|monarchs?)`),
  blessed: rules(`1 (the|o|oh|every|this|that|whole|most|our|my) _ (?!with|by|to)
    1 _ (virgin|mother|day|event|sacrament|lord|trinity|mary|are|be|is|souls?|saint|relief|thing|ones?|hope|man)`),
  row: rules(`1 (had|having|have|huge|blazing|big|massive|political|diplomatic|furious|bitter) (a |an )?_ (,|over|about|with|between|again)
    1 _ (over|erupts|erupted)`),
  bass: rules(`1 _ (fishing|fisherm[ae]n|boats?|pro|fish|lake|tournaments?|fillets?)
    1 (lake|river|pond|fisherman|fishermen|hook|fillet)
    1 (sea|largemouth|smallmouth|striped|mouth|catch|catching|caught|fish|fishing for|rock|freshwater|fried|grilled|chilean|trout and|pound) (a |some |the )?_`),
  dove: rules(`0 (DET|ADJ|white|turtle|mourning|river) _
    1 _ (in|into|down|deep|under|off|right|for|headfirst|head|straight|back|beneath|through|to|out|from)
    1 (he|she|i|we|they|it|who|NAME) (ADV )*_`),
  does: rules(`1 (bucks and|stags and|fawns and|two|three|several|pregnant) _ (,|and|are|were)`),
  supposed: rules(`1 _ to`),
  progresses: rules(`1 _`),
  Polish: rules(`0 , _ OBJ
    1 _`),
  used: rules(`1 (get|gets|getting|got|gotten|become|became|grow|grew) (ADV )*_ to
    1 BE (ADV )*_ to (OBJ|WORDing)
    0 (BE|HAVE|can be) (ADV )*_ to
    1 _ to`),
};

/** `t`: de qué trozo escrito viene; `gap`: detrás hay una pausa; `loud`: escrita en mayúsculas para subrayarla; `mid`: el texto empieza ahí, pero la frase venía de antes. */
type Spoken = { w: string; t: number; gap: boolean; loud: boolean; name: boolean; mid?: boolean };

/** «antes _ después», con cinco palabras a cada lado. Los nombres propios conservan la mayúscula. Al empezar va una pausa, y «… ,» si la frase venía de antes. */
function around(W: Spoken[], i: number): string {
  const from = Math.max(0, i - 5);
  return ` ${from ? "" : W[0].mid ? "… , " : ", "}${W.slice(from, i + 6).map((x, k) => (from + k === i ? "_" : x.name ? x.w[0].toUpperCase() + x.w.slice(1) : x.w) + (x.gap ? " ," : "")).join(" ")}${i + 6 >= W.length ? " ," : ""} `.replace(/ , , /g, " , ");
}

/** De dónde sale una forma de dos lecturas: «records» → «record»; las demás, nada. */
const twoWays = (w: string): string | undefined => [w, w.replace(/('s|s)$/, "")].find((b) => BOTH.has(b) || b in PAIR);
/** Cuál de las dos lecturas toca: 0 o 1. */
function which(W: Spoken[], i: number): 0 | 1 {
  const { w } = W[i], base = twoWays(w)!, text = around(W, i);
  if (w.endsWith("'s") || (base !== w && OWN.has(base))) return 0;
  const hit = [...(RULES[w] ?? []), ...(OWN.has(w) ? [] : base === w ? GENERIC : GENERIC_S)].find(([re]) => re.test(text));
  return hit ? hit[1] : MOSTLY_1.has(w) ? 1 : 0;
}

// ───────────── Palabras sin fuerza: el ritmo del inglés ─────────────

/** Van de paso en la frase, sin acento: la forma débil y, si la vocal cambia, la plena. Todo lo demás se dice con fuerza. */
const SOFT = table(`a ə/eɪ; an ən/æn; the ðə/ðiː; to tə/tuː; into ˈɪntə/ˈɪntuː; onto ˈɒntə/ˈɒntuː; of əv/ʌv|əv/ɒv; for fɚ/fɔːɹ; from fɹəm/fɹʌm|fɹəm/fɹɒm; at ət/æt; as əz/æz; than ðən/ðæn; and ən/ænd; but bət/bʌt; or ɔːɹ; nor nɔːɹ; if ɪf; in ɪn; on ɒn; by baɪ; with wɪð; that ðət/ðæt; so soʊ; some səm/sʌm; just dʒəst/dʒʌst;
  i aɪ; you juː; ya jə; he hiː; she ʃiː; it ɪt; we wiː; they ðeɪ; me miː; him hɪm; her hɚ/hɝ; us əs/ʌs; them ðəm/ðɛm; 'em əm; my maɪ; your jɚ/jɔːɹ|jɔːɹ; his hɪz; its ɪts; our aʊɚ; their ðɛɹ; there ðɛɹ; who huː; which wɪtʃ;
  is ɪz; are ɑːɹ; am əm/æm; was wəz/wʌz|wəz/wɒz; were wɚ/wɝ; be biː; been bɪn|biːn; do duː; does dʌz; did dɪd; have həv/hæv; has həz/hæz; had həd/hæd; will wɪl; would wʊd; can kən/kæn; could kʊd; should ʃʊd; shall ʃəl/ʃæl; must məst/mʌst; may meɪ; might maɪt;
  i'm aɪm; you're jɚ/jɔːɹ|jɔːɹ; he's hiːz; she's ʃiːz; it's ɪts; we're wɪɹ; they're ðɛɹ; i've aɪv; you've juːv; we've wiːv; they've ðeɪv; i'll aɪl; you'll juːl; he'll hiːl; she'll ʃiːl; it'll ɪɾəl; we'll wiːl; they'll ðeɪl; that'll ðæɾəl; i'd aɪd; you'd juːd; he'd hiːd; she'd ʃiːd; it'd ɪɾəd; we'd wiːd; they'd ðeɪd; that'd ðæɾəd;
  that's ðæts; there's ðɛɹz; there're ðɛɹɚ; let's lɛts; who's huːz; who'd huːd; who'll huːl; who've huːv; i'd've aɪdəv; should've ʃʊdəv; would've wʊdəv; could've kʊdəv; might've maɪɾəv; must've mʌstəv; et ɛt; 'cause kəz; cos kəz; 'til tɪl; 'n' ən`);
const DONE = "(?:(?:never|ever|always|already|just|also|not|really|only|even|still|all|both|since|long|[a-z]+ly) )*(?:been|had|done|gone|made|seen|got|gotten|taken|given|come|become|left|lost|met|heard|said|told|found|put|set|cut|hit|hurt|let|read|written|spoken|known|thought|bought|brought|taught|caught|built|sent|spent|kept|slept|felt|won|run|begun|shown|grown|flown|drawn|thrown|worn|torn|sworn|eaten|fallen|broken|chosen|driven|forgotten|hidden|risen|stolen|frozen|woken|beaten|bitten|ridden|held|led|paid|sold|understood|stood|sung|drunk|sunk|stuck|struck|dealt|meant|proven|learnt|fought|laid|shot|shut|quit|better|[a-z]+[^e]ed)";
Object.assign(GROUP, { DONE, SELF: "i|you|he|she|it|we|they|there|the|a|an|my|your|his|her|its|our|their|this|these|those|people|(?:every|some|any|no)(?:one|body|thing)|NAME" });
/** Cuándo una de esas palabras sí lleva fuerza (1) o no (0). Sin regla que encaje, no la lleva. */
const FORCE: Record<string, Rule[]> = {
  can: rules(`1 (a|the|every|trash|garbage|beer|soda|tin|spray|gas|paint) _
    1 (this|that|each|one) _ (of|is|was|in|on|opener)
    1 _ (,|not|and|or|but)`),
  do: rules(`1 (to|will|would|can|could|should|must|might|may|[a-z]+'(?:ll|d)|[a-z]+n't|never|always|just|only|i|you|we|they) _
    1 _ (?:the|a) WORD ,
    1 _ (,|it|this|not|something|nothing|anything|everything|so|well|better|good|more|me|your|my)
    0 _ (SELF|any|some|all|many|most|both|WORDs)
    1 _`),
  does: rules(`1 (he|she|it|that|this|what it|who) _
    1 _ (,|it (?:,|for|to|with)|not)`),
  did: rules(`1 (i|you|he|she|it|we|they|who|that|NAME) _
    1 _ (,|it (?:,|for|to|with|again|anyway|because)|not)`),
  have: rules(`1 _ (limited|unlimited|mixed|talented|advanced|detailed|combined|related|added|unfinished|naked) (WORDs|time|access|space|experience|information)
    0 _ DONE
    0 _ (i|you|he|she|we|they|anyone|anybody|someone|somebody|everyone|everybody|nobody|NAME) (,|DONE)
    1 … , _ it
    0 , _ (it|(?:the|my|your|his|her|our|their|this|that|these|those) (?:WORD )?WORD) DONE
    1 _`),
  that: rules(`1 _ (night|day|morning|afternoon|evening|week|month|year|time|way|part|story)
    0 (?!(?:and|or|but|BE|PREP|all|do|did|does|doing|done|say|said|see|hear) )(?:WORD|… ,) _ (SELF|there's|what|if|when|no|nobody|nothing|all|some|one|[a-z]+'(?:re|ve|ll|d|m)|(?:he|she|it)'s)
    0 ((?:warn|claim|announce|report|suggest|believe|realize|realise|ensure|insist|argue|confirm|explain|agree|conclude|admit|prove|hope)(?:s|d|ed)?|such|so|hoping|(?:tell|tells|told|telling|show|shows|showed|promise|promised|remind|reminds) (?:me|you|him|her|us|them|everyone|people)) _ (?!,|BE|AUX|was|one)
    0 , _ (the|a|an|my|his|her|our|their|there|(?:he|she|we|they)(?:'[a-z]+)?)
    0 (?:some|any|no|every)(?:thing|one|body) _ (?!,)
    0 (so|now|(?:WORD|… ,) (?:is|was)|fact|sure|glad|afraid|sorry|happy|know|think|say|said|means?) _ (SELF|[a-z]+'(?:re|ve|ll|d|m)|(?:he|she|it)'s)
    0 (?!(?:and|or|but|if|so|BE|AUX|PREP|think|thinks|thought|know|knew|knows|say|says|said|see|hope|bet|guess|mean|means|like|because|when|what|how|why|where|believe|sure) )(?:WORD|… ,) _ (BE|HAVE|will|would|can|could|should|might|may|must|does|did|do|(?:wo|did|do|does|ca|could|would|should)n't|makes?|made|comes?|came|goes|went|says|said|takes?|took|gets?|got|gives?|gave|needs?|means?|keeps?|kept|works?|looks?|feels?|happens?|matters|lives?|lies|left|led|shook|began|became|brought|held|[a-z]+[^e]ed)
    1 _`),
  so: rules(`1 _ (many|much|few|little)
    0 , _
    0 _ (,|that|SELF|[a-z]+'(?:re|ve|ll|d|m|s)|what|when|if|why|how|where|to|as)
    1 _`),
  there: rules(`0 (is|are|was|were|be|been|will|(?:is|are|was|were|wo)n't) _
    0 _ (BE|HAVE|will|would|can|could|should|might|may|must|won't|can't|seems?|used|goes|go|comes)
    1 _`),
  some: rules(`1 _ (,|of|are|were|BE|HAVE|AUX|say|people say|home)`),
  him: rules(`1 (it's|that's|this is|it was|that was|be) _ ,`),
  his: rules(`1 _ (,|for|is|was|are|were|will|has|had|and|or|but|at|to|with|from|too)`),
  who: rules(`0 (WORD|…) , _
    1 (,|and|but|so|know|knows|see|guess|about|ask|tell|me) _`),
};
FORCE.has = FORCE.had = FORCE.have;
FORCE.which = FORCE.who;
FORCE.her = FORCE.him;
/** Al final de la frase o ante una pausa: el auxiliar lleva fuerza («Yes, I can»); la preposición, solo su vocal plena («Who is it for?»). */
const LAST_LOUD = words("is are am was were do does did have has had will would can could should shall must may might be been that there some in on which who");
const LAST_FULL = words("to into onto of for from at as than but and or with by just");

/** «I should have known»: casi «should of». */
const WOULD_HAVE = new RegExp(` (?:would|could|should|might|must|may|will|(?:would|could|should|might)n't)(?: [a-z]+)? _ ${DONE} `);

/** Cómo suena aquí una palabra de SOFT; `next` es lo que suena detrás, sin pausa. */
function soft(W: Spoken[], i: number, next: string, us: boolean): string {
  const { gap, loud } = W[i], w = key(W[i].w), [, a, b = a] = local(SOFT[w], us).match(/^([^/]+)(?:\/(.+))?$/)!, vowel = START.test(next), text = around(W, i);
  if (loud || W.length === 1) return b.replace(/^(?!ˈ)/, "ˈ");
  const force = FORCE[w]?.find(([re]) => re.test(text))?.[1];
  if (gap || i === W.length - 1) return force || LAST_LOUD.has(w) ? b.replace(/^(?!ˈ)/, "ˈ") : LAST_FULL.has(w) ? b : a;
  if (/ha(ve|s|d)$/.test(w)) {
    if (/ _ to /.test(text)) return { have: "ˈhæf", has: "ˈhæs", had: "ˈhæd" }[w]!;
    if (w === "have" && WOULD_HAVE.test(text)) return "əv";
  }
  if (force) return `ˈ${b}`;
  if (vowel && /^(the|to|into|onto)$/.test(w)) return b.replace("uː", "ʊ").replace("iː", "i");
  return vowel && w === "and" ? "ənd" : a;
}

/** Cómo se llama cada letra: «FBI» → «ˌɛfˌbiːˈaɪ». */
const LETTER = table("a eɪ; b biː; c siː; d diː; e iː; f ɛf; g dʒiː; h eɪtʃ; i aɪ; j dʒeɪ; k keɪ; l ɛl; m ɛm; n ɛn; o oʊ; p piː; q kjuː; r ɑːɹ; s ɛs; t tiː; u juː; v viː; w dʌbəljuː; x ɛks; y waɪ; z ziː|zɛd");
const TO_SPELL = /^(\p{Lu}+)('?s)?$/u;
function letters(w: string, us: boolean): string {
  const [, caps, end] = w.match(TO_SPELL)!;
  const ipa = [...caps.toLowerCase()].filter((c) => c in LETTER).map((c, k, all) => (k === all.length - 1 ? "ˈ" : "ˌ") + local(LETTER[c], us)).join("");
  return end ? inflect(ipa, "s", us) : ipa;
}

// ───────────── La frase ─────────────

const TAG = /<\/?[a-z]{1,4}>/gi;
/** «sí—no» y «actor/director» son dos trozos aunque no lleven espacio. */
const GLUED = /(?<=\p{L}{2}(?:[—–/]|--|…|\.{2,}))(?=["'“‘(]?\p{L}{2})/u;
const LEFT = /^(?:[^\p{L}\p{N}$€£¥#&+=@%°½¼¾⅓⅔'’.-]|['’](?!(?:em|cause|til|round|bout|n|\d\ds)(?!\p{L}))|\.(?!\d)|-(?!\d))+/iu, RIGHT = /[^\p{L}\p{N}$€£¥¢%°+#½¼¾⅓⅔]+$/u;

/** Se buscan tal cual: «it's». En las demás, «'s» es posesivo y sobra: «John's» → «John». */
const CONTRACTED = /^(?:it|he|she|that|what|who|where|there|here|how|when|why|let|(?:every|some|any|no)(?:one|body|thing))'s$/i;

type Piece = { text: string; word: string };
/** Los trozos escritos de una frase y todo lo que se dice al leerlos. */
function listen(sentence: string, uk: boolean): { pieces: Piece[]; W: Spoken[] } {
  const raw = sentence.split(/\s+/).filter(Boolean).flatMap((s) => (/[@:]|www\.|\.\p{L}{2,}\//u.test(s) || s.toLowerCase() in UNIT ? [s] : s.split(GLUED)));
  const core = raw.map((s) => s.replace(TAG, "").replace(/[’ʼ`]/g, "'").replace(LEFT, "").replace(RIGHT, (m) => (m === "&" ? m : "")));
  const mixed = /\p{Ll}/u.test(core.filter((s) => s.length > 1).join("")) || core.filter(Boolean).length < 2, W: Spoken[] = [];
  const titled = core.length > 3 && core.filter((s) => /^\p{Lu}/u.test(s)).length > core.length / 2;
  const pieces = raw.map((text, t): Piece => {
    const s = core[t], low = s.toLowerCase(), tail = s ? text.slice(text.lastIndexOf(s.at(-1)!) + 1) : text, dot = /^\./.test(tail);
    const first = !t || W.at(-1)?.gap !== false, name = /^\p{Lu}\p{Ll}/u.test(s) && !/^I'|n't$/.test(s);
    const said = !s || /[^\P{L}\p{Script=Latin}]/u.test(s) ? "" : /^w\/o?[,.]?$/i.test(text) ? (/o/i.test(text) ? "without" : "with") : /^\p{L}{2,}in['’]/u.test(text) && !CONTRACTED.test(s) ? `${low}'` : spoken(s, first ? "" : core[t - 1], /[,;:!?]/.test(tail) ? "" : (core[t + 1] ?? ""), dot, !mixed, uk).trim();
    const list = said.split(/\s+/).filter(Boolean), short = low in SHORTHAND || (dot && s in DOTTED);
    const pause = /[,;:!?…)\]—–]/.test(tail) || (/\./.test(tail) && !(dot && (short || /^\p{L}$/u.test(s) || said === "number"))) || /^[(\[—–]|^-$/.test(raw[t + 1] ?? "");
    const loud = (mixed && CAPS.test(s) && s.length > 1 && said === low) || (/^(May|Will)$/.test(s) && (!first || /^\d/.test(core[t + 1] ?? "")));
    list.forEach((w, k) => W.push({ w, t, gap: k === list.length - 1 && pause, loud, name: name && !first && !titled }));
    if (!list.length && pause && W.length) W[W.length - 1].gap = true;
    const plain = !/^[\p{L}\p{M}]+(?:['-][\p{L}\p{M}]+)*$/u.test(s) || !list.length ? "" : short && list.length === 1 ? list[0] : /'s$/i.test(s) && !CONTRACTED.test(s) ? s.slice(0, -2) : s;
    return { text, word: (name && (first || titled)) || (CAPS.test(s) && said === low && s !== "I") ? plain.toLowerCase() : plain };
  });
  // «that he was late.»: con minúscula y con su punto. Sin él puede ser alguien que escribe deprisa: «that sounds good»
  if (W.length) W[0].mid = /^\p{Ll}/u.test(sentence) && /[.,;:][”"'’)]*$/.test(sentence);
  return { pieces, W };
}

/** Como se busca en las tablas: «café» → «cafe», salvo que la tilde cambie la palabra («exposé»); «gettin'», como «getting». */
const key = (w: string) => (w in FIX ? w : w.normalize("NFD").replace(/\p{M}/gu, "").replace(/in'$/, "ing"));
const TEEN = /^(thir|four|fif|six|seven|eigh|nine)teen(th)?$/;
/** Lo que hay que preguntarle a espeak para decir una palabra; nada si ya se sabe aquí. */
function unit(W: Spoken[], i: number, us: boolean): string | undefined {
  const w = key(W[i].w), base = twoWays(w.toLowerCase());
  if (w in SOFT || TO_SPELL.test(w) || (base && base in PAIR) || fixed(w, us)) return;
  return base ? `${which(W, i) ? "to" : "the"} ${base}` : w;
}
/** Cómo suena una palabra aquí; `next` es lo que suena detrás, sin pausa. */
function sound(W: Spoken[], i: number, next: string, us: boolean): string {
  const w = key(W[i].w), base = twoWays(w.toLowerCase()), heard = HEARD[us ? "us" : "uk"];
  if (w in SOFT) return soft(W, i, next, us);
  if (TO_SPELL.test(w)) return letters(w, us);
  if (W[i].w.endsWith("in'")) return sound([{ ...W[i], w }], 0, next, us).replace(/ŋ$/, "n");
  const known = fixed(w, us);
  if (known) return known;
  // «SIXteen years», pero «I'm sixTEEN»: la fuerza solo se adelanta si detrás viene otra
  if (TEEN.test(w) && !/^ˈ/.test(next)) return (heard.get(w) ?? "").replace(/^ˈ(.+?)ˌ?(?=tiːn)/, "ˌ$1ˈ");
  if (!base) return heard.get(w) ?? "";
  const k = /é/.test(W[i].w) ? 0 : which(W, i);
  const ipa = base in PAIR ? local(PAIR[base], us).split("/")[k] : (heard.get(`${k ? "to" : "the"} ${base}`) ?? "");
  return w.toLowerCase() === base ? ipa : inflect(ipa, "s", us);
}

// ───────────── espeak ─────────────

const VOICE = { us: "en-us", uk: "en-gb-x-rp" }; // «en-gb» no existe: espeak lo pasa por alto y sigue con la última voz que usó
let engine: Promise<typeof import("phonemizer")> | undefined;
const load = () => (engine ??= import("phonemizer").catch(() => {
  engine = undefined;
  throw new Error("No se pudo cargar la pronunciación. Revisa la conexión e inténtalo de nuevo.");
}));
/** Lo que ya se le preguntó a espeak, con los símbolos arreglados. */
const HEARD: Record<Accent, Map<string, string>> = { us: new Map(), uk: new Map() };
const BATCH = 10;

let since = 0;
/** Suelta la página si lleva un rato ocupada: un texto largo no la congela. */
const breathe = async () => {
  if (performance.now() - since < 12) return;
  await new Promise((r) => setTimeout(r));
  since = performance.now();
};

/** Le pregunta a espeak lo que falte, en tandas cortas. La raya entre palabras evita que las pegue. */
async function learn(units: Iterable<string>, accent: Accent): Promise<void> {
  const heard = HEARD[accent], todo = [...units].filter((u) => !heard.has(u));
  if (!todo.length) return;
  const { phonemize } = await load();
  const keep = (u: string, raw: string) => {
    const [, ask, w] = u.match(/^(?:(the|to) )?(.+)$/)!, ipa = clean(ask ? raw.replace(/^\S+ /, "") : raw, w, accent === "us");
    heard.set(u, ask === "the" && w !== "update" ? ipa.replace(/ˌ?eɪt$/, "ət") : ipa); // «an associate»
  };
  for (let i = 0; i < todo.length; i += BATCH) {
    await breathe();
    const some = todo.slice(i, i + BATCH), got = await phonemize(some.join(" — "), VOICE[accent]);
    if (got.length === some.length) some.forEach((u, k) => keep(u, got[k]));
    else for (const u of some) keep(u, (await phonemize(u, VOICE[accent])).join(" "));
  }
}

async function run(text: string, accent: Accent): Promise<SaidSentence[]> {
  const us = accent === "us", list: { text: string; pieces: Piece[]; W: Spoken[] }[] = [], units = new Set<string>(), out: SaidSentence[] = [];
  for (const s of splitSentences(text)) {
    await breathe();
    const { pieces, W } = listen(s, !us);
    list.push({ text: s, pieces, W });
    W.forEach((_, i) => { const u = unit(W, i, us); if (u) units.add(u); });
  }
  await learn(units, accent);
  for (const { text, pieces, W } of list) {
    await breathe();
    const said = pieces.map((): string[] => []);
    // Del final al principio: «the» y «to» dependen de cómo empieza la palabra siguiente
    for (let i = W.length - 1, next = ""; i >= 0; i--) {
      if (W[i].gap) next = "";
      let ipa = sound(W, i, next, us);
      // La erre que en británico solo suena ante vocal: «for a» → «fəɹ ə»
      if (!us && START.test(next) && /[əɔɑɜ]ː?$/.test(ipa) && /re?$/.test(W[i].w)) ipa += "ɹ";
      if (ipa) said[W[i].t].unshift(ipa);
      next = ipa;
    }
    out.push({ text, words: pieces.map((p, t) => { const ipa = said[t].join(" "); return { ...p, ipa, say: ipa && respell(ipa) }; }) });
  }
  return out;
}

let last: Promise<unknown> = Promise.resolve();
/** Cómo suena cada palabra de un texto, frase por frase. Las llamadas se atienden en orden: la última en pedirse es la última en llegar. */
export function sayText(text: string, accent: Accent = "us"): Promise<SaidSentence[]> {
  const job = last.then(() => run(text, accent));
  last = job.catch(() => {});
  return job;
}
