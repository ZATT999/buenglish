import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { clipId, inBreaths } from "../lib/breaths.ts";
import { lessonOf } from "../lib/lesson.ts";
import { READINGS } from "../lib/readings.ts";
import type { Reading } from "../lib/reading.ts";
import { GUIDE, TAPES } from "../lib/recorded-list.ts";
import { brief, tapeOf, unpack } from "../lib/recorded.ts";
import { sayText } from "../lib/say.ts";

const root = join(import.meta.dirname, ".."), tape = (name: string) => {
  const b = readFileSync(join(root, "public/audio", `${name}.bin`));
  return unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer);
};
const texts = [...READINGS, ...(JSON.parse(readFileSync(join(root, "data/lecturas.json"), "utf8")) as { reading: Reading }[])].map((t) => t.reading);

test("la voz grabada: cada texto de la biblioteca tiene todo lo que se dice en su clase y al leerlo", { timeout: 120_000 }, async () => {
  const guide = tape(GUIDE), missing: string[] = [];
  for (const reading of texts) {
    const name = TAPES[tapeOf(reading)];
    if (!name || !existsSync(join(root, "public/audio", `${name}.bin`))) { missing.push(reading.title); continue; }
    const own = tape(name), lines = reading.stanzas.flatMap((s) => s.lines), said = [];
    for (const l of lines) said.push((await sayText(l.en, "us")).flatMap((s) => s.words));
    const parts = [...lessonOf(reading, said).flatMap((s) => s.say), ...lessonOf(reading, []).flatMap((s) => s.say)].map(({ lang, ...x }) => ({ key: "", ...x, ...(lang === "es" && { lang }) }));
    for (const b of inBreaths(parts, "us", false)) {
      const mp3 = own.get(brief(clipId(b))) ?? guide.get(brief(clipId(b)));
      if (!mp3 || mp3.length < 200 || mp3[0] !== 0xff) missing.push(`${reading.title}: ${clipId(b)}`);
    }
  }
  assert.deepEqual(missing, [], "corre `node scripts/grabar.ts`");
});
