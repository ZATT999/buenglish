import test from "node:test";
import assert from "node:assert/strict";
import { looksSpanish } from "../lib/text-spanish.ts";

test("frases corrientes en español, aunque lleven «me» o «no»", () => {
  for (const s of ["Me da pena molestarte tan tarde.", "Me duele la cabeza.", "Necesito ayuda", "No entiendo nada", "No te preocupes", "Me gusta tu camisa", "No importa", "Llegamos tarde", "Tengo hambre", "No quiero", "Se me hizo tarde", "Le di papaya y me dejó colgado", "¿Podemos vernos mañana?"]) assert.ok(looksSpanish(s), s);
  for (const s of ["No, me too.", "He quit.", "Tell me about it.", "No way!", "I love Los Angeles.", "Let me know", "Good idea", "Avocado toast", "He told me no", "Give me a hand"]) assert.ok(!looksSpanish(s), s);
});
test("una frase dudosa sigue al resto del texto", () => {
  const all = ["Me duele la cabeza.", "Me equivoqué.", "Necesito ayuda."];
  assert.ok(!looksSpanish(all[1]));
  assert.ok(looksSpanish(all[1], all));
  assert.ok(!looksSpanish("No way!", ["No way!", "I love it.", "Gracias."]));
});
