import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import type { Reading } from "../lib/reading.ts";
import type { Part } from "../lib/voice.ts";
import { lessonOf, type Said, type Step } from "../lib/lesson.ts";
import { READINGS } from "../lib/readings.ts";
import { sayText } from "../lib/say.ts";

// La voz es de mentira, y el hook de React solo lee el estado
registerHooks({ resolve: (s, c, next) => (s === "react" ? { url: "data:text/javascript,export const useSyncExternalStore=(_,get)=>get()", shortCircuit: true } : next(s, c)) });
const { lesson, useLesson } = await import("../lib/lesson-player.ts");
const { voice } = await import("../lib/voice.ts");

const soundsOf = async (r: Reading, accent: "us" | "uk" = "us") => { const out = []; for (const l of r.stanzas.flatMap((s) => s.lines)) out.push((await sayText(l.en, accent)).flatMap((s) => s.words)); return out; };
const reading: Reading = { title: "Late Again", title_es: "Otra vez tarde", stanzas: [
  { plain: "", lines: [{ en: "I'm going to tell him,", es: "Se lo voy a decir," }, { en: "but it isn't easy.", es: "pero no es fácil." }] },
  { plain: "", lines: [{ en: "“Did you get it?” she asked.", es: "«¿Lo conseguiste?», preguntó." }, { en: "I looked at Tom.", es: "Yo miré a Tom." }] },
] };
const steps = lessonOf(reading, await soundsOf(reading));
const texts = (say: Said[]) => say.map((s) => (s.lang === "en" ? `[${s.text}${s.slow ? " lento" : ""}]` : s.text)).join(" ");

test("cada renglón: se oye sin verlo, se piensa, se ve despacio, se explica y se oye otra vez", () => {
  assert.deepEqual(steps.map((s) => `${s.kind}${s.line ?? ""}`).join(" ").replace(/( link\d)+/g, ""),
    "intro listen0 think0 slow0 meaning0 again0 listen1 think1 slow1 meaning1 again1 stanza0 listen2 think2 slow2 meaning2 again2 listen3 think3 slow3 meaning3 again3 stanza2 all0 end");
  for (const s of steps) assert.equal(s.kind === "think", s.say.length === 0);
  assert.ok(steps.filter((s) => s.kind === "think").every((s) => s.wait === 2));
  const [first, second] = ["meaning"].flatMap((k) => steps.filter((s) => s.kind === k)).map((s) => texts(s.say));
  assert.equal(first, "Quiere decir: Se lo voy a decir."); // la coma del renglón no deja la voz en el aire
  assert.equal(second, "O sea: pero no es fácil.");
});

test("lo rápido es de verdad de corrido, y lo lento, completo", () => {
  const say = (kind: Step["kind"], line: number) => steps.find((s) => s.kind === kind && s.line === line)!.say.filter((s) => s.lang === "en");
  assert.deepEqual(say("listen", 0), [{ lang: "en", text: "I'm going to tell him,", ipa: "aɪm ˈɡʌnə ˈtɛl ɪm," }]);
  assert.deepEqual(say("again", 0), say("listen", 0));
  assert.deepEqual(say("slow", 0), [{ lang: "en", text: "I'm going to tell him,", slow: true }]);
  assert.equal(say("listen", 2)[0].ipa, "dɪdʒə ˈɡɛɾ ɪt? ʃiː ˈæskt.");
  // La estrofa y el texto entero son los mismos audios: ya están hechos
  assert.deepEqual(say("stanza", 2), [...say("listen", 2), ...say("listen", 3)]);
  assert.deepEqual(say("all", 0), [0, 1, 2, 3].flatMap((i) => say("listen", i)));
  // Una frase que sigue en el renglón de abajo no suena terminada
  assert.match(lessonOf({ ...reading, stanzas: [{ plain: "", lines: [{ en: "I opened the door", es: "Abrí la puerta" }] }] }, [[{ text: "door", word: "door", ipa: "ˈdɔːɹ", say: "dor" }]])[1].say[1].ipa!, /,$/);
});

