import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { bank, exact, exactKey, sayingsFor } from "../lib/sentence-bank.ts";
import { seenAs, tatoeba, type Row } from "../lib/dictionary.ts";
import { colombian, hintsFor } from "../lib/colombia.ts";
import { inflect, lookupSpanish, optionsOf, readMeanings, readWays, spotted } from "../lib/spanish.ts";

registerHooks({ resolve: (s, c, next) => (s === "next/server" ? { url: "data:text/javascript,export const after = (f) => void f()", shortCircuit: true } : next(s.startsWith("@/") ? new URL(`../${s.slice(2)}.ts`, import.meta.url).href : s, c)) });
const { GET } = await import("../app/api/es/route.ts");

// Ninguna prueba sale a la red
let english: Record<string, object[] | number> = {}, spanish: Record<string, object[] | number> = {};
const SHELVES = bank.dir;
beforeEach(() => {
  [english, spanish, bank.dir, tatoeba.quiet] = [{}, {}, "/no-existe", 0];
  globalThis.fetch = (async (input: string) => {
    const url = decodeURIComponent(String(input));
    if (url.includes("FrequencyWords")) return new Response(url.includes("/en/") ? "good 900000\nlove 600000\nhand 300000\nred 100000\nhot 90000\nshoes 40000\nshoe 20000\nbroke 9000\nraised 8000\nglass 7000\ndrinking 6000\nzygote 100" : "bueno 900000\ncasa 850000\nser 800000\npoder 700000\nver 650000\nir 600000\nfavor 300000\nquerer 200000\ntío 90000\nplanta 60000\ncanción 42000\nred 23000\nganar 30000\nganas 28000\ncasar 9000");
    const r = url.includes("kaikki.org") ? (url.includes("eswiktionary") ? spanish : english)[url.split("/").at(-1)!.replace(".jsonl", "")] : undefined;
    return typeof r === "number" ? new Response("", { status: r }) : r ? new Response(r.map((x) => JSON.stringify(x)).join("\n")) : new Response("", { status: 404 });
  }) as typeof fetch;
});
const BUENO: Row = { pos: "adj", senses: [
  { glosses: ["good (of good quality)"], raw_glosses: ["(with ser) good (of good quality)"], examples: [{ text: "Que tengas una buena noche.", translation: "Have a good night." }] },
  { glosses: ["healthy, good"], synonyms: [{ word: "sano" }, { word: "saludable" }] },
  { glosses: ["hot, sexy"], raw_glosses: ["(with estar, colloquial) hot, sexy"], tags: ["colloquial"], raw_tags: ["with estar"], examples: [{ text: "Esa chica está buenísima.", translation: "That girl is really hot." }] },
] };
const data = async (w: string) => { const r = await lookupSpanish(w); assert.ok(r?.found, w); return r.data; };

