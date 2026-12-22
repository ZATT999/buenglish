// Cómo suena un texto en español, en el alfabeto de la voz natural (Kokoro). El espeak que trae la página solo sabe inglés, y el español
// se escribe casi como suena: estas reglas dan los sonidos de espeak-ng «es», con los que se entrenó la voz, pero con la «s» y la «y» de
// América Latina.
const set = (s: string) => new Set(s.split(" "));
/** Van de paso en la frase, sin fuerza; las otras, con media. */
const SOFT = set("el la los las lo le les me te se nos os mi mis tu tus su sus de del a al en con sin por que y e o u si tras quien");
const HALF = set("para pero como cuando donde adonde sobre desde hasta hacia entre bajo ante porque aunque mientras cuanto quienes nuestro nuestra nuestros nuestras");

// ───────────── De lo escrito a lo que se dice ─────────────

const ONES = "cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve".split(" ");
const TENS = "treinta cuarenta cincuenta sesenta setenta ochenta noventa".split(" ");
const HUNDREDS = "ciento doscientos trescientos cuatrocientos quinientos seiscientos setecientos ochocientos novecientos".split(" ");
/** Delante de otra palabra, «uno» pierde la «o»: «veintiún mil». */
const short = (s: string) => s.replace(/veintiuno$/, "veintiún").replace(/uno$/, "un");
function count(n: number): string {
  if (n < 30) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10) - 3] + (n % 10 ? ` y ${ONES[n % 10]}` : "");
  if (n < 1000) return n === 100 ? "cien" : HUNDREDS[Math.floor(n / 100) - 1] + (n % 100 ? ` ${count(n % 100)}` : "");
  const [size, one, many] = n < 1e6 ? [1000, "mil", "mil"] : [1e6, "un millón", "millones"], big = Math.floor(n / size), rest = n % size;
  return (big === 1 ? one : `${short(count(big))} ${many}`) + (rest ? ` ${count(rest)}` : "");
}
/** «1.250», «3,5», «3.5» y «007». */
function number(s: string): string {
  const [whole, dec] = s.replace(/[.,](?=\d{3}(?!\d))/g, "").split(/[.,]/), read = (x: string) => (/^0\d|^\d{13}/.test(x) ? [...x].map((d) => ONES[+d]).join(" ") : count(+x));
  return read(whole) + (dec ? ` coma ${read(dec)}` : "");
}
const SYMBOL: Record<string, string> = { "%": "por ciento", "€": "euros", "&": "y", "+": "más", "=": "igual a", "@": "arroba", "°": "grados" };
const SHORT: [RegExp, string][] = [[/\bEE\. ?UU\./g, "Estados Unidos"], [/\bSra\./g, "señora"], [/\bSr\./g, "señor"], [/\bDra\./g, "doctora"], [/\bDr\./g, "doctor"], [/\bUds\./g, "ustedes"], [/\bUd\./g, "usted"], [/\betc\./g, "etcétera"], [/\bp\. ?ej\./g, "por ejemplo"]];
/** Con tilde para que lleven fuerza: «la té», no «la te». */
const LETTER = "á bé cé dé é éfe gé háche í jóta ká éle éme éne ó pé cú érre ése té ú vé dóble-ú équis yé zéta".split(" ");
const named = (s: string) => ` ${s.toLowerCase() === "ch" ? "ché" : [...s.toLowerCase()].map((c) => LETTER[c.charCodeAt(0) - 97] ?? c).join(" ")} `;
function spoken(text: string): string {
  return SHORT.reduce((t, [from, to]) => t.replace(from, to), text.normalize("NFC"))
    .replace(/(\d{1,2}):(\d\d)(?!\d)/g, (_, h, m) => `${count(+h)}${+m ? ` y ${count(+m)}` : ""}`)
    .replace(/\$ ?(\d[\d.,]*\d|\d)/g, "$1 dólares").replace(/\d+(?:[.,]\d+)*(?=( ?)(\p{L}?))/gu, (n, _, next) => (next ? short(number(n)) : number(n)))
    .replace(/[%€&+=@°]/g, (c) => ` ${SYMBOL[c]} `)
    .replace(/(?<!\p{L})(?:[B-DF-HJ-NP-TV-Z]{2,4}[AEIOU]?|[AEIOU][B-DF-HJ-NP-TV-Z]{2,3})(?!\p{L})/gu, named) // «TV», «ADN», «FBI»; «ONU» y «VIP» se leen
    .replace(/«(ch|[a-z])»|(?<![\p{L}'’])[b-df-hj-np-tv-xz](?!\p{L})/giu, (m, c) => named(c ?? m)); // «la «t»», «la «y»»
}

/** Lo que en Colombia se dice como en inglés, escrito como suena. Los nombres salen en los textos: «Mike me llamó». */
const BORROWED = new Map(`john yon; mike maik; jake yeik; jack yak; james yeims; jane yein; jenny yeni; joe yo; george yorch; jim yim; jason yeison; jessica yésica; jennifer yénifer; emily émili; kate keit; katie keiti; dave deiv; steve estiv; luke luk; ryan raian; kyle kail; amy eimi; michael máikol; chloe cloi; grace greis; sophie sofi; charlie charli; alice alis; claire cler; nate neit; blake bleik; tyler táiler;
  youtube yútub; facebook féisbuk; whatsapp guátsap; google gúguel; spotify espótifai; tiktok tíktok; uber úber; iphone áifon; twitter tuíter; amazon ámazon; hollywood jóliwud; halloween jálowin; washington guáshinton; disney disni; online onlain; email ímeil; show shou; shows shous; hobby jobi; shopping shopin; marketing márketin; streaming estrimin; podcast pódcast; podcasts pódcast; like laik; likes laiks; app ap; apps aps; jazz yas; jeans yins; hey jei; ok okei; bye bai; wow uau; software sófuer; laptop láptop; cookie cuki; puzzle púzel; smartphone esmartfón; baseball béisbol; hot jot`.split(";").map((e) => e.trim().split(" ") as [string, string]));

// ───────────── Una palabra ─────────────

const V = "aeiouáéíóú";
/** De las letras a los sonidos, en orden. «R» es la erre fuerte; «ï» y «ü», una «i» y una «u» que se oyen enteras pero no hacen sílaba. */
const SOUNDS: [RegExp, string][] = [
  [/(?<=^m[eé])x(?=ic)|(?<=^te)x(?=a)|(?<=^oa)x/, "j"], [/^x/, "s"], [/^mc/, "mac"], [/^s(?=[ptkcmnlq])/, "es"], [/([bdfmnpt])\1/g, "$1"], [/ch/g, "ʧ"], [/(?<!^de)sh/g, "ʃ"], [/x/g, "ks"], [/ph/g, "f"], [/^p(?=s)/, ""], [/zz/g, "ts"],
  [/(?<=[aeoi])h(?=[iuo])/g, "·"], [/h/g, ""], // «prohibir» no tiene el «oi» de «hoy»
  [/uy$/, "uj"], [new RegExp(`ll|y(?=[${V}])`, "g"), "ʝ"], [/y/g, "i"], [/qu(?=[eiéí])/g, "k"], [/gu(?=[eiéí])/g, "ɡ"], [/gü/g, "ɡü"], [/g(?=[eiéí])|j(?!$)|(?<!u)j$/g, "x"], [/c(?=[eiéí])|z/g, "s"],
  [/ck|[cq]/g, "k"], [/v/g, "b"], [/g/g, "ɡ"], [/ñ/g, "ɲ"], [/rr|^r|(?<=[nls]|^sub)r/g, "R"], [/r/g, "ɾ"], [/s+/g, "s"],
  // «viaje» y «bueno» abren con un sonido muy breve; en «abrió», «prueba» y «ruido» se oye la vocal
  [new RegExp(`(?<=R|[^${V}][ɾl])i(?=[aeoáéó])`, "g"), "ï"], [new RegExp(`i(?=[${V.replace("i", "")}])`, "g"), "j"], [new RegExp(`(?<=[Rɾlʝ])u(?=[${V.replace("u", "")}])`, "g"), "ü"], [new RegExp(`u(?=[${V.replace("u", "")}])`, "g"), "w"],
  [/(?<=[aeo])i/g, "ɪ"], [/(?<=[ae])u/g, "ʊ"], [/(?<=o)u/g, "w"], [/·/g, ""],
];
const NUCLEUS = new RegExp(`[${V}ïü]`, "g"), PLAIN: Record<string, string> = { á: "a", é: "e", í: "i", ó: "o", ú: "u", ï: "i", ü: "u" };

/** `force`: 2 con fuerza, 1 media, 0 ninguna. */
function word(w: string, force: 0 | 1 | 2): string {
  const adverb = w.match(/^(.{3,})mente$/); // «rápidamente» tiene dos sílabas fuertes: «rápida» y «mente»
  if (adverb) return `${word(adverb[1], force)}mˈente`;
  const s = SOUNDS.reduce((t, [from, to]) => t.replace(from, to), w), all = [...s.matchAll(NUCLEUS)].map((m) => m.index), full = all.filter((i) => !/[ïü]/.test(s[i]));
  const strong = all.indexOf(full.find((i) => s[i] in PLAIN) ?? full.at(/([aeiou][nsh]?|[^aeiou]y)$/.test(w) ? -2 : -1) ?? full[0]);
  let out = "", from = 0;
  all.forEach((i, k) => {
    // Delante de la fuerte, una de cada dos lleva media fuerza: «universitaria»
    const mark = !force ? "" : k === strong ? (force === 2 ? "ˈ" : "ˌ") : k % 2 === 0 && k <= strong - 2 ? "ˌ" : "";
    out += s.slice(from, i) + mark + (mark === "ˈ" && s[i] === "e" && /^n[tdskɡ]/.test(s.slice(i + 1)) ? "ɛ" : (PLAIN[s[i]] ?? s[i]));
    from = i + 1;
  });
  return out + s.slice(from);
}

// ───────────── La frase ─────────────

/** Lo que cambia un sonido según lo que tiene al lado, también de una palabra a otra. «|» es una pausa. */
const NEAR: [RegExp, string][] = [
  [/n(?= ?(?:[ˈˌ]?[bp]|f[ɾl]))/g, "m"], [/n(?=x| ?ɡ| w)/g, "ŋ"],
  // «una boca», «la duda» y «el gato» no cierran la boca del todo; tras una pausa o una «n», sí
  [/(?<![|mn] ?)b(?=[ˈˌ]?[aeiouɛjwɾlsx])/g, "β"], [/(?<![|mn] ?)d(?= ?[ˈˌ]?[aeiouɛjɾβ])/g, "ð"], [/(?<![|mŋ] ?)ɡ(?=[ˈˌ]?[aeiouɛjwɾl])/g, "ɣ"],
  [/pt/g, "pːt"], [/R/g, "r"], [/aɪ/g, "I"], [/aʊ/g, "W"], [/eɪ/g, "A"],
];

/** Los sonidos de un texto en español, con los signos que dan la entonación. Vacío si no hay nada que decir. */
export function sayEs(text: string): string {
  const parts = spoken(text).match(/\p{L}+(?:['’]\p{L}+)*|[.,;:!?…—–]+/gu) ?? [];
  const said = parts.map((p) => {
    if (!/\p{L}/u.test(p)) return /…|\.{2,}/.test(p) ? "…|" : `${p.at(-1)!.replace("–", "—")}|`;
    const w = p.toLowerCase().replace(/['’]/g, "");
    return word(BORROWED.get(w) ?? w, SOFT.has(w) ? 0 : HALF.has(w) ? 1 : 2);
  }).join(" ").replace(/ (?=[^\s|]\|)/g, "");
  return /[aeiou]/.test(said) ? NEAR.reduce((t, [from, to]) => t.replace(from, to), `|${said}`).replace(/\|/g, "") : "";
}