test("lo que se junta: con su porqué la primera vez, y cada idioma con su voz", () => {
  const link = steps.filter((s) => s.kind === "link");
  assert.equal(texts(link[0].say), "Fíjate en una cosa. Al hablar rápido, [going to] se queda en [gonna] [gonna] Así se oye. Decirlo completo también está bien.");
  assert.deepEqual(link[0].say.filter((s) => s.text === "gonna").map((s) => s.ipa), ["ˈɡʌnə.", "ˈɡʌnə."]);
  assert.equal(texts(link[1].say), "Oye esto. [tell him] La «h» de [him] no se oye. [tell him]");
  assert.deepEqual(link[1].say.filter((s) => s.text === "tell him").map((s) => s.ipa), [undefined, "ˈtɛlɪm."]); // primero completo, luego como se oye
  assert.ok(link.slice(1).every((s) => !texts(s.say).includes("también está bien")));
});

test("los textos de la página: sin repetirse, sin cansar y sin dejar nada fuera", async () => {
  for (const { reading } of READINGS) {
    const words = await soundsOf(reading), steps = lessonOf(reading, words), lines = words.length, links = steps.filter((s) => s.kind === "link"), rules = links.map((l) => texts(l.say));
    assert.equal(steps.filter((s) => s.kind === "listen").length, lines);
    assert.ok(links.length >= 4 && links.length <= lines * 0.75, `${reading.title}: ${links.length} uniones`);
    for (let i = 0; i < lines; i++) assert.ok(links.filter((l) => l.line === i).length <= 2);
    assert.equal(new Set(rules).size, rules.length);
    assert.equal(new Set(links.map((l) => l.link!.text.toLowerCase())).size, links.length);
    // Dos renglones seguidos nunca se presentan igual
    for (const kind of ["listen", "slow", "again", "meaning"] as const) {
      const lead = steps.filter((s) => s.kind === kind).map((s) => (kind === "meaning" ? s.say[0].text.match(/^[^:]+:/)?.[0] : s.say[0].lang === "es" && s.say[0].text));
      lead.forEach((l, i) => assert.ok(!l || l !== lead[i + 1], `${kind}: ${l}`));
    }
    for (const s of steps) for (const { lang, text, ipa } of s.say) {
      assert.ok(/[\p{L}\p{N}]/u.test(text), `${s.kind}: «${text}»`);
      if (lang === "es") assert.doesNotMatch(text, /\b(?:vale|coge[rs]?|elisi[oó]n|asimilaci[oó]n|fonema)\b/i);
      if (ipa) assert.doesNotMatch(ipa, /undefined|  |^ | $/);
    }
  }
});

test("lo que más cambia el sonido tiene sitio aunque salga al final", async () => {
  const lines = [...["Look at it.", "Keep it up.", "Work is over.", "Then it ended.", "This is old.", "Ask us again."], "I'm going to call."].map((en) => ({ en, es: "…" })), text = { title: "x", title_es: "x", stanzas: [{ plain: "", lines }] };
  const last = lessonOf(text, await soundsOf(text)).filter((s) => s.kind === "link").at(-1)!;
  assert.deepEqual([last.line, last.link!.text], [6, "going to"]);
});

test("sin los sonidos de EE. UU. hay clase, pero no se enseña lo que allá no se dice", async () => {
  for (const words of [[], await soundsOf(reading, "uk")]) {
    const steps = lessonOf(reading, words);
    assert.ok(!steps.some((s) => s.kind === "link" || s.say.some((x) => x.ipa)));
    assert.equal(steps.filter((s) => s.kind === "again").length, 4);
  }
});

// ---------------------------------------------------------------------- El reproductor

type Read = { parts: Part[]; rest?: number; next?: Part[]; onPart?: (i: number) => void; end: (whole: boolean) => void };
let read: Read | undefined, stopped = 0, error: string | null = null;
const tick = () => new Promise((ok) => setImmediate(ok));
beforeEach(() => {
  Object.assign(globalThis, { location: { search: "?leer=caf%C3%A9" } });
  error = null;
  stopped = 0;
  voice.now = () => ({ error }) as ReturnType<typeof voice.now>;
  voice.stop = () => { stopped++; read?.end(false); };
  voice.read = (parts, { rest, next, onPart }) => { read?.end(false); return new Promise((ok) => { read = { parts, rest, next, onPart, end: ok }; }); };
  lesson.stop();
  read = undefined;
});
const now = () => { const { phase, step, line, shown, saying } = useLesson(); return `${phase} ${steps[step]?.kind} ${line} ${shown} ${saying}`; };
/** Suena entero lo que se esté diciendo. */
const finish = async () => { read!.parts.forEach((_, i) => read!.onPart!(i)); read!.end(true); await tick(); };
const to = async (kind: Step["kind"], line?: number) => { while (steps[useLesson().step].kind !== kind || (line !== undefined && steps[useLesson().step].line !== line)) await finish(); };

