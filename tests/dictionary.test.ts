import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { bank, savedSentences } from "../lib/sentence-bank.ts";

// Las rutas usan «@/…» y `after`, que solo entiende Next. Ninguna prueba sale a la red: `fetch` es siempre de mentira.
registerHooks({
  resolve: (s, c, next) => (s === "next/server" ? { url: "data:text/javascript,export const after = (f) => void f()", shortCircuit: true } : next(s.startsWith("@/") ? new URL(`../${s.slice(2)}.ts`, import.meta.url).href : s, c)),
});
const { accentOf, audioUrl, cleanGloss, cleanPhrase, cleanTranslation, equivalents, lemmaOf, FAR, heardHere, lookup, phrases, pickAudio, pickExamples, pluralize, rankExpressions, rankTranslations, readSpanish, RUDE_ES, search, seenAs, SourceDown, tatoeba } = await import("../lib/dictionary.ts");
const { asGloss, isSaying } = await import("../lib/labels.ts");
const { asSought } = await import("../lib/language.ts");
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
    return new Response(url.includes("/en/") ? "run 200000\nrunning 60000\nthought 300000\nout 900000\nhouse 90000\ncorner 9000\ndo 3000000\ndoe 400\nenglish 30000\nbreak 90000\nleg 30000\nso 5000000\nfar 200000\ni 20000000\nam 700000\nsorry 800000\nsick 90000" : "correr 9000\nniño 90000\ncabrito 200\nlograr 9000\nsalir 90000\ngrande 105000");
  }) as typeof fetch;
});

