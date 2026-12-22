import test from "node:test";
import assert from "node:assert/strict";
import { statSync } from "node:fs";
import { EAR_MODEL, HOW, JUDGE, SAME, normalize } from "../lib/ear-model.ts";
import { scoreSpeech } from "../lib/ear-score.ts";
import type { SaidWord } from "../lib/types.ts";

const { vocab, secondsPerFrame } = EAR_MODEL, cols = vocab.length;
/** Lo que devolvería el modelo si se oyera con claridad «_*5 θ*4 ɪ*4»: cada sonido, los cuadros que dura (4 si no se dice). */
function heard(script: string): { logits: Float32Array; frames: number } {
  const steps = script.split(" ").map((s) => { const [sound, n = "4"] = s.split("*"); assert.ok(vocab.includes(sound), sound); return { at: vocab.indexOf(sound), n: +n }; });
  const frames = steps.reduce((s, x) => s + x.n, 0), logits = new Float32Array(frames * cols).fill(-8);
  let t = 0;
  for (const { at, n } of steps) for (let i = 0; i < n; i++) logits[t++ * cols + at] = 4;
  return { logits, frames };
}
const word = (text: string, ipa: string, say = text): SaidWord => ({ text, word: text.replace(/\W/g, "").toLowerCase(), ipa, say });
const score = (script: string, words: SaidWord[]) => scoreSpeech({ ...heard(script), vocab, secondsPerFrame, words });
const THINK = word("think", "ˈθɪŋk"), CAR = [word("the", "ðə"), word("red", "ˈɹɛd"), word("car", "ˈkɑːɹ"), word("is", "ɪz"), word("here.", "ˈhɪɹ")];
const CAR_SAID = "_*5 ð ə ɹ ɛ d k ɑː ɹ ɪ z h ɪ ɹ _*5";