test("opciones: una por una, y cada una con lo suyo", () => {
  assert.deepEqual(optionsOf("(of food) tasty, yummy (tasting good)"), [{ en: "tasty", notes: ["tasting good", "of food"] }, { en: "yummy", notes: ["tasting good", "of food"] }]);
  assert.deepEqual(optionsOf("well; a short pause in a sentence").map((o) => o.en), ["well"]);
  assert.deepEqual(optionsOf("expression used when answering the phone, often with the pronunciation /x/"), []);
  assert.ok(spotted("catch").test("I've caught a cold") && spotted("study").test("He studied") && !spotted("hot").test("a hotel"));
});
test("maneras de decirlo: cuándo, registro y ejemplos, sin nada en inglés en la explicación", () => {
  const ways = readWays([BUENO], "bueno", []);
  assert.deepEqual(ways.map((w) => w.en).sort(), ["good", "healthy", "hot", "sexy"]);
  const of = (en: string) => ways.find((w) => w.en === en)!;
  assert.deepEqual([of("good").when_es, of("healthy").when_es, of("hot").when_es, of("hot").register], ["De buena calidad, con «ser»", "Como «sano» o «saludable»", "Con «estar»", "informal"]);
  assert.deepEqual([of("hot").examples.length, of("sexy").examples.length], [1, 0]); // el ejemplo es de «hot»
  assert.equal(readWays([{ pos: "noun", senses: [{ glosses: ["thing (some weird note)"] }] }], "cosa", [])[0].when_es, "");
});
test("definiciones: las de hoy primero, tres categorías y cinco de cada una", () => {
  const sense = (g: string, tags: string[] = []) => ({ glosses: [g], tags });
  const got = readMeanings([{ pos: "adj", pos_title: "Adjetivo", senses: [sense("Antigua cosa.", ["outdated"]), sense("Demasiado.", ["Uruguay"]), ...["Uno", "Dos", "Tres", "Cuatro", "Cinco"].map((x) => sense(`Que es ${x}.`))] }, ...["Sustantivo", "Verbo", "Adverbio"].map((t) => ({ pos: "x", pos_title: t, senses: [sense("Algo así.")] }))]);
  assert.deepEqual([got.length, got[0].senses.length, got[0].senses[0].text], [3, 5, "que es Uno"]);
});
test("una forma lleva a su palabra, y sin tilde también se encuentra", async () => {
  english = { bueno: [BUENO], buenas: [{ pos: "adj", senses: [{ glosses: ["feminine plural of bueno"], form_of: [{ word: "bueno" }], tags: ["feminine", "form-of", "plural"] }] }], canción: [{ pos: "noun", senses: [{ glosses: ["song"] }] }] };
  spanish = { bueno: [{ pos: "adj", pos_title: "Adjetivo", senses: [{ glosses: ["Que tiene bondad."] }] }] };
  const d = await data("Buenas");
  assert.deepEqual([d.word, d.lemma, d.ways[0].en, d.meanings[0].senses[0].text], ["buenas", { word: "bueno", relation: "femenino plural" }, "good", "que tiene bondad"]);
  assert.deepEqual([(await data("cancion")).word, (await data("cancion")).ways[0].en], ["canción", "song"]);
  assert.deepEqual(await lookupSpanish("cancionn"), { found: false, suggestions: ["canción"] });
});
test("también es inglesa: solo si allá significa otra cosa", async () => {
  english = { red: [{ pos: "noun", senses: [{ glosses: ["net"] }] }] };
  spanish = { red: [{ pos: "adj", pos_title: "Adjetivo", senses: [{ glosses: ["Rojo."] }] }] };
  assert.deepEqual((await data("red")).english, { word: "red", translations: ["rojo"] });
  english = { bueno: [BUENO] };
  assert.equal((await data("bueno")).english, undefined);
});
test("lo de Colombia, escrito a mano, va primero; y se avisa de los falsos amigos", async () => {
  english = { pena: [{ pos: "noun", senses: [{ glosses: ["pity"], examples: [{ text: "Me da una pena enorme.", translation: "I feel great pity." }] }, { glosses: ["trouble"] }] }], éxito: [{ pos: "noun", senses: [{ glosses: ["success"] }] }] };
  assert.deepEqual((await data("pena")).ways.map((w) => w.en), ["embarrassed", "sorry", "shame", "sorrow", "sentence", "pity"]);
  assert.ok((await data("¡Qué oso!")).ways[0].note_es && (await data("me da pena")).ways[0].en === "I'm embarrassed");
  assert.deepEqual((await data("éxito")).english, { word: "exit", translations: ["salida"] });
  assert.ok(hintsFor("tengo pena").length === 1 && !hintsFor("peña").length);
});
test("se queda lo que ayuda a elegir", async () => {
  const sense = (g: string, more: object = {}) => ({ glosses: [g], ...more }), example = (es: string, en: string) => ({ examples: [{ text: es, translation: en }] });
  english = { bota: [{ pos: "noun", senses: [sense("boot", example("Se quitó una bota.", "He took off a boot.")), sense("wineskin", example("Bebió de la bota.", "He drank from the wineskin.")), sense("ball", example("La bota rodó.", "The ball rolled.")), sense("butt"), sense("Spanish boot"), sense("dude", { tags: ["Guatemala"] })] }, { pos: "verb", senses: [{ glosses: ["third person of botar"], form_of: [{ word: "botar" }], tags: ["form-of"] }] }], botar: [{ pos: "verb", senses: [sense("throw away")] }] };
  assert.deepEqual((await data("bota")).ways.map((w) => w.en), ["boot", "wineskin", "ball"]);
});
test("una frase: la traducción de una idéntica, bien escrita", async () => {
  bank.dir = SHELVES;
  const d = await data("como estas");
  assert.deepEqual([d.phrase, d.word], [true, "¿Cómo estás?"]);
  assert.ok(d.ways.some((w) => w.en === "How are you?"));
  assert.ok((await exact("im hungry", "en")).length && sayingsFor("hasta l").includes("Hasta luego"));
  assert.equal(exactKey("What's going ON here?!"), exactKey("what is going on here"));
});
test("fuentes caídas: lo que haya y con caché corta; sin nada, es un error y no «no existe»", async () => {
  const ask = async (w: string) => { const r = await GET(new Request(`http://x/api/es?w=${encodeURIComponent(w)}`)); return [r.status, r.headers.get("cache-control"), r.headers.has("x-provisional")]; };
  const good = [{ pos: "adj", pos_title: "Adjetivo", senses: [{ glosses: ["Que tiene bondad."] }] }];
  [english, spanish] = [{ bueno: 503 }, { bueno: good }];
  const r = await lookupSpanish("bueno");
  assert.ok(r?.found && r.partial && r.data.meanings.length && !r.data.ways.length);
  assert.deepEqual(await ask("bueno"), [200, "public, s-maxage=60", true]);
  [english, spanish] = [{ bueno: 503 }, { bueno: 503 }];
  await assert.rejects(lookupSpanish("bueno"));
  assert.equal((await ask("bueno"))[0], 502);
  assert.equal(await lookupSpanish("123"), undefined);
  assert.equal((await ask("123"))[0], 400);
  [english, spanish] = [{ bueno: [BUENO] }, { bueno: good }];
  assert.deepEqual(await ask("bueno"), [200, "public, s-maxage=604800, stale-while-revalidate=2592000", false]);
});

