import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { find, library, shelf } from "../lib/library.ts";
import { flaws } from "../lib/reading-ai.ts";
import { READINGS } from "../lib/readings.ts";

const text = (theme: string, topic: string, tags: string[], level = "facil") => ({ theme, topic, level, tags, reading: { ...READINGS[0].reading, title: topic } });
const REAL = library.file;
library.file = join(mkdtempSync(join(tmpdir(), "lecturas-")), "lecturas.json");
writeFileSync(library.file, JSON.stringify([
  text("bus, metro y taxi", "Un taxi muy lento", ["taxi", "trancón", "ciudad"]), text("fútbol", "El penalti", ["fútbol", "gol", "partido", "mundial"]), text("trabajo", "Primer día", ["trabajo", "oficina", "primer día", "jefe"]), text("fútbol", "La final", ["fútbol", "gol"], "medio"),
]));
const titles = async (topic: string, level: "facil" | "medio" = "facil") => (await find(topic, level)).map((r) => r.title);

test("se encuentra por el tema, por sus palabras, sin tildes y en plural", async () => {
  for (const t of ["fútbol", "futbol", "Los goles", "el mundial de fútbol", "PARTIDOS", "el penalti"]) assert.deepEqual(await titles(t), ["El penalti"], t);
  assert.deepEqual(await titles("mi primer día de trabajo"), ["Primer día"]);
  assert.deepEqual(await titles("fútbol", "medio"), ["La final", "Lights Out"]); // detrás, los que vienen con la página
});
test("si falta algo de lo que se pidió, no vale: para eso está la IA", async () => {
  for (const t of ["un taxi en la luna", "fútbol americano", "submarinos", "el", "🎉"]) assert.deepEqual(await titles(t), [], t);
});
test("la lista de lo que hay; y sin el archivo, siguen los de la página", async () => {
  assert.equal((await shelf()).length, 4);
  library.file = "/no-existe";
  assert.deepEqual([await shelf(), await titles("mi gato")], [[], ["The Cat with a Secret"]]);
  library.file = REAL;
});
test("los de verdad: cincuenta temas en tres niveles, bien escritos, y se encuentran por como se piden", async () => {
  const all = JSON.parse(readFileSync(REAL, "utf8")) as { theme: string; level: string; topic: string; reading: (typeof READINGS)[number]["reading"] }[];
  assert.equal(all.length, 150);
  assert.equal(new Set(all.map((t) => `${t.theme} ${t.level}`)).size, 150);
  assert.equal(new Set(all.map((t) => t.reading.title)).size, 150);
  for (const t of all) assert.deepEqual(flaws(t.reading), [], t.reading.title);
  const about = (await Promise.all(["mundial", "doctor", "netflix", "chatgpt", "zombis", "horóscopo", "mis vecinos", "matrimonio", "plata"].map(async (q) => [q, (await titles(q)).length] as const))).filter(([, n]) => !n);
  assert.deepEqual(about, []);
});