test("todo bien dicho: nada marcado, nota alta y tiempos en su sitio", () => {
  const r = score(CAR_SAID, CAR);
  assert.equal(r.problem, undefined);
  assert.deepEqual(r.words.map((w) => w.verdict), CAR.map(() => "bien"));
  assert.equal(r.overall, 100);
  assert.deepEqual(r.words[0].sounds.map((s) => s.ipa), ["ð", "ə"]);
  const [the, red] = r.words;
  assert.ok(Math.abs(the.start - 0.1) < 0.03 && Math.abs(red.start - 0.26) < 0.03 && Math.abs(red.end - 0.5) < 0.05, JSON.stringify([the.start, red.start, red.end]));
});
test("un sonido cambiado: dice cuál, qué sonó y cómo arreglarlo", () => {
  const { words: [w], overall } = score("_*5 t ɪ ŋ k _*5", [THINK]);
  assert.equal(w.verdict, "mal");
  assert.deepEqual(w.sounds.map((s) => s.verdict), ["mal", "bien", "bien", "bien"]);
  assert.equal(w.sounds[0].heard, "t");
  assert.match(w.sounds[0].hint!, /^Sonó «t»\. Pon la lengua entre los dientes/);
  assert.match(w.tip!, /^La «th» sonó «t»/);
  assert.ok(overall < 90);
  assert.equal(score("_*5 ɪ s _*5", [word("is", "ɪz")]).words[0].sounds[1].heard, "s");
});
test("vocales que se añaden en español: «eschool» y «ask-ed»", () => {
  const school = word("school", "ˈskuːl"), asked = word("asked", "ˈæskt", "aeskt");
  assert.deepEqual([score("_*5 s k uː l _*5", [school]).words[0].verdict, score("_*5 æ s k t _*5", [asked]).words[0].verdict], ["bien", "bien"]);
  const a = score("_*5 ɛ s k uː l _*5", [school]).words[0], b = score("_*5 æ s k ɪ d _*5", [asked]).words[0];
  assert.deepEqual([a.verdict, a.sounds[0].heard, b.verdict, b.sounds[3].heard], ["mal", "ɛs", "mal", "ɪd"]);
  assert.match(a.tip!, /«e» antes de la «s»/);
  assert.match(b.tip!, /«aeskt»/);
});
test("lo que un nativo también dice no es error", () => {
  const fine: [string, SaidWord][] = [["_*5 w ɔː ɾ ɚ _*5", word("water", "ˈwɔːtɚ")], ["_*5 k ɑː _*5", word("car", "ˈkɑːɹ")], ["_*5 t iː tʃ ə _*5", word("teacher", "ˈtiːtʃɚ")], ["_*5 w ɪ θ _*5", word("with", "wɪð")], ["_*5 k ɔː t _*5", word("cot", "ˈkɑːt")]];
  for (const [said, w] of fine) assert.equal(score(said, [w]).words[0].verdict, "bien", w.text);
});
test("palabra que falta, frase a medias, repetición y pausas largas", () => {
  const verdicts = (script: string) => score(script, CAR).words.map((w) => w.verdict);
  assert.deepEqual(verdicts("_*5 ð ə k ɑː ɹ ɪ z h ɪ ɹ _*5"), ["bien", "omitida", "bien", "bien", "bien"]);
  assert.deepEqual(verdicts("_*5 ð ə ɹ ɛ d k ɑː ɹ _*20"), ["bien", "bien", "bien", "omitida", "omitida"]);
  assert.deepEqual(verdicts("_*5 ð ə _*6 ð ə ɹ ɛ d k ɑː ɹ ɪ z h ɪ ɹ _*5"), CAR.map(() => "bien"));
  assert.deepEqual(verdicts("_*5 ð ə _*60 ɹ ɛ d _*60 k ɑː ɹ _*60 ɪ z _*60 h ɪ ɹ _*5"), CAR.map(() => "bien"));
  const half = score("_*5 ð ə ɹ ɛ d k ɑː ɹ _*20", CAR).overall;
  assert.ok(half > 40 && half < 80, String(half));
});
test("nada que puntuar: silencio, ruido u otra frase nunca reciben nota", () => {
  const problems = [
    score("_*200", CAR), score("_*20 t*2 _*20", CAR), scoreSpeech({ logits: new Float32Array(0), frames: 0, vocab, secondsPerFrame, words: CAR }),
    scoreSpeech({ logits: new Float32Array(150 * cols), frames: 150, vocab, secondsPerFrame, words: CAR }),
    score("_*5 s ʌ m b ə d iː s t oʊ l m aɪ f eɪ v ɚ ɪ t p ɛ n s ə l _*5", CAR),
  ];
  assert.deepEqual(problems.map((r) => r.problem), ["silencio", "silencio", "silencio", "ruido", "otra frase"]);
  for (const r of problems) assert.deepEqual([r.overall, r.words.length, new Set(r.words.map((w) => w.verdict)).size], [0, CAR.length, 1]);
});
test("las palabras sin sonidos no salen, pero los índices se conservan", () => {
  assert.deepEqual(score("_*5 ð ə _*5 ɹ ɛ d _*5", [CAR[0], word("—", ""), CAR[1]]).words.map((w) => w.index), [0, 2]);
});
test("todos los sonidos del diccionario se pueden juzgar", () => {
  const all = "eɪ aɪ ɔɪ aʊ oʊ əʊ ɪə eə ɛə eː ɛː ʊə iː uː ɑː ɔː ɜː ɜ ɝ ɚ æ ʌ ɑ ɒ ɔ ə ɪ i ʊ u ɛ e a o tʃ dʒ θ ð ʃ ʒ ŋ ɹ ɾ h v z j w ɡ l p t k b d f s m n x".split(" ");
  for (const s of all) if (!/^(ʊə|x)$/.test(s)) assert.ok(JUDGE[SAME[s] ?? s] && HOW[SAME[s] ?? s], s); // esos dos se aceptan siempre
  for (const [sound, { rivals }] of Object.entries(JUDGE)) for (const [, names, weight] of rivals) assert.ok(weight >= 0 && names.split(",").every((c) => vocab.includes(c)), sound);
});
test("el archivo del modelo es el que se anuncia y la entrada queda normalizada", () => {
  assert.equal(statSync(new URL(`../public${EAR_MODEL.url}`, import.meta.url)).size, EAR_MODEL.bytes);
  assert.equal(new Set(vocab).size, 51);
  const x = normalize(Float32Array.from({ length: 1600 }, (_, i) => 0.3 + 0.01 * Math.sin(i / 7))), mean = x.reduce((s, v) => s + v, 0) / x.length;
  assert.ok(Math.abs(mean) < 1e-3 && Math.abs(x.reduce((s, v) => s + v * v, 0) / x.length - 1) < 0.01);
});