// ------------------------------------------------------------ De qué palabra es
const form = (gloss: string, word: string, tags: string[], extra?: string) => ({ glosses: [gloss], form_of: [{ word, ...(extra && { extra }) }], tags: ["form-of", ...tags] });
const en = (d: { ways: { en: string }[] }) => d.ways.map((w) => w.en);

test("«tía» es «aunt», no «uncle»: una forma con traducción propia no toma la de su base", async () => {
  const plural = (gloss: string, word: string, extra: string) => [{ pos: "noun", senses: [form(gloss, word, ["masculine", "plural"], extra)] }];
  english = {
    tío: [{ pos: "noun", senses: [{ glosses: ["uncle"] }] }], tía: [{ pos: "noun", senses: [form("female equivalent of tío: aunt; the sister, sister-in-law or female cousin of either parent", "tío", ["feminine"], "aunt; the sister, sister-in-law or female cousin of either parent")] }],
    novia: [{ pos: "noun", senses: [{ glosses: ["female equivalent of novio, girlfriend"], form_of: [{ word: "novio" }, { word: "girlfriend" }], tags: ["feminine", "form-of"] }] }], novio: [{ pos: "noun", senses: [{ glosses: ["boyfriend"] }] }], novias: [{ pos: "noun", senses: [form("plural of novia", "novia", ["feminine", "plural"])] }],
    malo: [{ pos: "adj", senses: [{ glosses: ["bad"] }] }], peor: [{ pos: "adj", senses: [form("comparative degree of malo: worse", "malo", ["comparative", "feminine", "masculine"], "worse")] }],
    nos: [{ pos: "pron", senses: [form("accusative of nosotros: us", "nosotros", ["accusative"], "us")] }, { pos: "noun", senses: [form("plural of no", "no", ["plural"])] }], no: [{ pos: "adv", senses: [{ glosses: ["not"] }] }],
    padres: plural("plural of padre (“parents”)", "padre", "parents"), padre: [{ pos: "noun", senses: [{ glosses: ["father"] }] }], abuelos: plural("plural of abuelo (“grandfather”)", "abuelo", "grandfather"), abuelo: [{ pos: "noun", senses: [{ glosses: ["grandfather"] }] }],
    primer: [{ pos: "adj", senses: [{ glosses: ["apocopic form of primero (first)"], alt_of: [{ word: "primero", extra: "first" }], tags: ["alt-of", "apocopic"] }] }], algun: [{ pos: "det", senses: [{ glosses: ["apocopic form of bueno (“not any”)"], alt_of: [{ word: "bueno", extra: "not any" }], tags: ["alt-of", "apocopic"] }] }], bueno: [BUENO],
    cuarto: [{ pos: "noun", senses: [{ glosses: ["synonym of habitación (“bedroom”)"] }] }], mal: [{ pos: "adj", senses: [{ glosses: ["apocopic form of malo bad; evil"], alt_of: [{ word: "malo bad", extra: "evil" }], tags: ["alt-of", "apocopic"] }] }],
  };
  for (const [w, want] of [["tía", ["aunt"]], ["novia", ["girlfriend"]], ["peor", ["worse"]], ["nos", ["us"]], ["padres", ["parents"]], ["cuarto", ["bedroom"]], ["mal", ["bad", "evil"]]] as [string, string[]][]) { const d = await data(w); assert.deepEqual([en(d), d.lemma], [want, undefined], w); }
  assert.deepEqual([en(await data("novias")), (await data("novias")).lemma], [["girlfriend"], { word: "novia", relation: "plural" }]);
  assert.deepEqual([en(await data("primer")), (await data("algun")).lemma?.word], [["first"], "bueno"]); // si lo suyo no dice cómo, lo de su base
  // «Grandfather» no es «abuelos»: que se vea de cuál es
  assert.deepEqual((await data("abuelos")).lemma, { word: "abuelo", relation: "plural" });
});
test("qué forma es, y de la base solo lo de su clase", async () => {
  english = {
    poder: [{ pos: "verb", senses: [{ glosses: ["can"] }] }, { pos: "noun", senses: [{ glosses: ["power"] }] }], puedo: [{ pos: "verb", senses: [form("first-person singular present indicative of poder", "poder", ["indicative", "present"])] }],
    ir: [{ pos: "verb", senses: [{ glosses: ["to go"] }, { glosses: ["to leave"], tags: ["reflexive"] }] }], irse: [{ pos: "verb", senses: [form("infinitive of ir combined with se", "ir", ["infinitive"])] }],
    gripe: [{ pos: "noun", senses: [{ glosses: ["flu"] }] }], gripa: [{ pos: "noun", senses: [{ glosses: ["alternative form of gripe"], alt_of: [{ word: "gripe" }], tags: ["Colombia", "alt-of", "alternative", "feminine"] }] }],
    planta: [{ pos: "noun", senses: [{ glosses: ["plant"] }] }], llanta: [{ pos: "noun", senses: [{ glosses: ["wheel"] }, { glosses: ["obsolete form of planta"], alt_of: [{ word: "planta" }], tags: ["alt-of", "obsolete"] }] }],
    "o sea": [{ pos: "adv", senses: [{ glosses: ["that is"] }] }], osea: [{ pos: "adv", senses: [{ glosses: ["misspelling of o sea"], alt_of: [{ word: "o sea" }], tags: ["alt-of", "misspelling"] }] }, { pos: "verb", senses: [form("inflection of osear:", "osear", ["present"])] }],
    querer: [{ pos: "verb", senses: [{ glosses: ["to want"] }] }], quiero: [{ pos: "verb", senses: [form("first-person singular present indicative of querer", "querer", ["present"])] }], kiero: [{ pos: "verb", senses: [{ glosses: ["pronunciation spelling of quiero"], alt_of: [{ word: "quiero" }], tags: ["alt-of", "Internet"] }] }],
    "por favor": [{ pos: "adv", senses: [{ glosses: ["please"] }] }], buenos: [{ pos: "adj", senses: [form("masculine plural of bueno", "bueno", ["masculine", "plural"])] }], bueno: [BUENO],
  };
  assert.deepEqual([en(await data("puedo")), (await data("puedo")).lemma?.relation], [["can"], "presente"]);
  assert.equal(en(await data("irse"))[0], "leave");
  assert.deepEqual((await data("gripa")).lemma, { word: "gripe", relation: "variante" });
  assert.deepEqual((await data("buenos")).lemma, { word: "bueno", relation: "plural" });
  assert.deepEqual([en(await data("llanta")), (await data("llanta")).lemma], [["wheel"], undefined]);
  assert.deepEqual((await data("osea")).lemma, { word: "o sea", relation: "escritura incorrecta" });
  assert.deepEqual([(await data("kiero")).ways[0].en, (await data("kiero")).lemma?.word], ["want", "quiero"]);
  assert.deepEqual([(await data("porfavor")).word, (await data("porfavor")).ways[0].en], ["por favor", "please"]);
  for (const [tags, want] of [["gerund", "gerundio"], ["participle past", "participio"], ["preterite indicative", "pasado"], ["future indicative", "futuro"], ["imperfect indicative", "imperfecto"], ["present subjunctive", "subjuntivo"], ["imperative", "imperativo"], ["conditional", "condicional"], ["diminutive masculine", "diminutivo"], ["superlative masculine", "superlativo"], ["comparative", "comparativo"], ["feminine singular", "femenino"]]) {
    english = { otra: [{ pos: "adj", senses: [form("x of base", "bueno", tags.split(" "))] }], bueno: [BUENO] };
    assert.equal((await data("otra")).lemma?.relation, want, tags);
  }
});

