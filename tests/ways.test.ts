import test from "node:test";
import assert from "node:assert/strict";
import type { SpanishData, Way } from "../lib/types.ts";
import { allWays, bestOf } from "../lib/ways.ts";

const way = (en: string, more: Partial<Way> = {}): Way => ({ en, when_es: "", note_es: "", register: "neutro", examples: [], ...more });
const data = (word: string, ways: Way[], more: Partial<SpanishData> = {}): SpanishData => ({ word, meanings: [], ways, examples: [], sources: [], ...more });

test("en grande va lo que mejor lo dice: ni lo raro ni la palabra de la que avisa «Ojo»", () => {
  const luna = data("luna", [way("moon"), way("shirt"), way("windshield", { when_es: "En México" }), way("crescent", { when_es: "En anatomía", register: "técnico" })]);
  assert.deepEqual(bestOf(luna), ["moon", "windshield"]);
  const asistir = data("asistir", [way("attend", { when_es: "Ir a un lugar" }), way("assist", { when_es: "Como «ayudar»" })], { english: { word: "assist", translations: ["ayudar"] } });
  assert.deepEqual(bestOf(asistir), ["attend"]);
  // Si no hay otra, esa: más vale eso que nada
  assert.deepEqual(bestOf(data("banana", [way("banana")], { english: { word: "banana", translations: ["plátano"] } })), ["banana"]);
});
test("ninguna manera sale dos veces, y a las de la IA se les suman las frases del diccionario", () => {
  const book = { es: "El libro es bueno.", en: "The book is good." }, trip = { es: "Buen viaje.", en: "Have a good trip." };
  const bueno = data("bueno", [way("good", { examples: [book, trip] }), way("well", { when_es: "Al empezar a hablar", examples: [{ es: "Bueno, vamos.", en: "Well, let's go." }] })]);
  const all = allWays(bueno, { means_es: "", phrases: [], ways: [way("good", { when_es: "De calidad", examples: [book] }), way("the good", { when_es: "Repetida" }), way("okay", { when_es: "Al aceptar" })] });
  assert.deepEqual(all.map((w) => w.en), ["good", "okay", "well"]);
  assert.deepEqual(all[0].examples, [book, trip]);
});