test("reproductor: sigue sola, muestra lo que suena y no enseña el renglón antes de tiempo", async () => {
  const over = lesson.start(steps);
  assert.equal(now(), "preparing intro 0 -1 ");
  read!.onPart!(0);
  assert.equal(now(), "playing intro 0 -1 Hola, vamos a escuchar juntos un texto en inglés.");
  assert.deepEqual(read!.next!.slice(0, 2).map((p) => p.text), ["Primer renglón. Escucha.", "I'm going to tell him,"]); // ya se está preparando
  await finish();
  assert.deepEqual([now(), useLesson().kind], ["playing listen 0 -1 ", "listen"]);
  await finish();
  assert.deepEqual([now(), read!.parts.length, read!.rest], ["playing think 0 -1 ", 0, 2]);
  await finish();
  assert.equal(now(), "playing slow 0 0 ");
  await to("link");
  assert.equal(useLesson().link!.text, "going to");
  // Dentro de la estrofa, el renglón va cambiando
  await to("stanza");
  assert.equal(useLesson().link, null);
  const lines: number[] = [];
  read!.parts.forEach((_, i) => { read!.onPart!(i); lines.push(useLesson().line); });
  assert.deepEqual(lines, [0, 0, 1]);
  await to("end");
  assert.equal(useLesson().shown, 3);
  await finish();
  await over;
  assert.equal(useLesson().phase, "done");
});

test("reproductor: los botones responden en el acto", async () => {
  void lesson.start(steps, 1);
  assert.equal(now(), "preparing listen 1 0 ");
  await to("slow", 1);
  read!.onPart!(1);
  lesson.pause();
  assert.deepEqual([useLesson().phase, stopped > 0], ["paused", true]);
  await tick();
  lesson.resume(); // vuelve a decir el trozo que quedó a medias, no el paso entero
  assert.deepEqual([steps[useLesson().step].kind, read!.parts.map((p) => p.text)], ["slow", ["but it isn't easy."]]);
  lesson.repeat();
  assert.equal(now(), "preparing listen 1 1 ");
  lesson.next();
  lesson.next(); // dos toques seguidos, sin que haya sonado nada
  assert.equal(now(), "preparing listen 2 1 ");
  lesson.back();
  assert.equal(now(), "preparing stanza 0 1 ");
  lesson.back();
  assert.equal(now(), "preparing listen 1 1 ");
  for (let i = 0; i < 9; i++) lesson.back();
  assert.equal(steps[useLesson().step].kind, "intro");
  for (let i = 0; i < 9; i++) lesson.next();
  await tick();
  assert.equal(useLesson().phase, "done");
  lesson.repeat();
  assert.equal(steps[useLesson().step].kind, "end");
  lesson.stop();
  assert.deepEqual([useLesson().phase, useLesson().shown], ["off", -1]);
});

test("reproductor: si otro botón usa la voz, se pausa; si se cambia de pantalla, termina; si no hay voz, lo dice", async () => {
  void lesson.start(steps);
  read!.onPart!(0);
  read!.end(false); // sonó otra cosa
  await tick();
  assert.deepEqual([useLesson().phase, useLesson().error], ["paused", null]);
  lesson.resume();
  location.search = "?en=coffee";
  read!.end(false);
  await tick();
  assert.equal(useLesson().phase, "off");
  location.search = "";
  void lesson.start(steps);
  error = "Tu navegador no trae voz en español.";
  read!.end(false);
  await tick();
  assert.deepEqual([useLesson().phase, useLesson().error], ["off", error]);
});