// ---------------------------------------------------- Qué traduce y qué explica
test("una palabra sola traduce aunque parezca una explicación; lo que explica, fuera", () => {
  const only = (g: string) => optionsOf(g).map((o) => o.en);
  for (const [g, want] of [
    ["egg", ["egg"]], ["also, too", ["also", "too"]], ["often", ["often"]], ["notebook", ["notebook"]], ["so", ["so"]], ["comb, etc", ["comb"]], ["cookie / biscuit", ["cookie", "biscuit"]], ["to go, from one point to another", ["go"]], ["As a temporary state.", []], ["female equivalent of hijo", []],
    ["used to express wishes of misfortune against someone, or to cast a spell", []], ["a unit of length and area, roughly equivalent to 100 meters or 1 hectare, respectively", []], ["expresses surprise: wow!, why", ["wow", "why"]], ["aunt; the sister, sister-in-law or female cousin of either parent", ["aunt"]], ["to the", ["to the"]], ["with me", ["with me"]],
  ] as [string, string[]][]) assert.deepEqual(only(g), want, g);
  // La aclaración de una no es de las que van delante
  assert.deepEqual(optionsOf("now, right now, (in the negative) anymore").map((o) => o.notes.length), [0, 0, 1]);
  assert.deepEqual(optionsOf("him, you (formal), it").map((o) => o.notes.length), [0, 1, 0]);
});
test("el caso y el registro son los de esa opción", () => {
  const ways = (...senses: object[]) => readWays([{ pos: "noun", senses } as Row], "x", [], new Map([["love", 800], ["hand", 400], ["kill", 300], ["zygote", 0]])), of = (all: ReturnType<typeof ways>, en: string) => all.find((w) => w.en === en)!;
  assert.equal(of(ways({ glosses: ["to kill"] }, { glosses: ["to kill (to annoy)"], synonyms: [{ word: "molestar" }] }), "kill").when_es, "");
  assert.deepEqual([of(ways({ glosses: ["love"], tags: ["formal"] }), "love").register, of(ways({ glosses: ["hand"], topics: ["anatomy"] }), "hand").register, of(ways({ glosses: ["zygote"], topics: ["biology"] }), "zygote").register, of(ways({ glosses: ["poof"] }), "poof").register], ["neutro", "neutro", "técnico", "vulgar"]);
  assert.deepEqual([of(ways({ glosses: ["hand"], topics: ["anatomy"] }), "hand").when_es, of(ways({ glosses: ["bad (at/with something)"] }), "bad").when_es, of(ways({ glosses: ["very"], raw_tags: ["as a response"] }), "very").when_es, of(ways({ glosses: ["treat badly"], raw_tags: ["as ser malo con"] }), "treat badly").when_es], ["", "En una actividad", "", "En «ser malo con»"]);
  // Un sinónimo que nadie conoce no aclara nada; ni una palabra inglesa
  const rare = readWays([{ pos: "noun", senses: [{ glosses: ["church"], synonyms: [{ word: "cras" }, { word: "right" }, { word: "templo" }] }] }], "iglesia", [], new Map([["right", 3000]]), new Map([["cras", 0.1], ["right", 2], ["templo", 20]]));
  assert.equal(rare[0].when_es, "Como «templo»");
});
test("de lo antiguo o de lejos solo se echa mano si no hay más", () => {
  const all = (...senses: object[]) => readWays([{ pos: "noun", senses } as Row], "x", []);
  assert.deepEqual(all({ glosses: ["end"], tags: ["archaic"] }, { glosses: ["goal"], tags: ["archaic"] }).map((w) => w.en), ["end", "goal"]); // «fin»: lo antiguo es el género
  assert.deepEqual(all({ glosses: ["hue"] }, { glosses: ["complexion"], tags: ["archaic"] }).map((w) => w.en), ["hue"]);
  const [avocado] = all({ glosses: ["avocado"], tags: ["Mexico", "Spain", "Venezuela", "Paraguay", "Caribbean"] }), [palta] = all({ glosses: ["palta"], tags: ["Chile"] });
  assert.deepEqual([avocado.far, avocado.when_es, palta.far], [false, "En Latinoamérica", true]);
});
test("no ofrece la palabra engañosa de la que avisa", async () => {
  const ex = (es: string, en: string) => ({ examples: [{ text: es, translation: en }] });
  english = { pretender: [{ pos: "verb", senses: [{ glosses: ["to intend"] }, { glosses: ["to pretend"], ...ex("Pretende ser rico.", "He pretends to be rich.") }] }], asistir: [{ pos: "verb", senses: [{ glosses: ["to assist"], ...ex("Asistió al herido.", "He assisted the wounded man.") }, { glosses: ["to attend"], ...ex("Asistí a clase.", "I attended class.") }] }], embarazada: [{ pos: "adj", senses: [{ glosses: ["pregnant"] }] }] };
  assert.deepEqual([en(await data("pretender")), (await data("pretender")).english?.word], [["intend"], "pretend"]);
  assert.deepEqual(en(await data("asistir")), ["attend", "assist"]); // a veces sí: al final
  assert.equal((await data("embarazada")).english?.word, "embarrassed");
});
test("los ejemplos llevan la palabra", () => {
  const says = (t: string, s: string) => seenAs(t).test(s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase());
  for (const [t, s] of [["dar", "Dame eso."], ["dar", "Se lo dio."], ["ver", "No lo vi."], ["ver", "Nos vemos."], ["saber", "Supe la verdad."]]) assert.ok(says(t, s), s);
  for (const [t, s] of [["dar", "Es de Juan."], ["saber", "Se fue."], ["ver", "Vamos a casa."]]) assert.ok(!says(t, s), s);
  assert.ok(seenAs("quiero ir (pero").source); // un paréntesis suelto no rompe nada
});

