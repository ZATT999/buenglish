// Las formas de una palabra («runs», «ran», «running»): qué es cada una, cuándo se usa y qué tiene de especial. Escrito a mano, para decirlo como a un amigo.
import { regularPast } from "./labels.ts";
import type { Entry, Pair } from "./types.ts";

export type Kind = "third" | "past" | "participle" | "ing" | "plural" | "more" | "most";
export const NAMES: Record<Kind, string> = { third: "Con he, she, it", past: "Pasado", participle: "Participio", ing: "Presente continuo (-ing)", plural: "Plural", more: "Comparativo", most: "Superlativo" };
const LABELS: [RegExp, Kind[]][] = [
  [/^(él \/ ella|tercera persona)/, ["third"]], [/^pasado y participio/, ["past", "participle"]], [/^pasado/, ["past"]], [/^participio/, ["participle"]], [/-ing$/, ["ing"]], [/^plural/, ["plural"]], [/^comparativo/, ["more"]], [/^superlativo/, ["most"]],
];
/** De cómo la nombra la página («pasado simple», «él / ella») a lo que es. */
export const kindsOf = (label: string): Kind[] => LABELS.find(([re]) => re.test(label))?.[1] ?? [];

/** Las formas de la palabra, cada una una vez: «worked» es pasado y participio. `sure`: es de su clase principal; «studies» también es de «ella estudia», pero eso hay que verlo en una frase. */
export function formsOf(entries: Pick<Entry, "pos" | "forms">[], word: string): { word: string; kinds: { kind: Kind; sure: boolean }[] }[] {
  const out: { word: string; pos: string; kinds: { kind: Kind; sure: boolean }[] }[] = [];
  for (const { pos, forms } of entries) for (const f of forms) {
    const was = out.find((x) => x.word === f.word), kinds = kindsOf(f.label);
    if (was) was.kinds.push(...kinds.filter((k) => !was.kinds.some((x) => x.kind === k)).map((kind) => ({ kind, sure: was.pos === pos })));
    // «put» en pasado y «fish» en plural se escriben igual: también hay que decirlo
    else if (kinds.length && (f.word !== word || /past|participle|plural/.test(kinds[0]))) out.push({ word: f.word, pos, kinds: kinds.map((kind) => ({ kind, sure: true })) });
  }
  return out.map(({ word, kinds }) => ({ word, kinds }));
}

const DOUBLED = /^[^aeiou]*[aeiou][bdgklmnprt]$/;
/** Lo que saldría si siguiera la regla: «runned», «childs», «gooder». */
function regular(base: string, kind: Kind): string {
  if (kind === "plural") return /(s|x|z|ch|sh)$/.test(base) ? `${base}es` : /[^aeiou]y$/.test(base) ? `${base.slice(0, -1)}ies` : `${base}s`;
  const end = kind === "more" ? "er" : kind === "most" ? "est" : "ed", stem = /[^aeiou]y$/.test(base) ? `${base.slice(0, -1)}i` : DOUBLED.test(base) ? base + base.at(-1) : base.replace(/e$/, "");
  return stem + end;
}
/** El error que se comete con una irregular, si lo es. */
export function mistake(base: string, form: string, kind: Kind): string | undefined {
  if (kind === "third" || kind === "ing" || / /.test(base)) return;
  const wrong = regular(base, kind);
  return form === wrong || base === "person" || (/past|participle/.test(kind) ? regularPast(base, form) : form === `${base}es` || form === `${base}s`) ? undefined : wrong;
}

/** No se dicen de algo que está pasando: «I know», nunca «I'm knowing». */
const STILL = /^(know|want|need|like|believe|understand|own|belong|seem|prefer|mean|contain|exist|matter|deserve|recognize|suppose|lack|possess|cost)$/;
/** «Bored» es cómo te sientes; «boring», lo que lo causa. */
const FEELING = /^(bore|excite|interest|tire|confuse|embarrass|annoy|surprise|scare|amaze|disappoint|frustrate|relax|shock|exhaust|terrify|thrill)$/;

