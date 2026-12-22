import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { bank, savedSentences } from "../lib/sentence-bank.ts";

// Las rutas usan «@/…» y `after`, que solo entiende Next. Ninguna prueba sale a la red: `fetch` es siempre de mentira.
registerHooks({
  resolve: (s, c, next) => (s === "next/server" ? { url: "data:text/javascript,export const after = (f) => void f()", shortCircuit: true } : next(s.startsWith("@/") ? new URL(`../${s.slice(2)}.ts`, import.meta.url).href : s, c)),
});
const { accentOf, audioUrl, cleanGloss, cleanTranslation, equivalents, lemmaOf, lookup, phrases, pickAudio, pickExamples, pluralize, rankExpressions, rankTranslations, readSpanish, seenAs, SourceDown, tatoeba } = await import("../lib/dictionary.ts");
const { buildTips } = await import("../lib/tips.ts");
const { GET: wordGet } = await import("../app/api/word/route.ts");
const { GET: phrasesGet } = await import("../app/api/phrases/route.ts");
const { GET: suggestGet } = await import("../app/api/suggest/route.ts");

type Reply = unknown | number | "cuelga";
/** Lo que contesta cada fuente, por palabra. Un número es un código de error; lo que falta, «no existe». */
type Net = { free?: Record<string, Reply>; es?: Record<string, Reply>; en?: Record<string, Reply>; spanish?: Record<string, Reply>; muse?: Record<string, Reply>; pairs?: [string, string][] | number };
let net: Net = {};
const SHELVES = bank.dir;
beforeEach(() => {
  bank.dir = "/no-existe"; // cada prueba trae sus propias frases
  tatoeba.quiet = 0;
  net = {};
  globalThis.fetch = (async (input: string) => {
    const url = decodeURIComponent(String(input)), last = url.split("/").at(-1)!;
    const say = (r: Reply, none: () => Response) => (r === undefined ? none() : r === "cuelga" ? new Promise<Response>(() => {}) : typeof r === "number" ? new Response("", { status: r }) : Array.isArray(r) && url.includes("kaikki") ? new Response(r.map((x) => JSON.stringify(x)).join("\n")) : Response.json(r));
    const missing = () => new Response("", { status: 404 });
    if (url.includes("freedictionaryapi")) return say(net.free?.[last.replace(/\?.*/, "")], () => Response.json({ word: last.replace(/\?.*/, ""), entries: [] }));
    if (url.includes("kaikki.org")) return say(net[url.includes("eswiktionary") ? "es" : url.includes("/Spanish/") ? "spanish" : "en"]?.[last.replace(".jsonl", "")], missing);
    if (url.includes("datamuse")) return say(net.muse?.[last], () => Response.json([]));
    if (url.includes("tatoeba")) return typeof net.pairs === "number" ? new Response("", { status: net.pairs }) : Response.json({ data: (net.pairs ?? []).map(([text, es]) => ({ text, translations: [{ text: es, is_direct: true }] })) });
    // La lista se guarda en memoria: es la misma para todas las pruebas
    return new Response(url.includes("/en/") ? "run 200000\nrunning 60000\nthought 300000\nout 900000\nhouse 90000\ncorner 9000\ndo 3000000\ndoe 400" : "correr 9000\nniño 90000\ncabrito 200\nlograr 9000\nsalir 90000\ngrande 105000");
  }) as typeof fetch;
});

const free = (word: string, ...entries: object[]) => ({ word, entries, source: { url: `https://en.wiktionary.org/wiki/${word}` } });
const row = (pos_title: string, glosses: string[], more: object = {}) => ({ pos: "x", pos_title, senses: glosses.map((g) => ({ glosses: [g] })), ...more });
const ipa = (text: string, ...tags: string[]) => ({ type: "ipa", text, tags });

// ------------------------------------------------------------ Textos en español

