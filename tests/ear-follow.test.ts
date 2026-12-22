import test from "node:test";
import assert from "node:assert/strict";
import { Follower } from "../lib/ear-follow.ts";
import { EAR_MODEL } from "../lib/ear-model.ts";
import type { SaidWord } from "../lib/types.ts";

const { vocab } = EAR_MODEL, COLS = vocab.length, HOP = 320;
const word = (text: string, ipa: string, say = text): SaidWord => ({ text, word: text.replace(/\W/g, "").toLowerCase(), ipa, say });
const THE = word("The", "ðə"), RED = word("red", "ˈɹɛd"), CAR = word("car", "ˈkɑːɹ"), IS = word("is", "ɪz"), HERE = word("here.", "ˈhɪɹ"), THOUGH = word("though,", "ðoʊ", "dhou");
const LINE = [THE, RED, CAR, IS, HERE], NEXT = [word("We", "wiː"), word("came", "ˈkeɪm"), word("home", "ˈhoʊm"), word("late", "ˈleɪt")];
const SAID = "ð ə ɹ ɛ d k ɑː ɹ ɪ z h ɪ ɹ", NEXT_SAID = "w iː k eɪ m h oʊ m l eɪ t";

/** Audio que lleva escrito qué sonido es cada cuadro («_» es silencio; «ð*3» dura 3 cuadros, y 5 si no se dice): el modelo de mentira solo lo lee. */
function audio(script: string): Float32Array {
  const cols = script.trim().split(/\s+/).flatMap((s) => { const [sound, n = "5"] = s.split("*"), k = sound === "?" ? 60 : vocab.indexOf(sound); assert.ok(k >= 0, sound); return Array<number>(+n).fill(k); });
  const x = new Float32Array(cols.length * HOP);
  cols.forEach((k, t) => { for (let i = 0; i < HOP; i++) x[t * HOP + i] = k ? (i % 2 ? 0.1 : -0.1) : (i % 2 ? 1e-4 : -1e-4); x[t * HOP] = k / 1000; });
  return x;
}
function hear(samples: Float32Array): [Float32Array, number] {
  const frames = Math.floor((samples.length - 400) / HOP) + 1, logits = new Float32Array(frames * COLS).fill(-8);
  for (let t = 0; t < frames; t++) { const k = Math.round(samples[t * HOP] * 1000); if (k < COLS) logits[t * COLS + k] = 4; else logits.fill(0, t * COLS, (t + 1) * COLS); } // «?»: no se distingue nada
  return [logits, frames];
}
const answer = (f: Follower) => { let n = 0; for (let job = f.next(); job; job = f.next()) { assert.ok(n++ < 60, "no para de pedir"); f.take(job, ...hear(job.samples)); } };
/** Lo dice de a 40 ms, con el modelo contestando al momento. Devuelve por qué marcas pasó. */
function speak(f: Follower, script: string): string[] {
  const x = audio(script), seen: string[] = [];
  for (let i = 0; i < x.length; i += 640) { f.push(x.subarray(i, i + 640)); answer(f); const now = `${f.line} ${f.marks.join(" ")}`; if (now !== seen.at(-1)) seen.push(now); }
  return seen;
}
const start = (lines: SaidWord[][], from?: number) => { const f = new Follower(lines, from); speak(f, "_*25"); return f; };

