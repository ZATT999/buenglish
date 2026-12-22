import test from "node:test";
import assert from "node:assert/strict";
import { pickIpa, respell, soundsOf, tidyIpa } from "../lib/pronunciation.ts";
import { cleanWord, mapSense, mapEntry } from "../lib/dictionary.ts";
import { formOf, frequencyBand, labelEs, regularPast, splitLabels } from "../lib/labels.ts";
import { buildTips } from "../lib/tips.ts";
import type { Entry, WordData } from "../lib/types.ts";

test("respell", () => {
  const cases: [string, string][] = [
    ["/ɹʌn/", "ran"], ["/θɔt/", "thot"], ["/θɔːt/", "thoot"], ["/ˈstɔːɹi/", "STO-ri"], ["/ˈpɑɹɾi/", "PAAR-di"], ["/ˈbɛɾɚ/", "BE-rer"], ["/ˈkʌm.fɚ.tə.bəl/", "KAM-fer-ta-bal"], ["/əˈbaʊt/", "a-BAUT"], ["/dʒʌmp/", "dyamp"],
    ["/ɡɪv/", "guiv"], ["/ˈwɔtɚ/", "WO-ter"], ["/ɪkˈspɛnsɪv/", "ik-SPEN-siv"], ["/bɜːɹd/", "berd"], ["/ˈsɪŋɚ/", "SING-er"], ["/t͡ʃaɪld/", "chaild"], ["/ˈhɛloʊ/", "JE-lou"],
    ["/dʒʌdʒ/", "dyadch"], ["/θɪŋk/", "think"], ["/ˈhæpi/", "JAE-pi"], ["/ʃiː/", "shii"], ["/lʊk ˈfɔɹwɚd tuː/", "luk FOR-werd tuu"], ["/ˈɡɛtɪŋ/", "GUE-ting"], ["/ðə/", "dha"],
  ];
  for (const [ipa, want] of cases) assert.equal(respell(ipa), want, ipa);
});
test("sonidos con pista", () => {
  assert.deepEqual(soundsOf("/ðɪs/").map((s) => s.ipa), ["ð", "ɪ", "s"]);
  assert.ok(soundsOf("/ðɪs/").every((s) => s.hint));
  // Juntos dan exactamente la escritura aproximada
  for (const ipa of ["/ˈkʌmftəbəl/", "/ɡɪv ˈʌp/", "/ˌɪnfɚˈmeɪʃən/", "/ˈsɪŋɚ/"]) assert.equal(soundsOf(ipa).map((s) => s.es).join(""), respell(ipa).toLowerCase().replace(/[- ]/g, ""), ipa);
});
test("AFI: una transcripción limpia por acento", () => {
  assert.equal(tidyIpa("/ˈbɛt.ə(ɹ)/", "us"), "/ˈbɛt.ɚ/");
  assert.equal(tidyIpa("/ˈbɛt.ə(ɹ)/", "uk"), "/ˈbɛt.ə/");
  assert.equal(tidyIpa("/ˈɹʌn/", "us"), "/ɹʌn/"); // una sílaba no necesita acento
  assert.equal(tidyIpa("/än/", "us"), "/ɑn/");
  assert.equal(tidyIpa("wē-klē", "us"), undefined);
  // La misma vocal con otra notación: «sale» no es «seal», ni «mole», «mol»; «weird» es una sola sílaba y «skier», dos
  for (const [from, to] of [["/seːl/", "/seɪl/"], ["/mol/", "/moʊl/"], ["/foɹ/", "/foɹ/"], ["/ˈwiɚd/", "/wɪɹd/"], ["/ˈskiːɚ/", "/ˈskiːɚ/"], ["/ˈkæɹiɚz/", "/ˈkæɹiɚz/"], ["/kɔːt/", "/kɔt/"]]) assert.equal(tidyIpa(from, "us"), to, from);
  assert.equal(pickIpa([{ text: "/seːl/" }, { text: "/seɪl/" }], "uk"), "/seɪl/");
  // En el Reino Unido «port» y «pot» solo se distinguen por el largo
  assert.notEqual(respell(tidyIpa("/pɔːt/", "uk")!), respell(tidyIpa("/pɒt/", "uk")!));
  for (const [raw, want] of [["/ˈjɛstɹdeɪ/", "YES-ter-dei"], ["/ˈt͡ʃɹʌbəl/", "TRA-bal"], ["/ɹəɪt/", "rait"], ["/jɛ(ə)/", "ye"], ["/ˈsɪə.ɹi.əs/", "SI-ri-as"]]) assert.equal(respell(tidyIpa(raw, "us")!), want, raw);
  assert.equal(pickIpa([{ text: "/fʊːɹs/" }, { text: "/fɚst/", tags: ["General American"] }], "us"), "/fɚst/"); // «ɚ» con acento no es una forma débil
  assert.equal(pickIpa([{ text: "/ˈkeə̯mp/", tags: ["US"] }, { text: "/ˈkæmp/" }], "us"), "/kæmp/");
  const list = [{ text: "/kɑːnt/", tags: ["Received Pronunciation"] }, { text: "/kaːnt/" }, { text: "/kænt/" }];
  assert.equal(pickIpa(list, "us"), "/kænt/");
  assert.equal(pickIpa(list, "uk"), "/kɑːnt/");
  assert.equal(pickIpa([{ text: "/ˈθʌɹə/", tags: ["Scotland"] }], "uk"), undefined);
  assert.equal(pickIpa([{ text: "/ðiː/" }, { text: "/ðə/" }], "us", true), "/ðiː/");
  // «Once» no es «wants», ni «its», «is», ni «Frank», «freink»; «where» lleva una sola erre
  for (const [raw, want] of [["/wʌn(t)s/", "wans"], ["/ˈfɹeɪ̯ŋk/", "fraenk"], ["/wɛ˞˞/", "wer"], ["/ˈɛv.(ə.)ɹi/", "EV-ri"], ["/ˈkʌl.t͡ʃ(ə.)ɹəl/", "KAL-cha-ral"], ["/ˈstjuː.dənt/", "STUU-dant"], ["/ˌsɪt.juːˈeɪ.ʃən/", "si-chu-EI-shan"], ["/ˈvæl.juː/", "VAEL-yu"]]) assert.equal(respell(tidyIpa(raw, "us")!), want, raw);
  assert.equal(respell(tidyIpa("/ˈstjuː.dənt/", "uk")!), "STYUU-dant");
  const us = (...texts: string[]) => pickIpa(texts.map((text) => ({ text, tags: ["US"] })), "us");
  assert.deepEqual([us("/ɪʔ.s/", "/ɪts/"), us("/bɪkəz/", "/bɪˈkɔz/"), pickIpa([{ text: "/ˈɛɹi.ə/" }, { text: "/ˈɜːɹɪ.ə/" }], "us"), us("/ˈwʌɹid/", "/ˈwɝ.id/")], ["/ɪts/", "/bɪˈkɔz/", "/ˈɛɹi.ə/", "/ˈwɝ.id/"]);
});
test("etiquetas de la definición", () => {
  assert.deepEqual(splitLabels("(transitive or intransitive, slang) To go."), { labels: ["transitive", "intransitive", "slang"], text: "To go." });
  assert.deepEqual(splitLabels("To go (fast)."), { labels: [], text: "To go (fast)." });
  for (const [en, es] of [["transitive", "con objeto directo"], ["chiefly UK", "sobre todo Reino Unido"], ["Australia and New Zealand", "Australia o Nueva Zelanda"], ["UK slang", "jerga del Reino Unido"], ["especially underwater basketry", "especially underwater basketry"]]) assert.equal(labelEs(en), es);
});
test("formas derivadas apuntan a la palabra base", () => {
  assert.equal(mapSense({ definition: "simple past of run" }).formOf, "run");
  assert.equal(mapSense({ definition: "simple past and past participle of think" }).formOf, "think");
  assert.equal(mapSense({ definition: "The form of a building." }).formOf, undefined);
  assert.equal(mapSense({ definition: "To move swiftly." }).formOf, undefined);
  for (const no of ["A form of government.", "The past of a nation.", "form of address", "Plural of a noun."]) assert.equal(formOf(no), undefined, no);
  assert.deepEqual(formOf("Alternative spelling of rock and roll."), { word: "rock and roll", relation: "variante" });
  assert.deepEqual(formOf("Misspelling of receive."), { word: "receive", relation: "escritura incorrecta" });
  assert.deepEqual(formOf("third-person singular simple present indicative of run"), { word: "run", relation: "tercera persona del singular" });
  assert.deepEqual(formOf("plural simple present indicative of be"), { word: "be", relation: "presente" });
});
test("pasado regular", () => {
  for (const [v, p] of [["stop", "stopped"], ["try", "tried"], ["close", "closed"], ["panic", "panicked"], ["want", "wanted"], ["free", "freed"]]) assert.ok(regularPast(v, p), p);
  for (const [v, p] of [["feed", "fed"], ["lead", "led"], ["shed", "shed"], ["get", "got"], ["bleed", "bled"]]) assert.ok(!regularPast(v, p), p);
});
test("formas del verbo sin mezclar arcaicas", () => {
  const e = mapEntry({ partOfSpeech: "verb", forms: [{ word: "runnest", tags: ["archaic", "past"] }, { word: "ran", tags: ["past"] }, { word: "run", tags: ["participle", "past"] }] });
  assert.deepEqual(e.forms, [{ label: "pasado", word: "ran" }, { label: "participio", word: "run" }]);
  assert.deepEqual(mapEntry({ partOfSpeech: "adjective", forms: [{ word: "comfortabler", tags: ["comparative"] }, { word: "more comfortable", tags: ["comparative"] }] }, "comfortable").forms, [{ label: "comparativo", word: "more comfortable" }]);
  assert.deepEqual(mapEntry({ partOfSpeech: "verb", forms: [{ word: "might", tags: ["past"] }] }, "may").forms, []);
});
test("frecuencia", () => {
  assert.equal(frequencyBand(undefined), undefined);
  assert.deepEqual([500, 100, 20, 3, 0.5].map((f) => frequencyBand(f)!.level), [4, 4, 3, 2, 1]);
});
test("cleanWord", () => {
  for (const [from, to] of [["  give   up ", "give up"], ["don’t", "don't"], ["niño", "niño"], ["“run!”", "run"], ["¿casa?", "casa"], ["'cause", "'cause"], ["'run'", "run"], ["well‑being", "well-being"], ["Mr.", "Mr"], ["ru\u00ADn", "run"], ["I'm", "I'm"], ["o'clock", "o'clock"]]) assert.equal(cleanWord(from), to, from);
  for (const bad of ["", "<b>", "123", "a".repeat(41), null, "...", "«»"]) assert.equal(cleanWord(bad), undefined);
});