test("glosas: sin restos de la edición wiki, sin mayúscula ni punto", () => {
  for (const [from, to] of [
    ["Correr.", "correr"], ["(seguido de un participio pasado) Ser.", "(seguido de un participio pasado) ser"], ["Ardilla (Sciuridae)²", "ardilla (Sciuridae)²"], ["(Puma concolor) Puma.", "puma"], ["cubiertos_(5,6), cubertería", "cubiertos, cubertería"],
    ["Contracción de el verbo could", "contracción del verbo could"], ["EE. UU.", "EE. UU."], ["De un recurso: Consumir, usar.", "de un recurso: consumir, usar"], ["Construir el modo cohortativo. Ver let us y let's.", "construir el modo cohortativo"],
  ]) assert.equal(cleanGloss(from), to, from);
  assert.equal(cleanGloss("Turquía.", true), "Turquía");
});
test("equivalencias: solo lo que se puede decir suelto", () => {
  for (const [text, want] of [
    ["funcionar, estar en marcha", ["funcionar", "estar en marcha"]], ["hombre muy preocupado por su aspecto y modales", []], ["tratamiento o vocativo para un hombre", []], ["línea o límite que no debe traspasarse", []],
    ["seguir vigente, hablando de leyes, acuerdos, etc", ["seguir vigente"]], ["inglés; perteneciente o relativo a Inglaterra, sus habitantes, o al idioma inglés", ["inglés"]], ["el acto o proceso de explicar: explicación", ["explicación"]], ["decaer: estar o llegar a estar sucio", ["decaer"]],
    ["dicho del mar: agitado, picado", ["agitado", "picado"]], ["(seguido de un participio pasado) ser", []], ["bonito, bonita", ["bonito"]], ["contracción de 'how is': \"cómo es\"", ["cómo es"]], ["sólo", ["solo"]],
  ] as [string, string[]][]) assert.deepEqual(equivalents(text), want, text);
});
test("wikcionario español: definiciones por un lado y formas por otro", () => {
  const { entries, forms } = readSpanish([row("Forma sustantiva", ["Pies. Forma del plural de foot."]), row("Forma verbal", ["Pasado simple del verbo (to) bear².", "Tercera persona del singular (he) del pasado simple de indicativo del verbo (to) be (\"ser\").", "Primera persona del singular (I) del presente simple del verbo (to) be."])], "x");
  assert.deepEqual(entries.map((e) => [e.pos, e.senses.map((s) => s.text)]), [["sustantivo", ["pies"]]]);
  assert.deepEqual(forms, [{ word: "foot", relation: "plural" }, { word: "bear", relation: "pasado simple" }, { word: "be", relation: "pasado simple" }, { word: "be", relation: "presente" }]);
  assert.equal(readSpanish([row("Forma adjetiva", ["Comparativo irregular de bad: peor."])], "worse").entries[0].senses[0].text, "peor");
  assert.equal(readSpanish([row("Sustantivo", ["Participio."])], "participle").entries[0].senses[0].text, "participio"); // el término, no una forma
  assert.equal(readSpanish([row("Sustantivo propio", ["Turquía."])], "Turkey").entries[0].senses[0].text, "Turquía");
  assert.equal(readSpanish([row("Sustantivo", ["Lunes."])], "Monday").entries[0].senses[0].text, "lunes");
});

// --------------------------------------------------------------- Traducciones