/** El mismo código recién arrancado, con las listas de frecuencia sin cargar. */
const cold = async () => (await import(`../lib/dictionary.ts?${Math.random()}`)) as typeof import("../lib/dictionary.ts");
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
  // «Artículo» lleva dentro otra palabra, y con la tilde un «\\b» la veía suelta
  for (const w of ["artículo", "ridículo", "vehículo", "espectáculo"]) assert.ok(!RUDE_ES.test(w), w);
  for (const w of ["culo", "puta", "¡Mierda!", "sexo oral"]) assert.ok(RUDE_ES.test(w), w);
  // Ni entre los significados ni en los ejemplos de una palabra inocente
  net = { free: { head: free("head", { partOfSpeech: "noun", senses: [{ definition: "A part of the body.", examples: ["Use your head.", "What a shit head."] }] }) }, es: { head: [row("Sustantivo", ["Cabeza.", "Sexo oral."])] } };
  const d = await data("head");
  assert.deepEqual([d.spanish[0].senses.map((s) => s.text), d.entries[0].senses[0].examples], [["cabeza"], ["Use your head."]]);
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
  // La española dice que «sat» es de «sit» y que «woken», de «woke»; «sank» no es participio y «hurdle» no es «hurtle» mal escrito
  const heard = (w: string) => ({ sit: 90, wake: 100, woke: 20, drink: 90, hurdle: 2, learn: 90 })[w] ?? 0, us = (def: string, ...labels: string[]) => { const [e] = entries(def); e.senses[0].labels = labels as never[]; return e; };
  assert.deepEqual(lemmaOf("sat", [], [{ word: "sit", relation: "pasado simple" }, { word: "sit", relation: "participio" }], entries("Abbreviation of satellite.", "simple past and past participle of sit"), heard), { word: "sit", relation: "pasado y participio" });
  assert.equal(lemmaOf("woken", [], [{ word: "woke", relation: "participio" }], entries("past participle of wake"), heard)?.word, "wake");
  assert.equal(lemmaOf("sank", [], [{ word: "sink", relation: "pasado simple" }, { word: "sink", relation: "participio" }], entries("simple past of sink"))?.relation, "pasado simple");
  const own = [{ pos: "adjetivo", senses: [{ text: "borracho", labels: [] }], sounds: [] }];
  assert.equal(lemmaOf("drunk", own, [{ word: "drink", relation: "participio" }], [us("past participle of drink"), us("simple past of drink", "Southern US")], heard)?.relation, "participio");
  assert.equal(lemmaOf("learned", own, [{ word: "learn", relation: "pasado simple" }], [us("simple past and past participle of learn", "Canada", "US", "New Zealand and dialectal English")], heard)?.relation, "pasado y participio");
  assert.equal(lemmaOf("hurdle", [], [], entries("A barrier.", "To jump.", "Misspelling of hurtle."), heard), undefined);
  assert.equal(lemmaOf("throw up", [], [], entries("To vomit.", "Misspelling of throwup.")), undefined);
  assert.deepEqual([lemmaOf("lay off", [], [], entries("simple past of lie off")), lemmaOf("there is", [], [], entries("third-person singular simple present indicative of there be"))], [undefined, undefined]);
  assert.deepEqual(lemmaOf("runs", [], [{ word: "run", relation: "plural" }, { word: "run", relation: "tercera persona del singular" }], []), { word: "run", relation: "plural y tercera persona" });
});
test("nadie aprende «I have saw»: un participio que la fuente da por mal dicho no cuenta", async () => {
  const past = (word: string, base: string, label: string, ...more: object[]) => free(word, ...more, { partOfSpeech: "verb", senses: [{ definition: `simple past of ${base}` }, { definition: `(${label}) past participle of ${base}` }] });
  net = {
    free: { saw: past("saw", "see", "colloquial, nonstandard"), ate: past("ate", "eat", "colloquial, nonstandard"), drank: past("drank", "drink", "obsolete or informal", { partOfSpeech: "noun", senses: [{ definition: "Cough syrup." }] }), froze: past("froze", "freeze", "now colloquial"), stuck: free("stuck", { partOfSpeech: "verb", senses: [{ definition: "simple past and past participle of stick (archaic sticked)" }] }) },
    es: { saw: [row("Forma verbal", ["Pasado simple del verbo (to) see.", "Participio pasado del verbo (to) see."])], see: [row("Verbo", ["Ver."])], ate: [row("Forma verbal", ["Pasado simple del verbo (to) eat."])], eat: [row("Verbo", ["Comer."])] },
  };
  for (const [w, base] of [["saw", "see"], ["ate", "eat"], ["froze", "freeze"]]) assert.deepEqual((await data(w)).lemma, { word: base, relation: "pasado simple" }, w);
  assert.equal((await data("stuck")).lemma?.relation, "pasado y participio");
  assert.deepEqual((await data("ate")).translations, ["comer"]);
  // El pasado de un verbo corriente, antes que un sustantivo de jerga
  const entries = ["Cough syrup.", "simple past of run"].map((def, i) => ({ pos: i ? "verb" : "noun", forms: [], senses: [{ def, labels: [], old: false, examples: [], es: [], children: [], formOf: undefined }, ...(i ? [] : [{ def: "A drink.", labels: [], old: false, examples: [], es: [], children: [], formOf: undefined }])], synonyms: [], antonyms: [] }));
  assert.deepEqual([lemmaOf("rank", [], [], entries, (w) => (w === "run" ? 200 : 0))?.word, lemmaOf("rank", [], [], entries)], ["run", undefined]);
});
test("«arms» son brazos y «works», trabaja: lo deciden las frases", async () => {
  const both = (w: string) => [row("Sustantivo", ["Otra cosa."]), row("Forma sustantiva", [`Forma del plural de ${w}.`]), row("Forma verbal", [`Tercera persona del singular (he, she, it) del presente simple del verbo (to) ${w}.`])];
  net = {
    es: { arms: both("arm"), arm: [row("Sustantivo", ["Brazo."]), row("Verbo", ["Armar."])], works: both("work"), work: [row("Sustantivo", ["Trabajo."]), row("Verbo", ["Trabajar."])], kidded: [row("Forma verbal", ["Pasado simple del verbo (to) kid."])], kid: [row("Verbo", ["Bromear."]), row("Sustantivo", ["Niño."])] },
    pairs: ["Abre los brazos.", "Cruzó los brazos.", "Tiene los brazos largos.", "Me duelen los brazos.", "Sus brazos son fuertes."].map((es) => ["Her arms are long.", es]),
  };
  assert.deepEqual([(await data("arms")).lemma?.relation, (await data("arms")).translations[0]], ["plural", "brazos"]);
  // «Trabaja» no prueba «trabajo»
  net.pairs = ["Él trabaja mucho.", "Ella trabaja aquí.", "Mi papá trabaja lejos.", "Trabaja de noche.", "No trabaja hoy."].map((es) => ["He works a lot.", es]);
  assert.deepEqual([(await data("works")).lemma?.relation, (await data("works")).translations[0]], ["tercera persona del singular", "trabajar"]);
  net.pairs = [];
  assert.equal((await data("kidded")).translations[0], "bromear"); // y no «niño», que es lo puesto a mano de «kid»
});
test("un nombre es un nombre", async () => {
  const john = (word: string, pos: string, def: string) => free(word, { partOfSpeech: pos, senses: [{ definition: def }] });
  net = { free: { john: john("john", "noun", "A toilet."), John: john("John", "proper noun", "A male given name."), Ken: john("Ken", "proper noun", "A male given name.") }, es: { john: [row("Sustantivo", ["Lavabo, cuarto de baño."])], John: [row("Sustantivo propio", ["Nombre de pila de varón, equivalente del español Juan."])] }, muse: { "words?sp=john&md=fp&max=1": [{ word: "john", score: 1, tags: ["n", "prop", "f:174"] }] } };
  assert.deepEqual([(await data("John")).word, (await data("John")).translations, (await data("john")).translations[0]], ["John", ["nombre propio"], "baño"]);
  assert.deepEqual((await data("Ken")).translations, ["nombre propio"]);
  // En minúscula, si es más nombre que otra cosa y nadie la traduce; «french» no es un verbo, y «Frank» es un nombre aunque también sea un pueblo
  net = {
    free: { joe: john("joe", "noun", "Coffee."), Joe: john("Joe", "proper noun", "A male given name."), french: john("french", "verb", "To trim meat."), French: john("French", "adjective", "Of France."), Frank: john("Frank", "noun", "One of a people.") },
    es: { Joe: [row("Sustantivo propio", ["Nombre de pila de varón."])], French: [row("Adjetivo", ["Francés."]), row("Sustantivo propio", ["Apellido."])], Frank: [row("Sustantivo", ["Franco, es decir, de los francos."]), row("Sustantivo propio", ["Nombre de pila de varón."])] },
    muse: { "words?sp=joe&md=fp&max=1": [{ word: "joe", score: 1, tags: ["n", "prop"] }] },
  };
  for (const [w, to, es] of [["joe", "Joe", "nombre propio"], ["french", "French", "francés"], ["Frank", "Frank", "nombre propio"]]) assert.deepEqual([(await data(w)).word, (await data(w)).translations], [to, [es]], w);
  // Dentro de una frase: la mayúscula dice que es un nombre, salvo en la que la abre
  assert.deepEqual([["May", false], ["May", true], ["Tom", true], ["I'm", true], ["Come", true]].map(([w, opens]) => asSought(w as string, opens as boolean)), ["May", "may", "Tom", "I'm", "come"]);
  assert.deepEqual([asGloss("Peter ama a Jane.", "Peter loves Jane."), asGloss("No hay problema.", "No problem."), asGloss("¡Dios mío!", "Oh my God!"), asGloss("¿Cómo te va?", "How are you?"), asGloss("OK, vale.", "All right, then."), asGloss("EE. UU.", "The States")], ["Peter ama a Jane", "no hay problema", "¡Dios mío!", "¿cómo te va?", "OK, vale", "EE. UU."]);
});
test("cómo suena una expresión: la preposición del final no lleva la fuerza, y «my» no es «mi»", async () => {
  const says = (w: string, ...s: [string, string?][]) => ({ [w]: [row("X", ["Algo."], { sounds: s.map(([ipa, tag]) => ({ ipa, ...(tag && { raw_tags: [tag] }) })) })] });
  net = { es: { ...says("come", ["/kʌm/"]), ...says("up", ["/ʌp/"]), ...says("with", ["/wɪð/"]), ...says("my", ["/maɪ/", "tónica"], ["/mɪ/", "átona, Reino Unido"]), ...says("bad", ["/bæd/"]), ...says("minute", ["/maɪˈnjuːt/", "Reino Unido"]), ...says("where", ["/wɛə/", "Reino Unido"], ["/wɛ˞˞/", "EE. UU."]), ...says("you", ["/juː/"]), ...says("from", ["/fɹɒm/", "Reino Unido"], ["/fɹʌm/", "EE. UU."]), ...says("get", ["/ɡɛt/"]), ...says("rid", ["/ɹɪd/"]), ...says("it", ["/ɪt/"]), ...says("job", ["/dʒɒb/", "Reino Unido"]), "get rid of": [row("Locución", ["Deshacerse de."])], "get it": [row("Locución", ["Entender."])], "bad job": [row("Locución", ["Chapuza."])], "come up with": [row("Locución", ["Idear."])], "my bad": [row("Locución", ["Culpa mía."])], "bad minute": [row("Locución", ["Mal rato."])], "where you from": [row("Locución", ["De dónde."])] } };
  assert.deepEqual([(await data("come up with")).uk, (await data("my bad")).uk, (await data("bad minute")).uk, (await data("where you from")).uk], ["/kʌm ˈʌp wɪð/", "/maɪ ˈbæd/", "/bæd ˈmɪn.ɪt/", "/wɛə juː ˈfɹɒm/"]);
  assert.deepEqual([(await data("where you from")).us, (await data("get rid of")).us, (await data("get it")).us], ["/wɛɹ juː ˈfɹʌm/", "/ɡɛt ˈɹɪd əv/", "/ˈɡɛt ɪt/"]);
  // Solo la británica: ninguna, y la página calcula la que toca
  assert.deepEqual([(await data("bad job")).us, (await data("bad job")).uk], [undefined, undefined]);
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
  for (const w of ["casa", "grande", "quiero", "cancion"]) assert.deepEqual({ ...(await lookup(w)), partial: undefined }, { found: false, spanish: true, suggestions: [], partial: undefined }, w);
  // Si se pide la inglesa, se respeta
  assert.equal((await lookup("grande", true)).found, true);
});
test("una frase que no está en el diccionario tiene ficha, y al instante", async () => {
  bank.dir = SHELVES;
  let asked = "";
  const before = globalThis.fetch;
  globalThis.fetch = ((u: string) => { if (/love|going|ticket|ganas/i.test(u)) asked = u; return before(u); }) as typeof fetch;
  const get = async (w: string) => (await wordGet(new Request(`http://x/api/word?w=${encodeURIComponent(w)}`))).json();
  const love = await get("i love it.");
  assert.deepEqual([love.found, love.data.phrase, love.data.word, love.data.us, love.data.translations[0]], [true, true, "I love it", undefined, "me encanta"]);
  assert.equal((await get("What's going on here?")).data.word, "What's going on here?");
  assert.deepEqual((await get("I need 2 tickets, please")).data.translations, []);
  assert.deepEqual(await get("tengo ganas de salir"), { found: false, spanish: true, suggestions: [] });
  assert.equal(asked, "", "sin salir a la red");
  // Una expresión del diccionario, como siempre; una palabra mal escrita, sugerencias
  net = { es: { "break a leg": [row("Locución", ["¡Mucha suerte!"])] }, muse: { "sug?max=10&s=runing": [{ word: "running", score: 1 }] } };
  assert.equal((await get("break a leg")).data.phrase, undefined);
  assert.deepEqual(await get("runing"), { found: false, suggestions: ["running"] });
});
test("como se escribe de prisa: sin apóstrofo, con puntos suspensivos o con números", async () => {
  const word = async (w: string) => { const r = await search(w, true); return r?.found ? r.data.word : r && "sin ficha"; };
  net = { free: Object.fromEntries(["can't", "won't", "he's", "what's", "I'm", "its", "were", "wait", "you'd"].map((w) => [w, free(w, { partOfSpeech: "verb", senses: [{ definition: "Something." }] })])) };
  for (const [from, to] of [["cant", "can't"], ["wont", "won't"], ["hes", "he's"], ["whats", "what's"], ["im", "I'm"], ["its", "its"], ["were", "were"], ["wait...", "wait"], ["im down", "I'm down"], ["lets do it", "let's do it"], ["youd", "you'd"], ["its ok", "it's ok"], ["its color", "its color"], ["...and then", "and then"], ["…wait", "wait"], ["24/7", "24/7"], ["100%", "100%"], ["1st", "1st"], ["123", undefined]]) assert.equal(await word(from!), to, from);
});
test("una expresión puesta a mano la enseña, aunque no tenga página", async () => {
  net = { free: { "run out": free("run out", { partOfSpeech: "verb", pronunciations: [ipa("/ɹʌn ˈaʊt/")], senses: [{ definition: "To use up." }] }) }, es: { "run out": [row("Locución verbal", ["Agotarse."])] } };
  const of = async (w: string) => { const r = await search(w); assert.ok(r?.found, w); return r.data; };
  assert.deepEqual([(await of("a lot of")).translations, (await of("supposed to")).translations], [["mucho", "muchos"], ["se supone que"]]);
  // Las que empiezan como una frase cualquiera, también
  assert.deepEqual([(await of("what if")).translations, (await of("there is")).translations], [["¿y si…?"], ["hay"]]);
  const d = await of("run out of");
  assert.deepEqual([d.word, d.translations, d.us, d.entries.length], ["run out of", ["quedarse sin"], undefined, 1]); // no la de «run out», que suena distinto
});
test("primero lo que se dice aquí y de verdad", async () => {
  bank.dir = SHELVES;
  const of = async (w: string) => { const r = await search(w); assert.ok(r?.found, w); return r.data.translations; };
  net = { es: { "so far": [row("Locución adverbial", ["Hasta ahora."])], "hurry up": [row("Locución verbal", ["Apurarse."])] } };
  assert.equal((await of("so far"))[0], "hasta ahora"); // «¡Qué lejos!» también es «so far», pero casi nunca
  for (const w of ["hurry up", "come here", "help me", "tell me", "wait for me"]) assert.ok((await of(w)).length && !(await of(w)).some((t) => FAR.test(t)), `${w}: ${await of(w)}`);
  for (const t of ["daos prisa", "cuidaos", "ayudadme", "venid aquí", "sentate", "decime", "seguime", "volvé", "metete", "ponéoslo"]) assert.ok(FAR.test(t), t);
  for (const t of ["ciudad", "date prisa", "ayúdame", "siéntate", "caos", "chocolate", "la pared", "verdad", "cansados", "dime", "papás", "comete un error"]) assert.ok(!FAR.test(t), t);
});
test("qué se explica como una frase entera", () => {
  const d = (word: string, ...pos: string[]) => ({ word, entries: pos.map((p) => ({ pos: p })) }) as Parameters<typeof isSaying>[0];
  for (const x of [d("I love you", "phrase"), d("no problem", "noun", "interjection"), { ...d("I love it"), phrase: true as const }]) assert.ok(isSaying(x), x.word);
  for (const x of [d("give up", "verb"), d("shut up", "verb", "interjection"), d("piece of cake", "noun"), d("hello", "interjection")]) assert.ok(!isSaying(x), x.word);
});
test("si las listas de frecuencia llegan tarde no se supo el idioma: esa respuesta se guarda poco", async () => {
  net = { free: { run: RUN }, es: { run: RUN_ES } };
  const fast = globalThis.fetch;
  globalThis.fetch = (async (u: string, o: RequestInit) => { if (String(u).includes("FrequencyWords")) await new Promise((done) => setTimeout(done, 1700)); return fast(u, o); }) as typeof fetch;
  const fresh = await cold();
  assert.equal((await fresh.search("run"))?.partial, true);
  assert.equal((await fresh.search("run"))?.partial, false); // ya cargadas
});
test("limpieza de una frase corta", () => {
  for (const [from, to] of [["  «I'm  20, ok?» ", "I'm 20, ok?"], ["¿qué más?", "¿qué más?"], ["123", undefined], ["<b>hola</b>", undefined], ["a b c d e f g h i j", undefined], ["a".repeat(81), undefined]]) assert.equal(cleanPhrase(from), to, from);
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
  // Ni lo que solo se dice en otro país, ni lo que no viene a cuento
  net = { free: { runny: free("runny", { partOfSpeech: "adjective", senses: [{ definition: "Liquid." }] }) }, spanish: { runny: [{ pos: "intj", senses: [{ glosses: ["ok"], tags: ["Mexico"] }] }, { pos: "noun", senses: [{ glosses: ["a male stripper"] }] }] } };
  assert.equal((await data("runny")).spanishToo, undefined);
});
test("sin frases, va delante la traducción que más se oye", () => {
  const goat = [{ pos: "sustantivo", senses: [{ text: "cabrito, chivo", labels: [] }, { text: "niño, chico", labels: [] }] }];
  assert.equal(rankTranslations([], goat, [], ["n"], [], new Map([["niño", 200], ["cabrito", 0.5], ["chivo", 1], ["chico", 150]]))[0], "niño");
});
test("lo que en Colombia se dice de otro modo va detrás, y un falso amigo no vuelve con una de sus formas", async () => {
  net = {
    es: { plum: [row("Sustantivo", ["Melocotón.", "Durazno."])], attended: [row("Forma verbal", ["Pasado simple del verbo (to) attend."])], attend: [row("Verbo", ["Atender.", "Asistir."])] },
    free: { swam: free("swam", { partOfSpeech: "verb", senses: [{ definition: "simple past of swim" }] }), yikes: free("yikes", { partOfSpeech: "interjection", senses: [{ definition: "Expression of shock." }] }), wyx: free("wyx", { partOfSpeech: "phrase", senses: [{ definition: "Initialism of what (are) you xeroxing." }] }) },
    en: { swim: [{ pos: "noun", senses: [], translations: [{ code: "es", word: "baño", sense: "act" }] }, { pos: "verb", senses: [], translations: [{ code: "es", word: "nadar", sense: "move" }] }], yikes: [{ pos: "noun", senses: [], translations: [{ code: "es", word: "susto", sense: "x" }] }, { pos: "intj", senses: [], translations: [{ code: "es", word: "caray", sense: "shock" }] }] },
    muse: { "words?sp=yikes&md=fp&max=1": [{ word: "yikes", score: 1, tags: ["n"] }] },
  };
  assert.deepEqual((await data("plum")).translations, ["durazno", "melocotón"]);
  assert.deepEqual((await data("attended")).translations, ["asistir"]);
  // «Swim» no está en la española: lo que significa sale de la inglesa, y solo lo del verbo
  assert.deepEqual([(await data("swam")).lemma?.word, (await data("swam")).translations], ["swim", ["nadar"]]);
  assert.ok((await data("yikes")).translations.includes("caray")); // la inglesa las llama «intj»
  assert.equal((await data("wyx")).lemma, undefined); // no es la sigla de «what»
});
test("de cada acepción, lo que se oye aquí: «good» no es «fetén» ni «nice», «paja»", () => {
  const sense = (...es: string[]) => ({ def: "x", labels: [], old: false, examples: [], es, children: [] }), senses = [sense("fetén"), sense("paja", "nais", "genial", "piola"), sense("agradable", "lindo"), sense("jugo", "zumo")];
  const entries = [{ pos: "adjective", forms: [], synonyms: [], antonyms: [], senses: [senses[0], { ...senses[1], children: senses.slice(2) }] }], rows = [{ pos: "adj", senses: [], translations: [{ code: "es", word: "paja", tags: ["Peru"] }] }];
  heardHere(entries, rows, ["lindo", "amable"], new Map([["genial", 350], ["paja", 70], ["agradable", 60], ["lindo", 90], ["jugo", 40], ["zumo", 20]]), new Map([["nice", 900]]));
  assert.deepEqual([entries[0].senses[0].es, entries[0].senses[1].es, ...entries[0].senses[1].children.map((c) => c.es)], [[], ["genial"], ["lindo", "agradable"], ["jugo"]]);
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
  assert.deepEqual(await got("huose"), ["house"]); // a una tecla de una muy oída, aunque Datamuse no la adivine
});
test("mal escrita, pero conocida: trae lo mismo que la correcta", async () => {
  net = {
    free: { comming: free("comming", { partOfSpeech: "verb", senses: [{ definition: "Misspelling of coming." }] }), coming: free("coming", { partOfSpeech: "verb", senses: [{ definition: "present participle of come" }] }) },
    es: { coming: [row("Sustantivo", ["Llegada."]), row("Forma verbal", ["Participio presente del verbo (to) come."])], come: [row("Verbo", ["Venir."])] },
  };
  assert.deepEqual([(await data("comming")).lemma, (await data("comming")).translations], [{ word: "coming", relation: "escritura incorrecta" }, ["venir", "llegada"]]);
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
    free: { run: RUN }, es: { run: RUN_ES, "run dry": [row("Locución verbal", ["Agotarse."])] }, en: { "run off": [{ pos: "verb", senses: [], translations: [{ code: "es", word: "salir", sense: "to flee" }, { code: "es", word: "enseñorearse", sense: "to own" }] }] },
    muse: { "words?sp=run *&md=fp&max=100": [{ word: "run dry", score: 9032, tags: ["f:4"] }, { word: "run out", score: 9030, tags: ["f:4"] }, { word: "run off", score: 9026, tags: ["f:2"] }, { word: "run up", score: 9020, tags: ["f:2"] }] },
  };
  assert.deepEqual((await phrases("run")).list, [{ en: "run dry", es: "agotarse" }, { en: "run out", es: "acabarse, quedarse sin" }, { en: "run off", es: "salir" }]); // la segunda, a mano
  const r = await phrasesGet(new Request("http://x/api/phrases?w=run"));
  assert.match(r.headers.get("cache-control")!, /604800/);
  assert.equal(((await r.json()) as unknown[]).length, 3);
  net.es!["run up"] = 429; net.en!["run up"] = 429;
  const again = await phrasesGet(new Request("http://x/api/phrases?w=run"));
  assert.equal(again.headers.get("cache-control"), "public, s-maxage=60");
  assert.equal(((await again.json()) as unknown[]).length, 3);
});
test("sugerencias: con la mayúscula que toca, y vacías si la fuente falla", async () => {
  net = { muse: { "sug?s=engl&max=7": [{ word: "english", score: 1 }], "sug?s=x&max=7": 500 } };
  const get = async (s: string) => (await suggestGet(new Request(`http://x/api/suggest?s=${s}`))).json();
  assert.deepEqual(await get("engl"), [{ w: "English" }]);
  // Las españolas salen marcadas, también sin tilde
  assert.deepEqual(await get("grand"), [{ w: "grande", es: true }]);
  assert.deepEqual(await get("x"), []);
  assert.deepEqual(await get(""), []);
  // Lo grosero, solo si ya se escribió; las frases y lo de aquí, desde el comienzo
  net = { muse: { "words?sp=ho*&md=f&max=60": [{ word: "whore", score: 1, tags: ["f:9"] }, { word: "house", score: 1, tags: ["f:9"] }] } };
  assert.deepEqual(await get("ho"), [{ w: "house" }]);
  bank.dir = SHELVES;
  assert.ok((await get("can%20i")).every((x: { w: string }) => /^can i /i.test(x.w)) && (await get("can%20i")).length > 3);
  // Datamuse no trae «what» para «wh»; de las frases, primero las de siempre, y nada parecido a lo que ya está bien escrito
  assert.equal((await get("tho"))[0].w, "thought");
  assert.deepEqual((await get("what's%20u")).map((x: { w: string }) => x.w), ["what's up"]);
  assert.equal((await get("i'm%20s"))[0].w, "I'm sorry");
  assert.deepEqual(await get("corner"), [{ w: "corner" }]);
  assert.deepEqual((await get("me%20da%20pe")).slice(0, 2), [{ w: "me da pena", es: true }, { w: "me da pereza", es: true }]);
});

test("frases guardadas: las de una palabra común, sin salir a la red", async () => {
  bank.dir = SHELVES;
  const though = await savedSentences("though");
  assert.ok(though.length >= 8 && though.every((p) => /\bthough\b/i.test(p.en) && p.es.length > 1));
  assert.deepEqual([await savedSentences("xzqq"), await savedSentences("../../package"), await savedSentences("constructor")].map((l) => l.length), [0, 0, 0]);
});