// -------------------------------------------------------------------- Frases
test("a una pregunta no se le contesta con una afirmación, ni a un «no» con lo contrario", async () => {
  bank.dir = SHELVES;
  const asked = await data("¿estás bien?"), said = await data("estás bien");
  assert.ok(asked.ways.length && asked.ways.every((w) => /\?$/.test(w.en) || /^are /i.test(w.en)), en(asked).join());
  assert.ok(!/\?$/.test(said.ways[0].en), en(said).join());
  assert.deepEqual([asked.word, (await data("vale la pena")).word], ["¿Estás bien?".toLowerCase(), "vale la pena"]);
  english = { "tener miedo": [{ pos: "verb", senses: [{ glosses: ["to be scared"] }] }], tengo: [{ pos: "verb", senses: [form("first-person singular present indicative of tener", "tener", ["present"])] }] };
  assert.deepEqual([(await data("tengo miedo")).ways.some((w) => w.en === "be scared"), (await data("no tengo miedo")).ways.some((w) => w.en === "be scared")], [true, false]);
  for (const w of ["te quiero (mucho)", "quiero ir (pero no puedo)"]) assert.ok((await lookupSpanish(w))?.found, w);
});
test("lo escrito a mano también sale con otra forma de la palabra", async () => {
  english = { vainas: [{ pos: "noun", senses: [form("plural of vaina", "vaina", ["feminine", "plural"])] }], vaina: [{ pos: "noun", senses: [{ glosses: ["pod"] }] }], hice: [{ pos: "verb", senses: [form("first-person singular preterite indicative of hacer", "hacer", ["preterite"])] }] };
  assert.equal((await data("vainas")).ways[0].en, "thing");
  assert.deepEqual([(await data("hice el oso")).ways[0].en, (await data("hice el oso")).lemma?.word], ["make a fool of yourself", "hacer el oso"]);
  assert.deepEqual([colombian("Papá")[0].en, colombian("papa")[0].en, colombian("papá").length], ["dad", "potato", 1]);
  assert.match(colombian("no des papaya")[0].en, /^don't/);
  assert.ok(hintsFor("hacer el oso").length === 1 && !hintsFor("cariñoso").length);
  // De la mano no puede salir nada a medias
  for (const w of ["listo", "tengo afán", "me hace falta", "medias", "o sea", "chimba", "a la orden", "pitillo"]) for (const x of colombian(w)) assert.ok(x.when_es && x.note_es && x.examples.every((e) => e.es && e.en), `${w}: ${x.en}`);
});

// ------------------------------------------------- En la forma que se buscó
test("la opción va en el mismo tiempo y número que lo buscado", () => {
  const heard = new Map("bring brings brought bringing walk walks walked walking stop stops stopped stopping try tries tried shoe shoes box boxes child children hair hairs feel feels felt take takes took".split(" ").map((w) => [w, 9]));
  const as = (en: string, relation: string, tags = "third-person singular", kind = "verb", real: { es: string; en: string }[] = []) => inflect(en, { word: "x", relation, tags: tags.split(" "), kinds: [kind] }, real, heard);
  for (const [en, relation, want] of [["bring", "pasado", "brought"], ["walk", "pasado", "walked"], ["stop", "pasado", "stopped"], ["try", "pasado", "tried"], ["be", "imperfecto", "was"], ["give up", "participio", "given up"], ["stop", "gerundio", "stopping"], ["lie", "gerundio", "lying"], ["be", "futuro", "will be"], ["like", "condicional", "would like"], ["can", "condicional", "could"], ["must", "pasado", "had to"], ["there be", "imperfecto", "there was"], ["I mean", "pasado", "I mean"], ["bring", "subjuntivo", "bring"]]) assert.equal(as(en, relation), want, `${en}, ${relation}`);
  assert.deepEqual([as("be", "presente"), as("be", "presente", "first-person singular"), as("be", "presente", "third-person plural"), as("be", "pasado", "third-person plural")], ["is", "am", "are", "were"]);
  // «Espera» es «waits», pero en las frases es «wait!»
  assert.deepEqual([as("bring", "presente"), as("bring", "presente", undefined, undefined, [{ es: "Trae pan.", en: "He brings bread." }])], ["bring", "brings"]);
  for (const [en, want] of [["shoe", "shoes"], ["box", "boxes"], ["child", "children"], ["hair", "hair"], ["advice", "advice"], ["piece of cake", "piece of cake"], ["zebu", "zebu"]]) assert.equal(as(en, "plural", "plural", "noun"), want);
  assert.equal(as("red", "plural", "plural", "adj"), "red");
});
test("una forma se dice en su forma, y con «me», «lo» o un artículo también se encuentra", async () => {
  const verb = (gloss: string, word: string, tags: string) => [{ pos: "verb", senses: [form(gloss, word, tags.split(" "))] }];
  english = {
    zapatos: [{ pos: "noun", senses: [form("plural of zapato", "zapato", ["plural"])] }], zapato: [{ pos: "noun", senses: [{ glosses: ["shoe"] }] }],
    rompió: verb("third-person singular preterite indicative of romper", "romper", "third-person singular preterite"), romper: [{ pos: "verb", senses: [{ glosses: ["to break"] }] }],
    olvídalo: verb("second-person singular imperative of olvidar combined with lo", "olvidar", "imperative accusative second-person singular"), olvidar: [{ pos: "verb", senses: [{ glosses: ["to forget"] }] }],
    tráeme: verb("second-person singular imperative of traer combined with me", "traer", "imperative second-person singular"), traer: [{ pos: "verb", senses: [{ glosses: ["to bring"] }] }],
    vete: [{ pos: "verb", senses: [form("imperative of ir combined with te", "ir", ["imperative"]), form("imperative of ver combined with te", "ver", ["imperative"])] }], ir: [{ pos: "verb", senses: [{ glosses: ["to go"] }] }], ver: [{ pos: "verb", senses: [{ glosses: ["to see"] }] }],
    levanté: verb("first-person singular preterite indicative of levantar", "levantar", "first-person singular preterite"), levantar: [{ pos: "verb", senses: [{ glosses: ["to raise"] }, { glosses: ["to get up"], tags: ["pronominal"] }] }],
    pinta: [{ pos: "noun", senses: [{ glosses: ["look"] }] }, { pos: "verb", senses: [form("x of pintar", "pintar", ["present", "third-person", "singular"])] }],
  };
  assert.deepEqual([en(await data("zapatos")), en(await data("rompió"))], [["shoes"], ["broke"]]);
  assert.deepEqual([(await data("olvídalo")).lemma?.word, en(await data("olvídalo"))], ["olvidar", ["forget"]]); // «accusative» es el «lo», no la palabra
  assert.deepEqual([en(await data("tráeme"))[0], (await data("vete")).lemma?.word], ["bring me", "ir"]);
  const up = await data("me levanté");
  assert.deepEqual([up.word, up.lemma, en(up)[0], en(await data("levanté"))[0]], ["me levanté", { word: "levantar", relation: "pasado" }, "got up", "raised"]);
  assert.deepEqual(en(await data("la pinta")), ["look"]);
  bank.dir = SHELVES; // así, sola, ya la tradujo alguien
  assert.equal(en(await data("vete"))[0], "go away");
});
test("de primeras, lo que diría cualquiera, aunque la fuente no lo traiga; y sin lo que no aclara nada", async () => {
  const ex = (es: string, en: string) => ({ text: es, translation: en });
  english = {
    vaso: [{ pos: "noun", senses: [{ glosses: ["drinking glass"] }] }], casa: [{ pos: "noun", senses: [{ glosses: ["house"] }] }],
    // «Shirt» no aclara nada, y «bad at» solo se dice en El Salvador, aunque traiga ejemplo
    luna: [{ pos: "noun", senses: [{ glosses: ["moon"], examples: [ex("La luna brilla.", "The moon is shining."), ex("Veo la luna.", "I see the moon.")] }, { glosses: ["shirt"] }, { glosses: ["bad at"], tags: ["El-Salvador"], examples: [ex("Es luna para cantar.", "He is bad at singing.")] }] }],
  };
  english.morral = [{ pos: "noun", senses: [{ glosses: ["shoe"] }, { glosses: ["zebuish"], topics: ["nautical"] }, { glosses: ["hand"], tags: ["slang"], raw_tags: ["Colombia"] }] }];
  assert.deepEqual(en(await data("morral")), ["shoe"]); // ni lo que no se oye nunca, ni jerga sin un ejemplo
  assert.deepEqual([en(await data("vaso")), en(await data("casa")), en(await data("luna"))], [["glass", "drinking glass"], ["house", "home"], ["moon"]]);
  // «Casa» también es de «casar», pero ninguna frase la usa así
  Object.assign(english, { casar: [{ pos: "verb", senses: [{ glosses: ["to marry"], examples: [ex("El cura casó a la pareja.", "The priest married the couple.")] }] }], casa: [...(english.casa as object[]), { pos: "verb", senses: [form("x of casar", "casar", ["present", "third-person", "singular"])] }] });
  bank.dir = SHELVES;
  assert.deepEqual(en(await data("casa")), ["house", "home"]);
});
test("de qué verbo es y de cuándo lo deciden las frases", async () => {
  bank.dir = SHELVES;
  const we = (word: string) => [{ pos: "verb", senses: [form(`first-person plural present/preterite indicative of ${word}`, word, ["first-person", "plural", "present", "preterite"])] }];
  english = {
    era: [{ pos: "noun", senses: [{ glosses: ["age"] }] }, { pos: "verb", senses: [form("x of ser", "ser", ["imperfect", "third-person", "singular"])] }], ser: [{ pos: "verb", senses: [{ glosses: ["to be"] }] }],
    necesitamos: we("necesitar"), necesitar: [{ pos: "verb", senses: [{ glosses: ["to need"] }] }], ganamos: we("ganar"), ganar: [{ pos: "verb", senses: [{ glosses: ["to win"] }] }],
  };
  assert.equal(en(await data("era"))[0], "was"); // «age» casi nunca
  assert.deepEqual([(await data("necesitamos")).lemma?.relation, (await data("ganamos")).lemma?.relation, en(await data("ganamos"))], ["presente", "pasado", ["won"]]);
});
test("países, ciudades y nombres", async () => {
  english = { Inglaterra: [{ pos: "name", senses: [{ glosses: ["England (a constituent country of the United Kingdom)"] }] }], Juan: [{ pos: "name", senses: [{ glosses: ["a male given name, equivalent to English John or Sean"] }] }], "Estados Unidos": [{ pos: "name", senses: [{ glosses: ["United States (a country in North America)"] }] }] };
  const england = await data("inglaterra");
  assert.deepEqual([england.word, england.ways[0].en, england.ways[0].when_es], ["Inglaterra", "England", "Un país"]);
  assert.deepEqual([en(await data("juan")), en(await data("estados unidos"))], [["John"], ["United States"]]);
  bank.dir = SHELVES;
  english = { París: [{ pos: "name", senses: [{ glosses: ["Paris (the capital and largest city of France)"] }] }], parís: [{ pos: "verb", senses: [form("x of parir", "parir", ["present"])] }], parir: [{ pos: "verb", senses: [{ glosses: ["to give birth"] }] }] };
  assert.deepEqual(en(await data("parís")), ["Paris"]);
});
test("ni la ortografía británica ni la etiqueta de la palabra española confunden", () => {
  const only = (g: string) => optionsOf(g).map((o) => o.en);
  for (const [g, want] of [["colour, neighbour", ["color", "neighbor"]], ["tyre", ["tire"]], ["hour, flour", ["hour", "flour"]], ["see you later!", ["see you later"]], ["see parienta", []], ["hey! listen!", ["hey", "listen"]], ["female cousin", ["cousin"]], ["cliché", ["cliché"]], ["masculine singular definite article", []], ["to ask for something", ["ask for"]], ["to know how to do something", ["know how to"]], ["something", ["something"]]] as [string, string[]][]) assert.deepEqual(only(g), want, g);
  // «Pola» es informal, pero «beer» no; «hot», de «estar bueno», sí. Con la segunda acepción se ve
  const label = (en: string, raw = "", more: object[] = []) => readWays([{ pos: "noun", senses: [...more, { glosses: [en], tags: ["colloquial"], raw_glosses: [`${raw}${en}`] }] } as Row], "x", [], new Map([["beer", 60], ["hair", 140], ["hot", 170], ["you", 9000]])).find((w) => w.en === en)!.register, good = [{ glosses: ["good"] }];
  assert.deepEqual([label("beer"), label("hot", "", good), label("hair", "(colloquially chiefly Latin America) ", good), label("you", "", good)], ["neutro", "informal", "neutro", "neutro"]);
});
test("lo escrito a mano habla de quien toca", async () => {
  english = { da: [{ pos: "verb", senses: [form("x of dar", "dar", ["present", "third-person", "singular"])] }] };
  assert.deepEqual([(await data("me da pena")).ways[0].en, (await data("le da pena")).ways[0].en, (await data("le da miedo")).ways[0].en], ["I'm embarrassed", "be embarrassed", "be scared of"]);
  assert.deepEqual([en(await data("mama")).slice(0, 2), en(await data("mamá"))], [["mom", "breast"], ["mom"]]);
  assert.deepEqual([colombian("¿está bien?")[0].en, colombian("está bien")[0].en, colombian("qué pereza")[0].en], ["is that okay?", "okay", "what a drag"]);
});