test("reconoce una traducción aunque esté conjugada", () => {
  const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  for (const [t, s] of [["cerrar", "Cierra la puerta."], ["encontrar", "Lo encontré."], ["conseguir", "Consiguió trabajo."], ["pedir", "Pidió agua."], ["buscar", "Lo busqué."], ["leer", "Leyó."], ["construir", "Construyeron un puente."], ["ponerse", "Se puso el abrigo."], ["tener cuidado", "Ten mucho cuidado."], ["luz", "Apaga las luces."], ["ir", "Vamos."], ["hacer", "Hazlo."]])
    assert.match(plain(s), seenAs(t), t);
  for (const [t, s] of [["usar", "Usted sabe."], ["ir", "Irma vino."], ["ver", "En verdad."], ["mano", "Mi hermano."], ["par", "Para mí."], ["cama", "El camarero."]]) assert.doesNotMatch(plain(s), seenAs(t), t);
});
test("la traducción que de verdad se usa va delante", () => {
  const kid = [{ pos: "sustantivo", senses: [{ text: "cabrito, chivo", labels: [] }, { text: "niño, chico", labels: [] }] }];
  const pairs = ["El niño duerme.", "Los niños juegan.", "Es un niño listo.", "Un niño lloró.", "¿Qué quiere el niño?"].map((es) => ({ en: "The kid.", es }));
  assert.equal(rankTranslations([], kid)[0], "cabrito");
  assert.equal(rankTranslations([], kid, [], ["n"], pairs)[0], "niño");
  // «aguar» no se queda con las pruebas de «agua», y lo rebuscado baja
  const water = [{ pos: "verbo", senses: [{ text: "aguar, regar", labels: [] }] }, { pos: "sustantivo", senses: [{ text: "linfa, agua", labels: [] }] }], drink = pairs.map((p) => ({ ...p, es: "Dame agua." }));
  assert.deepEqual(rankTranslations([], water, [], ["n", "v"], drink, new Map([["agua", 300], ["regar", 2]])).slice(0, 1), ["agua"]);
  assert.equal(rankTranslations([], water, [], ["n", "v"], drink, new Map([["agua", 300], ["regar", 2]])).includes("linfa"), false);
});
test("traducciones limpias y plurales", () => {
  for (const [from, to] of [["cúyo", undefined], ["sólo", "solo"], ["gran", "grande"], ["mientra(s)", "mientras"], ["tiempo meteorológico m temperie", "tiempo meteorológico"], ["maguer (disused)", undefined], ["té", "té"], ["aa", undefined], ["¡hola!", "hola"]] as const) assert.equal(cleanTranslation(from), to, from);
  for (const [one, many] of [["amigo", "amigos"], ["canción", "canciones"], ["joven", "jóvenes"], ["país", "países"], ["raíz", "raíces"], ["lunes", "lunes"], ["mes", "meses"], ["arma de fuego", "armas de fuego"]]) assert.equal(pluralize(one), many);
});
test("frases: solo con la palabra exacta y primero las que se reconocen", () => {
  const out = pickExamples([{ en: "He runs a shop.", es: "Tiene una tienda." }, { en: "He runs every day.", es: "Corre todos los días." }, { en: "They run fast, you know.", es: "Corréis mucho, ya sabéis." }], ["correr"]);
  assert.deepEqual(out.map((p) => p.es), ["Corre todos los días.", "Tiene una tienda."]); // «vosotros» no se usa en Colombia
});

// ---------------------------------------------------------------- Grabaciones