test("enciende cada palabra según se dice y pasa de renglón al callar", () => {
  const f = start([LINE, NEXT]);
  assert.deepEqual(f.marks, ["later", "later", "later", "later", "later"]);
  const seen = speak(f, `${SAID} _*30`);
  const said = seen.filter((s) => s.startsWith("0")).map((s) => s.split(" ").filter((m) => m === "said").length);
  assert.deepEqual(said, [...said].sort((a, b) => a - b), "nunca retrocede");
  assert.ok(seen.includes("0 said said now later later"), seen.join("\n"));
  assert.deepEqual([f.line, f.tries, f.passed], [1, 0, { 0: { tries: 0 } }]);
  speak(f, `${NEXT_SAID} _*30`);
  assert.ok(f.finished);
  assert.deepEqual(f.passed, { 0: { tries: 0 }, 1: { tries: 0 } });
});
test("dos renglones de corrido, sin callar en medio", () => {
  const f = start([LINE, NEXT, LINE]);
  speak(f, `${SAID} ${NEXT_SAID} ð ə ɹ ɛ d k`);
  assert.deepEqual([f.line, f.passed], [2, { 0: { tries: 0 }, 1: { tries: 0 } }]);
  assert.deepEqual(f.marks, ["said", "said", "now", "later", "later"]);
});
test("una palabra mal dicha: queda en rojo, dice cómo sonó y basta con repetirla", () => {
  const f = start([[THOUGH, ...LINE], NEXT]);
  speak(f, `d oʊ ${SAID} _*30`);
  assert.deepEqual([f.line, f.tries, f.marks], [0, 1, ["bad", "good", "good", "good", "good", "good"]]);
  assert.deepEqual(f.misses.map(({ word, text, say, heard }) => ({ word, text, say, heard })), [{ word: 0, text: "though", say: "dhou", heard: "dou" }]);
  assert.match(f.misses[0].tip!, /«dh» sonó «d»/);
  const [from, to] = f.heard.at.get(0)!;
  assert.ok(from > 0.2 && to - from > 0.15 && to < 0.6 && f.heard.samples.length > to * 16000, `${from} ${to}`);
  speak(f, "d oʊ _*30"); // otra vez mal: cuenta como intento y sigue ahí
  assert.deepEqual([f.line, f.tries, f.marks[0]], [0, 2, "bad"]);
  speak(f, "ð oʊ _*30");
  assert.deepEqual([f.line, f.passed], [1, { 0: { tries: 2 } }]);
});
test("al repetir también vale el renglón entero, o un trozo", () => {
  for (const again of [SAID, "k ɑː ɹ ɪ z", "ɪ z h ɪ ɹ"]) {
    const f = start([LINE, NEXT]);
    speak(f, `${SAID.replace("ɪ z", "ɪ s")} _*30`);
    assert.deepEqual([f.tries, f.marks.indexOf("bad")], [1, 3], again);
    speak(f, `${again} _*30`);
    assert.deepEqual([f.line, f.passed], [1, { 0: { tries: 1 } }], again);
  }
});
test("una palabra saltada", () => {
  const f = start([LINE, NEXT]);
  speak(f, "ð ə ɹ ɛ d ɪ z h ɪ ɹ _*30");
  assert.deepEqual(f.marks, ["good", "good", "bad", "good", "good"]);
  assert.deepEqual(f.misses, [{ word: 2, text: "car", say: "car", missing: true }]);
});
test("otra palabra en lugar de la que toca", () => {
  const f = start([LINE, NEXT]);
  speak(f, "ð ə ɹ ɛ d w ɪ n d oʊ ɪ z h ɪ ɹ _*30");
  assert.deepEqual([f.marks, f.misses], [["good", "good", "bad", "good", "good"], [{ word: 2, text: "car", say: "car", heard: "win·dou" }]]);
});
test("si empieza de nuevo vale la última vez, y repetir una palabra no devuelve las marcas", () => {
  const f = start([LINE, NEXT]);
  speak(f, "ð ə ɹ ɛ d k uː l _*10");
  const seen = speak(f, SAID);
  assert.ok(seen.includes("0 said said now later later"), "vuelve a empezar"); 
  speak(f, "_*30");
  assert.deepEqual(f.passed, { 0: { tries: 0 } });
  const g = start([LINE, NEXT]), back = speak(g, `ð ə ɹ ɛ d ɹ ɛ d k ɑː ɹ k ɑː ɹ ɪ z h ɪ ɹ _*30`).filter((s) => s[0] === "0").map((s) => s.split(" ").filter((m) => m === "said").length);
  assert.deepEqual(back, [...back].sort((a, b) => a - b));
  assert.deepEqual(g.passed, { 0: { tries: 0 } });
});
test("un titubeo largo en medio ni devuelve las marcas ni hace fallar la palabra de al lado", () => {
  const f = start([LINE, NEXT]), said = speak(f, "ð ə ɹ ɛ d _*8 m*36 _*8 k ɑː ɹ ɪ z h ɪ ɹ _*30").filter((s) => s[0] === "0").map((s) => s.split(" ").filter((m) => m === "said").length);
  assert.deepEqual(said, [...said].sort((a, b) => a - b));
  assert.deepEqual(f.passed, { 0: { tries: 0 } });
});
test("callada a mitad de renglón, espera, y no guarda el silencio", () => {
  const f = start([LINE, NEXT]);
  speak(f, "ð ə ɹ ɛ d _*400");
  assert.deepEqual([f.line, f.tries, f.marks, f.hint], [0, 0, ["said", "said", "now", "later", "later"], null]);
  f.push(audio("k ɑː ɹ"));
  assert.ok(f.next()!.samples.length < 2 * 16000);
  speak(f, "ɪ z h ɪ ɹ _*30");
  assert.deepEqual(f.passed, { 0: { tries: 0 } });
});
test("silencio, ruido u otra cosa: lo dice y no avanza", () => {
  const f = start([LINE, NEXT]);
  speak(f, "_*260");
  assert.equal(f.hint, "silencio");
  speak(f, "s ʌ m b ə d iː s t oʊ l m aɪ f eɪ v ɚ ɪ t p ɛ n s ə l s ʌ m b ə d iː s t oʊ l m aɪ f eɪ v ɚ ɪ t p ɛ n s ə l");
  assert.deepEqual([f.line, f.tries, f.hint, f.marks.includes("bad")], [0, 0, "otra cosa", false]);
  speak(f, `_*50 ${SAID} _*30`);
  assert.deepEqual([f.line, f.passed, f.hint], [1, { 0: { tries: 0 } }, null]);
  const g = start([LINE, NEXT]);
  speak(g, "?*250");
  assert.deepEqual([g.line, g.hint, g.marks], [0, "ruido", LINE.map(() => "later")]);
});
test("lo que se dice de un modo irreconocible también se contesta", () => {
  const f = start([LINE, NEXT]);
  speak(f, "ð ə ɹ ɛ d k ɑː ɹ ɪ z ʃ oʊ _*50");
  assert.deepEqual([f.tries, f.marks], [1, ["good", "good", "good", "good", "bad"]]);
  speak(f, "ʃ oʊ _*50");
  assert.deepEqual([f.tries, f.marks.at(-1)], [2, "bad"]);
});
test("renglones que empiezan igual, de dos palabras y sin nada que decir", () => {
  const i = word("I", "aɪ"), look = word("looked", "ˈlʊkt"), up = word("up", "ˈʌp"), down = word("down", "ˈdaʊn"), dash = word("—", "");
  const f = start([[dash], [i, look, up], [i, look, dash, down], [dash]]);
  assert.deepEqual([f.line, f.passed], [1, { 0: { tries: 0 } }]);
  speak(f, "aɪ l ʊ k t ʌ p aɪ l ʊ k t d*8");
  assert.deepEqual([f.line, f.marks], [2, ["said", "said", "good", "now"]]);
  speak(f, "aʊ n _*30");
  assert.ok(f.finished && f.passed[3]);
});
test("hablar sin parar de otra cosa no llena la memoria", () => {
  const f = start([LINE, NEXT]);
  let most = 0;
  for (let i = 0; i < 30; i++) { f.push(audio("s ʌ m b iː _*14 s t oʊ l m aɪ f eɪ v p ɛ n s ʃ uː b aɪ")); for (let job = f.next(); job; job = f.next()) { most = Math.max(most, job.samples.length); f.take(job, ...hear(job.samples)); } }
  assert.deepEqual([f.line, f.tries, f.hint, most < 5 * 16000], [0, 0, "otra cosa", true]);
  speak(f, `_*50 ${SAID} _*30`);
  assert.deepEqual(f.passed, { 0: { tries: 0 } });
});
test("saltar o ir a otro renglón mientras el modelo oye", () => {
  const f = start([LINE, NEXT, LINE]);
  f.push(audio(SAID));
  let late = f.next()!;
  f.skip();
  assert.deepEqual([f.line, f.passed], [1, { 0: { tries: 0, skipped: true } }]);
  f.take(late, ...hear(late.samples));
  assert.deepEqual(f.marks, NEXT.map(() => "later"));
  f.push(audio(NEXT_SAID));
  late = f.next()!;
  f.jump(2);
  f.take(late, ...hear(late.samples));
  assert.deepEqual([f.marks, f.next()], [LINE.map(() => "later"), undefined], "lo de antes ya no cuenta");
  speak(f, `_*20 ${SAID} _*30`);
  assert.ok(f.finished);
  assert.deepEqual(f.passed, { 0: { tries: 0, skipped: true }, 2: { tries: 0 } });
});
test("si el renglón se cierra mientras el modelo oye, lo que oyó cae en su sitio", () => {
  const f = start([LINE, NEXT]), x = audio(`${SAID} _*40 ${NEXT_SAID} _*30`);
  let busy: { job: NonNullable<ReturnType<Follower["next"]>>; until: number } | undefined;
  for (let i = 0; i < x.length; i += 640) { // el modelo tarda 0,4 s: contesta a destiempo
    f.push(x.subarray(i, i + 640));
    if (busy && i >= busy.until) { f.take(busy.job, ...hear(busy.job.samples)); busy = undefined; }
    const job = busy ? undefined : f.next();
    if (job) busy = { job, until: i + 6400 };
  }
  assert.deepEqual([f.finished, f.passed], [true, { 0: { tries: 0 }, 1: { tries: 0 } }]);
});
test("lo dicho mientras bajaba el modelo se pone al día de una vez", () => {
  const f = new Follower([LINE, NEXT, LINE, NEXT]);
  f.push(audio(`_*25 ${SAID} _*30 ${NEXT_SAID} ${SAID} _*200 w iː k eɪ m h oʊ m _*3`));
  answer(f);
  assert.deepEqual([f.line, Object.keys(f.passed).length, f.marks], [3, 3, ["said", "said", "said", "now"]]);
});
