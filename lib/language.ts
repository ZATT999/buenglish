// En qué idioma está lo que se escribió y qué pantalla le toca.
// `languageOf` va en la página: pesa poco y solo decide lo evidente. `likelier` va en el servidor y decide el resto.
import { splitSentences } from "./sentences.ts";

export type Lang = "es" | "en";

const list = (s: string) => new Set(s.split(" "));
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const wordsOf = (s: string) => s.toLowerCase().replace(/[’‘`´]/g, "'").match(/\p{L}+(?:'\p{L}+)*/gu) ?? [];

// Las más usadas que casi no existen en el otro idioma, sin tildes: mucha gente no las escribe. Las de los dos («me», «no», «he», «come», «once») no dicen nada.
const EN = list(
  "i you to it and that of is in what we this for my on have your do was not be are know can with but all so just there here they like get she go if right out about up at him now one well her how yeah will got want think as see did good who why from let his yes when going time an okay back look us would them where were take then had or been " +
  "our gonna tell really man some say could by need something too more way down make very never only people over because little please love should mean said thank thanks any two even much doing sure thing these help first into anything still find life nothing day god work their again maybe must before other wait stop call after than thought home night " +
  "great last better everything things always keep long years leave does money around name ever feel guys father guy made old which big lot done nice believe girl someone fine kind house every through being course stay left dad enough may mother wrong world bad might today same else care friend friends best morning baby both ready already such while since " +
  "tomorrow tonight wanna hard myself yourself gone few gotta until says hi hello hey sorry bye dude lemme gimme kinda dunno yup nope im dont whats thats youre cant didnt doesnt isnt ive aint yall idk omg btw brb tbh imo ngl wtf lol the am off hot cool ago problem",
);
const ES = list(
  "que de la el y es en lo un si por se una esta los te con mi para tu como pero bien eso su las yo aqui del mas al le esto todo estas asi estoy ahora muy vamos algo cuando bueno este tengo nos nada ser donde tiene puedo ella quiero fue hacer gracias vez quien soy porque todos tienes creo ese sabes voy estaba puede eres usted entonces hola verdad casa esa tan sus " +
  "tiempo dos nunca va mucho quieres siento senor tambien ti mejor hace estan decir sobre dios tenemos puedes ver hombre vida alguien ahi cosas siempre hasta dia ir anos antes estar ni poco uno noche hecho mis estamos trabajo otra nosotros parece gente mira mismo dijo nadie quiere vas hablar despues ellos tal pasa desde dinero mundo tenia claro tener otro manana " +
  "lugar seguro alli podemos tus espera nuevo cosa hijo hija menos nuestro dias aun mujer luego dice hoy necesito necesita necesitas buena buenas buenos queria oye gusta gustan mio parte todas crees conmigo nuestra mal cada razon importa contigo cual tanto saber veces cuanto cuanta cuantos tarde hora entre estos unos unas ve esos chica chico hacia algun sabia salir seria hermano " +
  "cabeza carino adios digo cualquier mientras lado pues muchas muchos senora camino volver ayuda quizas iba entiendo dentro casi puerta primero semana pronto feliz venir hare deja dejame dejar dejo miedo agua manos viene encontrar mano ninguna ningun cara cerca bebe fin llegar aunque clase dices cuatro telefono numero aca pena da dame doy duele hambre perro gato bonito lindo cansado cansada " +
  "parce parcero parcera chevere bacano bacana rumbear chuspa chimba chimbo paila canson hagale quiubo wey guey manches vaina porfa porfis finde jaja jajaja plata carro celular ojala tranquilo tranquila disculpa perdon permiso rico rica marica juepucha sumerce dale chao antier xq tqm uy carne dar",
);
/** Llevan tilde también en inglés. */
const LOANS = /^(cafe|cliche|fiance|resume|touche|saute|protege|expose|decor|entree|pokemon|beyonce|jalapeno|pinata|deja|creme|brulee|blase|passe|puree|souffle|naive)e?s?$/;
const END_ES = /(?:\p{L}{2}(?<!spi|er)cion(es)?|\p{L}{3}mente|\p{L}{2}(?<!f)[aei]mos|\p{L}{2}iendo|\p{L}{2}[ae]ndo(me|te|lo|la|le|nos)|\p{L}{2}[aei]r(te|me|lo|la|le|los|las|nos)|\p{L}{2}(aron|ieron|abas?|aban)|\p{L}{2}[ie]dad(es)?)$/u;
const END_EN = /(?:\p{L}{2}ing|tion|ness|ght|ck|\p{L}sh|\p{L}[^aeiou]ly|\p{L}{2}ful|[^aeiou]{2}ed)$/u;
/** «don't», «y'all», pero no «pa'l» */
const SHORT = /'(s|t|m|re|ve|ll|d|all|em)$/;
/** Tildes que el inglés no pone. La «é» final no basta en una palabra suelta: «fiancé», «André». */
const marked = (w: string, alone: boolean) => !/[^a-záéíóúüñ']/.test(w) && (alone ? /[áíóúñ]|é./ : /[áéíóúñ]/).test(w) && !LOANS.test(plain(w));

/** Lo evidente, sin salir de la página: tildes, «¿», palabras y terminaciones que solo son de un idioma. `undefined` si no alcanza. */
export function languageOf(text: string): Lang | undefined {
  const words = wordsOf(text);
  let es = /[¿¡]/.test(text) ? 9 : 0, en = 0;
  for (const w of words) {
    const p = plain(w);
    if (marked(w, words.length === 1)) es += 2;
    if (SHORT.test(w) || EN.has(p)) en++;
    else if (ES.has(p) || END_ES.test(p)) es++;
    else if (END_EN.test(p)) en++;
  }
  return es > 1.5 * en ? "es" : en > 1.5 * es ? "en" : undefined;
}

type Counts = ReadonlyMap<string, number>;
const once = <T,>(make: (en: Counts, es: Counts) => T) => {
  const kept = new WeakMap<Counts, { en: Counts; made: T }>();
  return (en: Counts, es: Counts) => {
    let k = kept.get(es);
    if (k?.en !== en) kept.set(es, (k = { en, made: make(en, es) }));
    return k.made;
  };
};
/** La lista española sin tildes: «cancion» vale lo que «canción». */
const withoutMarks = once((_, es) => {
  const bare = new Map<string, number>();
  for (const [w, n] of es) { const p = plain(w); bare.set(p, (bare.get(p) ?? 0) + n); }
  return bare;
});
const pieces = (w: string) => { const s = ` ${w} `; return Array.from({ length: s.length - 2 }, (_, i) => s.slice(i, i + 3)); };
/** Qué letras suelen ir juntas en cada idioma, para lo que no está en ninguna lista: «nesesito», «empalagoso». */
const shapesOf = once((en, es) => {
  const bare = withoutMarks(en, es);
  const read = (mine: Counts, other: Counts) => {
    const seen = new Map<string, number>();
    let all = 0;
    // Los subtítulos de un idioma traen palabras del otro: solo enseñan las que son claramente suyas
    for (const [w, n] of mine) if (n > 1 && n > 8 * (other.get(w) ?? 0)) for (const t of pieces(w)) { const x = Math.log1p(9 * n); seen.set(t, (seen.get(t) ?? 0) + x); all += x; }
    return (t: string) => ((seen.get(t) ?? 0) + 3) / all;
  };
  const a = read(bare, en), b = read(en, bare);
  return (w: string) => pieces(w).reduce((s, t) => s + Math.log(a(t) / b(t)), 0);
});

const ABC = [..."abcdefghijklmnopqrstuvwxyz"];
/** Lo que se quiso escribir, si falló una sola tecla: «becuase», «grasias». */
function typos(w: string): string[] {
  const cuts = Array.from({ length: w.length + 1 }, (_, i) => [w.slice(0, i), w.slice(i)]);
  return cuts.flatMap(([a, b]) => [a + b.slice(1), ...(b.length > 1 ? [a + b[1] + b[0] + b.slice(2)] : []), ...ABC.flatMap((c) => [a + c + b, a + c + b.slice(1)])]);
}
const clamp = (n: number, top: number) => Math.max(-top, Math.min(top, n));
/** Se usa en los dos, aunque sea más en uno: «red», «hotel», «no», «sea». Al inglés se le pide menos ventaja: los subtítulos en español están llenos de «new», «city» y «king». */
const shared = (a: number, b: number) => Math.min(a, b) > 8 && a < 25 * b && b < 8 * a;

/** Con las listas de frecuencia de los dos idiomas (en el servidor): también decide palabras sueltas. `undefined`: de verdad es de los dos. */
export function likelier(text: string, en: Counts, es: Counts): Lang | undefined {
  const words = wordsOf(text), alone = words.length === 1, sure = languageOf(text);
  if (!en.size || !es.size || (alone && sure)) return sure;
  const bare = withoutMarks(en, es);
  // Más de 0, español. En «no has», «me caso», «has no» o «show me» lo que decide es el orden
  let sum = /[¿¡]/.test(text) ? 9 : 0;
  const line = words.map(plain).join(" ");
  if (/\bno (me|te|se|lo|la|le|has|he|come|comes)\b/.test(line)) sum += 2.5;
  if (/\b(has|is|was|son|a) no\b|\b(he|she|it) has\b|^(no idea|hay fever|sin city)\b|. (me|sin)$/.test(line)) sum -= 3;
  if (/^me (?!too|and|first|time|or|an? )/.test(line) && !EN.has(words[1])) sum += 2.5;
  if (words.some((w, i) => i && words[i - 1] === "come" && !EN.has(w))) sum += 1.5;
  for (const [i, w] of words.entries()) {
    const p = plain(w), exact = alone && w !== p, a = (exact ? es.get(w) : bare.get(p)) ?? 0, b = en.get(exact ? w : p) ?? 0;
    if (SHORT.test(w)) sum -= 4;
    else if (marked(w, alone)) sum += 5;
    else if (a + b > 0.05) {
      // «come» y «once», acompañadas, no dicen nada: «no come carne», «a las once»
      if (alone ? p === "once" || (!exact && shared(a, b)) : p === "come" || p === "once") continue;
      sum += shared(a, b) ? 0.4 * Math.log(a / b) - (a > 9 * (es.get(p) ?? 0) ? 0.5 : 0) : clamp(Math.log((a + 0.1) / (b + 0.1)), 4.5) * (i ? 1 : 1.3); // la primera pesa más: «mi crush», «hacer match»
    } else if (ES.has(p) || END_ES.test(p)) sum += 3;
    else if (EN.has(p) || END_EN.test(p)) sum -= 3;
    else {
      const near = p.length > 3 ? typos(p) : [], most = (m: Counts) => Math.max(0, ...near.map((x) => m.get(x) ?? 0));
      sum += clamp(clamp(0.5 * Math.log((most(bare) + 0.5) / (most(en) + 0.5)), 3) + 0.5 * shapesOf(en, es)(p), 4);
    }
  }
  return sum > 1 ? "es" : sum < -1 ? "en" : undefined;
}

const NAMES = /^(Tom|Mary|John|Jane|Jack|Bob|Jim|Jimmy|Mike|Nick|Peter|Ken|Harry|Nancy|Emma|Sarah|Anna)$/;
/** Cómo se busca una palabra que está en una frase. Con mayúscula y sin abrirla, es un nombre: «May» es mayo. Si la abre, solo los que no pueden ser otra cosa. */
export const asSought = (w: string, opens: boolean) => (/^I('|$)/.test(w) || !opens || NAMES.test(w) ? w : w.toLowerCase());

/** Qué pantalla le toca a lo que se escribió en la caja. */
export function placeOf(raw: string): "word" | "spanish" | "text" {
  const t = raw.trim();
  if (/\n/.test(t) || t.length > 80 || t.split(/\s+/).length > 9 || splitSentences(t).length > 1) return "text";
  return languageOf(t) === "es" ? "spanish" : "word";
}