test("grabaciones: dirección y acento", () => {
  assert.equal(audioUrl("en-us-run.ogg"), "https://upload.wikimedia.org/wikipedia/commons/transcoded/a/a9/En-us-run.ogg/En-us-run.ogg.mp3");
  assert.match(audioUrl("LL-Q1860 (eng)-Vealhurl-can&#x27;t.wav"), /LL-Q1860_\(eng\)-Vealhurl-can't\.wav\.mp3$/);
  assert.doesNotMatch(audioUrl("Hello.mp3"), /transcoded/);
  for (const [file, tags, want] of [
    ["En-us-run.ogg", ["Londres"], "us"], ["en-uk-to read.ogg", [], "uk"], ["En-au-run.ogg", [], "au"], ["LL-Q1860 (eng)-Vealhurl-run.wav", [], "uk"], ["x.ogg", ["California"], "us"], ["x.ogg", ["London"], "uk"], ["x.ogg", ["Queensland", "Australia"], "au"],
    ["x.ogg", ["Scotland", "UK"], "otro"], ["x.ogg", ["Etimología 1: Received Pronunciation, General American"], "otro"], ["x.ogg", [], "otro"],
  ] as [string, string[], string][]) assert.equal(accentOf(file, tags), want, file + tags);
});
test("grabaciones: la de un homógrafo no se cuela y EE. UU. va primero", () => {
  const rows = [
    { pos: "noun", senses: [], sounds: [{ ipa: "/lɛd/" }, { audio: "En-us-lead-metal.ogg", tags: ["US"] }] },
    { pos: "verb", senses: [], sounds: [{ ipa: "/liːd/" }, { audio: "En-uk-to lead.ogg" }, { audio: "En-us-lead-guide.ogg", tags: ["US"] }, { audio: "En-us-leading.ogg" }] },
  ];
  const got = pickAudio(rows, "lead", ["liid"], ["led"]);
  assert.deepEqual(got.map((a) => [a.accent, a.url.split("/").at(-1)]), [["us", "En-us-lead-guide.ogg.mp3"], ["uk", "En-uk-to_lead.ogg.mp3"]]);
  // En la edición española van todas juntas, cada una detrás de su AFI
  const read = [{ pos: "verb", pos_title: "Verbo", senses: [], sounds: [{ ipa: "/ɹiːd/", audio: "en-us-read.ogg" }, { ipa: "/ɹɛd/", audio: "En-uk-red.ogg" }] }];
  assert.equal(pickAudio(read, "read", ["riid"], ["red"]).length, 1);
});

// ---------------------------------------------------------------- Locuciones

test("locuciones: útiles, sin repetir y sin rarezas", () => {
  const muse = (word: string, dicts: number, f = 1) => ({ word, score: 5000 + dicts, tags: [`f:${f}`] });
  const found = [muse("feet of clay", 20), muse("drag ones feet", 18), muse("drag one's feet", 9), muse("left gastric feet artery", 12), muse("cold feet", 21, 2), muse("feet up shit creek", 30), muse("feet xyz", 3), muse("webbed gastric feet", 25)];
  const counts = new Map([["one", 900], ["ones", 40], ["clay", 9], ["drag", 30], ["cold", 100], ["left", 500], ["artery", 3]]);
  const got = rankExpressions("feet", found, { idioms: ["itchy feet"], counts });
  assert.deepEqual([...got].sort(), ["cold feet", "drag one's feet", "feet of clay", "itchy feet"]);
  assert.deepEqual(rankExpressions("run", [muse("run out", 30, 4), muse("run off", 26, 2), muse("home run", 31, 1)], { verb: true, pairs: Array(3).fill({ en: "We hit a home run.", es: "" }) })[0], "home run"); // la que se oye en las frases
  assert.deepEqual(rankExpressions("the", [muse("the city", 40), muse("the other day", 16)]), ["the other day"]);
});

// ------------------------------------------------------------------ Consulta

const RUN = free("run", { partOfSpeech: "verb", pronunciations: [ipa("/ɹʌn/")], forms: [{ word: "runs", tags: ["present", "singular", "third-person"] }, { word: "ran", tags: ["past"] }, { word: "run", tags: ["participle", "past"] }], senses: [{ definition: "To move swiftly." }] });
const RUN_ES = [row("Verbo", ["Correr."], { sounds: [{ ipa: "/ɹʌn/", audio: "En-us-run.ogg", raw_tags: ["California"] }] })];
const data = async (w: string) => { const r = await lookup(w); assert.ok(r.found, `${w} no se encontró`); return { ...r.data, partial: r.partial }; };

test("una forma lleva a su palabra y trae sus traducciones", async () => {
  net = { free: { run: RUN, ran: free("ran", { partOfSpeech: "verb", senses: [{ definition: "simple past of run" }] }) }, es: { run: RUN_ES, ran: [row("Forma verbal", ["Pasado simple del verbo (to) run."])] } };
  const d = await data("ran");
  assert.deepEqual(d.lemma, { word: "run", relation: "pasado simple" });
  assert.deepEqual(d.translations, ["correr"]);
  assert.equal(d.partial, false);
});
test("«eyes» son ojos, «bigger» es más grande y «does» viene de «do»", async () => {
  const third = (v: string) => row("Forma verbal", [`Tercera persona del singular (he, she, it) del presente simple del verbo (to) ${v}.`]);
  net = {
    es: {
      eyes: [row("Forma sustantiva", ["Forma del plural de eye."]), third("eye")], eye: [row("Sustantivo", ["Ojo."]), row("Verbo", ["Mirar."])],
      bigger: [row("Forma adjetiva", ["Comparativo de big: sumamente big."])], big: [row("Adjetivo", ["Grande."])], does: [row("Forma sustantiva", ["Forma del plural de doe."]), third("do")],
    },
    pairs: ["Tiene ojos azules.", "Cierra los ojos.", "Abre los ojos.", "Me duelen los ojos.", "Sus ojos brillan."].map((es) => ["Her eyes are blue.", es]),
  };
  assert.deepEqual([(await data("eyes")).lemma, (await data("eyes")).translations], [{ word: "eye", relation: "plural" }, ["ojos"]]);
  assert.deepEqual([(await data("bigger")).lemma, (await data("bigger")).translations], [{ word: "big", relation: "comparativo" }, ["más grande"]]);
  assert.deepEqual((await data("does")).lemma, { word: "do", relation: "tercera persona del singular" });
});
test("una grosería solo traduce otra", async () => {
  const rows = (word: string) => [{ pos: "noun", senses: [{ raw_glosses: ["A thing."] }], translations: [{ code: "es", word }] }];
  net = { free: { leg: free("leg", { partOfSpeech: "noun", senses: [{ definition: "A limb." }] }), shit: free("shit", { partOfSpeech: "noun", senses: [{ definition: "Solid waste." }] }) }, en: { leg: rows("mierda"), shit: rows("mierda") } };
  assert.deepEqual((await data("leg")).translations, []);
  assert.deepEqual((await data("shit")).translations, ["mierda"]);
});
test("lema: ni inventado ni ajeno", () => {
  const entries = (...defs: string[]) => defs.map((def) => ({ pos: "verb", forms: [], senses: [{ def, labels: [], old: false, examples: [], es: [], children: [], formOf: undefined }], synonyms: [], antonyms: [] }));
  assert.equal(lemmaOf("tired", [{ pos: "adjetivo", senses: [], sounds: [] }], [{ word: "cansar", relation: "pasado simple" }], []), undefined); // error de la fuente
  assert.equal(lemmaOf("would", [], [], entries("past tense of will")), undefined);
  assert.equal(lemmaOf("ground", [], [], entries("simple past and past participle of grind")), undefined);
  assert.deepEqual(lemmaOf("TV", [], [], entries("Abbreviation of television.", "Initialism of tidal volume."), () => 30), { word: "television", relation: "abreviatura" });
  assert.equal(lemmaOf("ma", [], [], entries("Abbreviation of milli-arcsecond.")), undefined); // una base que nadie oye
  assert.deepEqual(lemmaOf("wich", [], [], entries("Alternative spelling of wych.", "Misspelling of which."), (w) => (w === "which" ? 800 : 0)), { word: "which", relation: "escritura incorrecta" });
  assert.deepEqual(lemmaOf("rock 'n' roll", [], [], entries("Alternative spelling of rock and roll.")), { word: "rock and roll", relation: "variante" });
  assert.deepEqual(lemmaOf("went", [], [{ word: "go", relation: "pasado simple" }], []), { word: "go", relation: "pasado simple" });
  assert.deepEqual(lemmaOf("runs", [], [{ word: "run", relation: "plural" }, { word: "run", relation: "tercera persona del singular" }], []), { word: "run", relation: "plural y tercera persona" });
});
test("mayúsculas y apóstrofos", async () => {
  const noun = (word: string, def: string) => free(word, { partOfSpeech: "noun", senses: [{ definition: def }] });
  net = {
    free: { Monday: noun("Monday", "The first day."), polish: noun("polish", "A shine."), Polish: noun("Polish", "The language."), TV: noun("TV", "Abbreviation of television."), "I'm": free("I'm", { partOfSpeech: "contraction", senses: [{ definition: "Contraction of I am." }] }), mother: noun("mother", "A parent.") },
    es: { Monday: [row("Sustantivo", ["Lunes."])], polish: [row("Sustantivo", ["Brillo."])], Polish: [row("Adjetivo", ["Polaco."])], "I'm": [row("Contracción", ["Contracción de I y am: \"soy\", \"estoy\"."])], mother: [row("Sustantivo", ["Madre."])] },
  };
  assert.equal((await data("monday")).word, "Monday");
  assert.deepEqual((await data("monday")).translations, ["lunes"]);
  assert.equal((await data("polish")).word, "polish");
  assert.equal((await data("Polish")).word, "Polish");
  assert.equal((await data("tv")).word, "TV");
  assert.deepEqual((await data("i'm")).translations, ["soy", "estoy"]);
  assert.equal((await data("MOTHER")).word, "mother");
  assert.equal((await data("mother's")).word, "mother");
  assert.equal((await data("a mother")).word, "mother");
});
test("escrita en español: responde con las palabras inglesas", async () => {
  net = {
    free: { grande: free("grande", { partOfSpeech: "noun", senses: [{ definition: "Alternative form of grandee." }, { definition: "A cup of coffee." }, { definition: "A thing." }, { definition: "Other." }, { definition: "Another." }] }) },
    spanish: {
      casa: [{ pos: "noun", senses: [{ glosses: ["house (a building (of any kind))"] }, { glosses: ["asshole"] }] }], grande: [{ pos: "adj", senses: [{ glosses: ["big, large"] }] }],
      quiero: [{ pos: "verb", senses: [{ glosses: ["first-person of querer"], tags: ["form-of"], form_of: [{ word: "querer" }] }] }], querer: [{ pos: "verb", senses: [{ glosses: ["to want; to love"] }] }], canción: [{ pos: "noun", senses: [{ glosses: ["song"] }] }],
    },
    muse: { "sug?v=es&max=10&s=cancion": [{ word: "canción", score: 1 }] },
  };
  const hit = async (w: string) => { const r = await lookup(w); assert.equal(r.found, false); return r.found ? undefined : r.spanish; };
  assert.deepEqual(await hit("casa"), { word: "casa", meanings: [{ pos: "noun", text: "house" }] });
  assert.deepEqual(await hit("grande"), { word: "grande", meanings: [{ pos: "adjective", text: "big, large" }] });
  assert.deepEqual(await hit("quiero"), { word: "querer", meanings: [{ pos: "verb", text: "want; love" }] });
  assert.equal((await hit("cancion"))?.word, "canción");
});
test("escrita igual en los dos idiomas: abre la inglesa y avisa de la española", async () => {
  net = {
    free: { resume: free("resume", { partOfSpeech: "verb", senses: [{ definition: "To start again." }] }), inspire: free("inspire", { partOfSpeech: "verb", senses: [{ definition: "To give ideas." }] }) },
    spanish: {
      resume: [{ pos: "verb", senses: [{ glosses: ["form of resumir"], tags: ["form-of"], form_of: [{ word: "resumir" }] }] }], resumir: [{ pos: "verb", senses: [{ glosses: ["to summarize"] }] }],
      inspire: [{ pos: "verb", senses: [{ glosses: ["form of inspirar"], tags: ["form-of"], form_of: [{ word: "inspirar" }] }] }], inspirar: [{ pos: "verb", senses: [{ glosses: ["to inspire"] }] }],
    },
  };
  const d = await data("resume");
  assert.deepEqual(d.spanishToo, { word: "resumir", meanings: [{ pos: "verb", text: "summarize" }] });
  assert.deepEqual([d.translations[0], d.twin?.translations[0], d.twin?.us], ["reanudar", "currículum", "/ˈɹɛz.ə.meɪ/"]);
  assert.equal((await data("inspire")).spanishToo, undefined); // «inspirar es inspire» no diría nada
});
test("sin frases, va delante la traducción que más se oye", () => {
  const goat = [{ pos: "sustantivo", senses: [{ text: "cabrito, chivo", labels: [] }, { text: "niño, chico", labels: [] }] }];
  assert.equal(rankTranslations([], goat, [], ["n"], [], new Map([["niño", 200], ["cabrito", 0.5], ["chivo", 1], ["chico", 150]]))[0], "niño");
});
test("lo puesto a mano también vale para las formas, sin mezclar categorías", async () => {
  net = { es: { places: [row("Forma sustantiva", ["Forma del plural de place."])], place: [row("Sustantivo", ["Lugar, sitio."]), row("Verbo", ["Poner, colocar."])] } };
  assert.deepEqual((await data("places")).translations, ["lugares", "sitios"]);
});
test("mal escrita: sugiere la más parecida que se oye", async () => {
  net = {
    free: { runing: free("runing", { partOfSpeech: "verb", senses: [{ definition: "present participle and gerund of rune" }] }) },
    muse: { "sug?max=10&s=runing": [{ word: "running", score: 2 }, { word: "runes", score: 1 }], "sug?max=10&s=asdfgh": [{ word: "asd", score: 1 }] },
  };
  const got = async (w: string) => { const r = await lookup(w); return r.found ? r.data.lemma : r.suggestions; };
  assert.deepEqual(await got("runing"), ["running"]); // no «rune», que nadie busca
  assert.deepEqual(await got("asdfgh"), []);
});
test("«constructor» es una palabra como cualquier otra", async () => {
  net = { free: { constructor: free("constructor", { partOfSpeech: "noun", senses: [{ definition: "A builder." }] }) }, es: { constructor: [row("Sustantivo", ["Constructor."])] } };
  const d = await data("constructor");
  assert.deepEqual(d.translations, ["constructor"]);
  assert.deepEqual(buildTips(d), []);
});
test("si cae la principal responde lo demás, y la caché es corta", async () => {
  net = { free: { run: 503 }, es: { run: RUN_ES }, en: { run: [{ pos: "verb", senses: [{ raw_glosses: ["(intransitive) To move swiftly."] }], sounds: [{ ipa: "/ɹʌn/" }] }] } };
  const d = await data("run");
  assert.deepEqual(d.translations, ["correr"]);
  assert.equal(d.entries[0].senses[0].def, "To move swiftly."); // de la copia de kaikki
  assert.equal(d.partial, true);
  const get = (w: string) => wordGet(new Request(`http://x/api/word?w=${encodeURIComponent(w)}`));
  assert.equal((await get("run")).headers.get("cache-control"), "public, s-maxage=60");
  net.free = { run: RUN };
  const ok = await get("run");
  assert.match(ok.headers.get("cache-control")!, /s-maxage=604800/);
  assert.equal("partial" in ((await ok.json()) as object), false);
  net = { free: { run: 503 }, es: { run: 429 }, en: { run: 500 } };
  await assert.rejects(lookup("run"), SourceDown);
  assert.equal((await get("run")).status, 502);
  assert.equal((await get("<b>")).status, 400);
});
test("una secundaria caída o colgada no tumba ni retrasa mucho", async () => {
  net = { free: { run: RUN }, es: { run: RUN_ES }, en: { run: "cuelga" }, muse: { "words?sp=run *&md=fp&max=100": 500 }, pairs: 429 };
  const start = Date.now(), d = await data("run");
  assert.ok(Date.now() - start < 2800, `tardó ${Date.now() - start} ms`);
  assert.deepEqual(d.translations, ["correr"]);
  assert.equal(d.audio[0].accent, "us");
  assert.equal(d.partial, true);
});
test("una fuente que contesta otra cosa cuenta como caída", async () => {
  const wrong = { message: "limit" }, original = globalThis.fetch;
  for (const host of ["datamuse", "kaikki", "freedictionaryapi", "tatoeba"]) {
    net = { free: { run: RUN }, es: { run: RUN_ES } };
    globalThis.fetch = (async (u: string, o: RequestInit) => (String(u).includes(host) ? Response.json(wrong) : original(u, o))) as typeof fetch;
    tatoeba.quiet = 0;
    assert.equal((await data("run")).partial, true, host);
    await phrases("run");
    assert.equal((await suggestGet(new Request("http://x/api/suggest?s=ru"))).status, 200);
  }
});
test("Tatoeba caída: solo la primera palabra espera", async () => {
  net = { free: { run: RUN }, es: { run: RUN_ES }, pairs: 429 };
  await data("run");
  let asked = 0;
  const original = globalThis.fetch;
  globalThis.fetch = (async (u: string, o: RequestInit) => { if (String(u).includes("tatoeba")) asked++; return original(u, o); }) as typeof fetch;
  assert.equal((await data("run")).partial, true);
  assert.equal(asked, 0);
});
test("expresiones con su significado", async () => {
  net = {
    free: { run: RUN }, es: { run: RUN_ES, "run out": [row("Locución verbal", ["Agotarse."])] }, en: { "run off": [{ pos: "verb", senses: [], translations: [{ code: "es", word: "salir", sense: "to flee" }, { code: "es", word: "enseñorearse", sense: "to own" }] }] },
    muse: { "words?sp=run *&md=fp&max=100": [{ word: "run out", score: 9032, tags: ["f:4"] }, { word: "run off", score: 9026, tags: ["f:2"] }, { word: "run up", score: 9020, tags: ["f:2"] }] },
  };
  assert.deepEqual((await phrases("run")).list, [{ en: "run out", es: "agotarse" }, { en: "run off", es: "salir" }]);
  const r = await phrasesGet(new Request("http://x/api/phrases?w=run"));
  assert.match(r.headers.get("cache-control")!, /604800/);
  assert.equal(((await r.json()) as unknown[]).length, 2);
  net.es!["run up"] = 429; net.en!["run up"] = 429;
  const again = await phrasesGet(new Request("http://x/api/phrases?w=run"));
  assert.equal(again.headers.get("cache-control"), "public, s-maxage=60");
  assert.equal(((await again.json()) as unknown[]).length, 2);
});
test("sugerencias: con la mayúscula que toca, y vacías si la fuente falla", async () => {
  net = { muse: { "sug?s=engl&max=7": [{ word: "english", score: 1 }], "sug?s=x&max=7": 500 } };
  const get = async (s: string) => (await suggestGet(new Request(`http://x/api/suggest?s=${s}`))).json();
  assert.deepEqual(await get("engl"), ["English"]);
  assert.deepEqual(await get("x"), []);
  assert.deepEqual(await get(""), []);
});

test("frases guardadas: las de una palabra común, sin salir a la red", async () => {
  bank.dir = SHELVES;
  const though = await savedSentences("though");
  assert.ok(though.length >= 8 && though.every((p) => /\bthough\b/i.test(p.en) && p.es.length > 1));
  assert.deepEqual([await savedSentences("xzqq"), await savedSentences("../../package"), await savedSentences("constructor")].map((l) => l.length), [0, 0, 0]);
});