/** Cuándo se usa. */
export function when(kind: Kind, verb: string, shape: string): string {
  // De «fuck», lo que más se oye es «fuck up», embarrarla
  const up = verb === "fuck" ? " up" : "", base = verb + up, form = shape + up;
  const wrong = mistake(base, form, kind), odd = !wrong ? "" : form === base ? ` Se escribe igual que «${base}»${kind === "plural" ? "" : `; no se dice «${wrong}»`}.` : ` Es irregular: no se dice «${wrong}».`;
  if (FEELING.test(base) && kind === "participle") return `Cómo te sientes: «I'm ${form}». Lo que lo causa va con -ing.`;
  if (FEELING.test(base) && kind === "ing") return `Casi siempre, cómo es algo: «it's ${form}». Cómo te sientes tú va con -ed: no es lo mismo «I'm bored», estoy aburrido, que «I'm boring», soy aburrido.`;
  switch (kind) {
    case "third": return `Lo que otra persona hace siempre o a menudo: «she ${form}», pero «I ${base}».`;
    case "past": return `Algo que ya terminó: ayer, hace un rato, el año pasado. En preguntas y con «didn't» se vuelve a «${base}»: «did you ${base}…?».${odd}`;
    case "participle": return `Con «have», algo que ya pasó y todavía cuenta: «I have ${form}…».${odd}`;
    case "ing": return STILL.test(base) ? `Casi no se usa con «am» o «is»: se dice «I ${base}», no «I'm ${form}». Sí va detrás de «without» o «before»: «without ${form}…».` : `Lo que está pasando en este momento, con «am», «is» o «are»: «I'm ${form}…». También va detrás de otro verbo o de «before» y «without»: «without ${form}…».`;
    case "plural": return `Más de uno: «two ${form}».${odd}`;
    case "more": return `Para comparar, con «than»: «${form} than…».${odd}`;
    case "most": return `El que más de todos, casi siempre con «the»: «the ${form}».${odd}`;
  }
}
const BEFORE = "(?:am|is|are|was|were|be|been|being|have|has|had|having|get|gets|got|getting|feel|feels|felt|look|looks|looked|seem|seems|seemed|become|became|more|so|very|too)\\b|'(?:m|s|re|ve|d)\\b|n't\\b";
const WHO = "(?:[Hh]e|[Ss]he|[Ii]t|[Ww]ho|(?:[Mm]y|[Yy]our|[Hh]is|[Hh]er|[Oo]ur) (?:mother|father|mom|dad|brother|sister|son|daughter|wife|husband|friend|boss|teacher|dog|cat)|Tom|Mary|John|Jane|Ken|Bob|Jim|Bill|Mike)";
/** ¿Muestra la frase esa forma en ese uso? Más vale ninguna que una que confunda. `same`: se escribe igual que la palabra, y no se sabe si es pasado. */
export function shows(sentence: string, kind: Kind, form: string, same = false): boolean {
  const f = form.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), has = (re: string, flags = "i") => new RegExp(re, flags).test(sentence);
  switch (kind) {
    case "third": return has(`\\b${WHO}(?: (?:always|never|often|only|really|still|usually|seldom|also))? ${f}\\b`, "");
    case "plural": return has(`\\b(?:the|these|those|two|three|four|five|six|ten|some|many|few|several|all|no|my|your|his|her|our|their|of|noisy|small|little|young|old|big|good|new) ${f}\\b`);
    case "ing": return has(`(?:\\b(?:am|is|are|was|were|been)|'(?:m|s|re)|(?:is|are|was|were)n't)(?: (?!(?:very|so|too|quite)\\b)\\w+)? ${f}\\b`);
    // «You have a run in your stocking» no es «have run»
    case "participle": return has(`(?:\\b(?:have|has|had)|'ve|(?:have|has|had)n't)(?: (?:not|just|already|never|ever|always|also|only|really|recently|been|you|I|he|she|it|we|they))* ${f}\\b`);
    // Sin nada antes que la vuelva participio: «I'm completely bored» no es pasado
    case "past": return !same && has(`(?<!(?:\\b${BEFORE})[^.,;!?]{0,25})\\b${f}\\b`);
    case "more": return has(`\\b${f} than\\b`);
    case "most": return has(`\\b(?:the|my|your|his|her|our) ${f}\\b`);
  }
}
/** Donde las frases guardadas no llegan: no traen groserías. */
export const OURS: Record<string, Partial<Record<Kind, Pair>>> = {
  fucks: { third: { en: "He always fucks up.", es: "Él siempre la embarra." } },
  fucked: { past: { en: "I fucked up yesterday.", es: "Ayer la embarré." }, participle: { en: "You have fucked up again.", es: "La has embarrado otra vez." } },
  fucking: { ing: { en: "You're fucking up everything.", es: "Lo estás arruinando todo." } },
};