// ---------------------------------------------------------------------- Tips

const entry = (pos: string, over: Partial<Entry> & { es?: string[]; def?: string } = {}): Entry => {
  const { es = [], def = "x", ...rest } = over;
  return { pos, forms: [], synonyms: [], antonyms: [], senses: [{ def, labels: [], old: false, examples: [], es, children: [], formOf: formOf(def)?.word }], ...rest };
};
const word = (w: string, over: Partial<WordData>): WordData => ({ word: w, audio: [], translations: [], spanish: [], entries: [], expressions: [], companions: [], examples: [], sources: [], ...over });
const tip = (d: WordData, title: string) => buildTips(d).find((t) => t.title === title)?.body;
const past = (p: string, part = p) => [{ label: "pasado", word: p }, { label: "participio", word: part }];

test("tips: la terminación -ed según el sonido anterior", () => {
  for (const [w, p, ipa, want] of [["want", "wanted", "/wɑnt/", /«id», como sílaba aparte/], ["stop", "stopped", "/stɑp/", /«t»/], ["play", "played", "/pleɪ/", /«d»/]] as const) assert.match(tip(word(w, { us: ipa, translations: ["x"], entries: [entry("verb", { us: ipa, forms: past(p) })] }), "El pasado en -ed")!, want);
  // «close» suena con «s» si es «cerca», pero el verbo suena con «z»: closed, con «d»
  const close = word("close", { us: "/kloʊs/", translations: ["cerca", "cerrar"], entries: [entry("adjective", { us: "/kloʊs/", es: ["cerca"] }), entry("verb", { us: "/kloʊz/", es: ["cerrar"], forms: past("closed") })], spanish: [{ pos: "verbo", senses: [{ text: "cerrar", labels: [] }] }] });
  assert.match(tip(close, "El pasado en -ed")!, /«d»/);
  assert.equal(tip(close, "Se escribe igual, suena distinto"), "Como adjetivo («cerca») suena «klous». Como verbo («cerrar»), «klouz».");
  assert.match(tip(word("wanted", { us: "/ˈwɑntɪd/", lemma: { word: "want", relation: "pasado y participio" } }), "El pasado en -ed")!, /«id»/);
});
test("tips: irregulares, solo si de verdad lo son", () => {
  assert.equal(tip(word("feed", { us: "/fiːd/", entries: [entry("verb", { us: "/fiːd/", forms: past("fed") })] }), "Verbo irregular"), "Apréndelo como un trío: feed → fed → fed.");
  assert.equal(tip(word("look for", { entries: [entry("verb", { forms: past("looked for") })] }), "Verbo irregular"), undefined);
  assert.equal(tip(word("gotta", { entries: [entry("verb", { forms: past("had to") })] }), "Verbo irregular"), undefined);
  assert.equal(tip(word("used to", { entries: [entry("verb", { forms: past("used to") })] }), "Verbo irregular"), undefined);
  assert.equal(tip(word("lied", { lemma: { word: "lie", relation: "pasado y participio" }, entries: [entry("noun", { forms: [{ label: "plural", word: "lieder" }] })] }), "Plural irregular"), undefined);
  assert.match(tip(word("lie", { entries: [entry("verb", { forms: past("lay", "lain") })] }), "Son dos verbos")!, /lie → lied → lied.*lie → lay → lain/);
  // «hello» como verbo está en el diccionario grande, pero nadie lo usa
  assert.deepEqual(buildTips(word("hello", { us: "/həˈloʊ/", translations: ["hola"], entries: [entry("interjection", { es: ["hola"] }), entry("verb", { forms: past("helloed") })], spanish: [{ pos: "interjección", senses: [{ text: "hola", labels: [] }] }] })), []);
  assert.equal(tip(word("English", { translations: ["inglés"], entries: [entry("noun", { forms: [{ label: "plural", word: "English" }] })] }), "Plural irregular"), undefined);
  assert.match(tip(word("child", { entries: [entry("noun", { forms: [{ label: "plural", word: "children" }] })] }), "Plural irregular")!, /«children», no «childs»/);
});
test("tips: sonidos", () => {
  const sound = (w: string, us: string) => buildTips(word(w, { us })).map((t) => t.title).join();
  for (const [w, us, want] of [["knee", "/niː/", "Letra muda"], ["though", "/ðoʊ/", "Letra muda"], ["tough", "/tʌf/", ""], ["would", "/wʊd/", "Verbo modal,Letra muda"], ["world", "/wɝld/", ""], ["hour", "/aʊɚ/", "Letra muda"], ["house", "/haʊs/", ""], ["school", "/skuːl/", "Sin «e» al inicio"], ["science", "/ˈsaɪəns/", ""],
    ["water", "/ˈwɔɾɚ/", "La «t» americana"], ["button", "/ˈbʌtən/", ""], ["hotel", "/hoʊˈtɛl/", ""], ["listen", "/ˈlɪsən/", "Letra muda"]] as const) assert.equal(sound(w, us), want, w);
  assert.match(tip(word("water", { us: "/ˈwɔɾɚ/" }), "La «t» americana")!, /«WO-rer»/);
});
test("la «t» americana: entre vocales y sin fuerza detrás", () => {
  const us = (text: string) => pickIpa([{ text, tags: ["US"] }], "us");
  for (const [from, to] of [["/ˈmiːtɪŋ/", "/ˈmiːɾɪŋ/"], ["/ˈbɛt.ɚ/", "/ˈbɛɾ.ɚ/"], ["/ˈpɑɹti/", "/ˈpɑɹɾi/"], ["/ˈlɪtəl/", "/ˈlɪɾəl/"], ["/ˈbʌtən/", "/ˈbʌtən/"], ["/hoʊˈtɛl/", "/hoʊˈtɛl/"], ["/ˈlæst.ɪŋ/", "/ˈlæst.ɪŋ/"], ["/ˈwɪntɚ/", "/ˈwɪntɚ/"], ["/ˈleɪtli/", "/ˈleɪtli/"], ["/ˈlɪtl/", "/lɪɾl/"]]) assert.equal(us(from), to, from);
  assert.equal(pickIpa([{ text: "/ˈbɛt.ə/", tags: ["UK"] }], "uk"), "/ˈbɛt.ə/");
});
test("tips: contracciones, incontables, mayúsculas y falsos amigos", () => {
  assert.match(tip(word("won't", {}), "Forma larga")!, /^Completa se dice «will not»/);
  assert.match(tip(word("I'll", {}), "Forma larga")!, /«I will»/);
  assert.match(tip(word("she'd", { entries: [entry("contraction")] }), "Forma larga")!, /«she would».*«she had»/);
  assert.match(tip(word("advice", { entries: [entry("noun")] }), "No se cuenta")!, /«an advice» ni «advices».*«a piece of advice»/);
  assert.match(tip(word("polish", {}), "La mayúscula cambia el significado")!, /«Polish» significa «polaco»/);
  assert.match(tip(word("Monday", { translations: ["lunes"] }), "Siempre con mayúscula")!, /«lunes»/);
  assert.equal(tip(word("London", { translations: ["Londres"] }), "Siempre con mayúscula"), undefined);
  assert.match(tip(word("actually", {}), "Falso amigo")!, /parece a «actualmente», pero significa «en realidad»/);
  assert.match(tip(word("ground", { translations: ["suelo"], entries: [entry("noun", { es: ["suelo"] }), entry("verb", { def: "simple past and past participle of grind" })] }), "También viene de otra palabra")!, /el pasado y el participio de «grind»/);
});