/** «Be» no se parece a ninguno. */
export const BE: [form: string, name: string, when: string][] = [
  ["am", "Con I", "«I am», casi siempre «I'm»: soy o estoy."],
  ["is", "Con he, she, it", "«She is», casi siempre «she's»: es o está."],
  ["are", "Con you, we, they", "«You are», casi siempre «you're»: eres, estás, somos, son."],
  ["was", "Pasado, con I, he, she, it", "«I was»: era, estaba o fui."],
  ["were", "Pasado, con you, we, they", "«They were»: eran, estaban o fueron. También en «if I were you», si yo fuera tú."],
  ["been", "Participio", "Con «have»: «I've been busy», he estado ocupado. «I've been to Cali»: he ido a Cali y volví."],
  ["being", "Presente continuo (-ing)", "Cómo se porta alguien ahora, aunque no sea así: «you're being rude», estás siendo grosero."],
];

/** Lo que esa forma tiene de especial, muchas veces lo que más se oye. */
export const ALSO: Record<string, string> = {
  fucking: "Casi nunca habla de sexo: se pone delante de otra palabra para darle fuerza o mostrar rabia. «It's fucking cold»: hace un frío horrible. Es vulgar.",
  fucks: "«Fuck up» es arruinar algo, embarrarla. Es vulgar.",
  fucked: "«I'm fucked»: estoy en graves problemas. «That's fucked up»: eso está muy mal. Es vulgar.",
  screwed: "«I'm screwed»: estoy en problemas. Más suave que «fucked».",
  pissed: "«I'm pissed»: estoy furioso. En el Reino Unido, borracho.",
  wasted: "En jerga, muy borracho: «he's wasted».",
  going: "«Going to» y otro verbo es un plan: «I'm going to eat», voy a comer. Al hablar suena «gonna».",
  gone: "«He's gone»: se fue, ya no está.",
  used: "«Used to» y otro verbo es una costumbre de antes: «I used to smoke», yo fumaba.",
  having: "No sirve para lo que es tuyo: «I have a car», no «I'm having a car». Sí para comer o pasarla bien: «I'm having lunch», estoy almorzando.",
  had: "«Had to» y otro verbo: «I had to leave», tuve que irme.",
  done: "«I'm done»: ya terminé, o ya no más.",
  doing: "«How are you doing?»: ¿cómo te va?",
  lost: "«I'm lost»: estoy perdido.",
  left: "«There's one left»: queda uno. También es «izquierda».",
  broke: "«I'm broke»: estoy sin plata.",
  broken: "«It's broken»: está dañado.",
  made: "«Made of wood»: hecho de madera. «Made in Colombia»: hecho en Colombia.",
  got: "«I've got a car»: tengo un carro. «I got it»: ya entendí, o yo me encargo.",
  gotten: "Se usa en Estados Unidos; en el Reino Unido se dice «I have got».",
  supposed: "«I'm supposed to go»: se supone que debo ir.",
  meant: "«I didn't mean to»: fue sin querer. «It was meant to be»: tenía que ser.",
  married: "«I'm married»: estoy casado. «Get married»: casarse.",
  engaged: "«They're engaged»: están comprometidos.",
  born: "«I was born in Bogotá»: nací en Bogotá.",
  stuck: "«I'm stuck»: estoy atascado, no puedo salir o avanzar.",
  drunk: "«He's drunk»: está borracho.",
  given: "«Given that it's late»: dado que es tarde.",
  known: "«Well known»: muy conocido. «Known for»: conocido por.",
  finished: "«I'm finished»: ya terminé.",
  hidden: "«Hidden»: escondido, oculto.",
  tired: "«Tired of»: cansado de algo que se repite.",
  better: "«You'd better go»: más vale que te vayas. «Get better»: mejorarse.",
  best: "«Best» solo, al final de un correo, es una despedida amable.",
  worse: "«Worse and worse»: cada vez peor.",
  glasses: "También son las gafas.",
  times: "«Three times»: tres veces.",
  feet: "También es una medida, unos 30 centímetros: «six feet tall».",
  looks: "«It looks like rain»: parece que va a llover.",
  means: "«It means a lot»: significa mucho para mí. «By all means»: claro que sí.",
  goes: "«That goes for you too»: eso va para ti también.",
  running: "«I'm running late»: voy tarde. «Running out of time»: se acaba el tiempo.",
  getting: "«It's getting late»: se está haciendo tarde.",
  taken: "«Is this seat taken?»: ¿está ocupado este puesto?",
  sold: "«Sold out»: agotado.",
  burned: "«Burned out»: agotado de tanto trabajar.",
  worried: "«I'm worried about you»: estoy preocupado por ti.",
  dying: "«I'm dying to see it»: me muero por verlo.",
  kidding: "«Just kidding»: era broma. «Are you kidding me?»: ¿es en serio?",
};
