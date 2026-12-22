// Los textos de «Leer» escritos a mano que guarda el servidor: 50 temas en tres niveles. Se encuentran por lo que la persona escriba, y no gastan IA.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Level, Reading } from "./reading.ts";
import { READINGS } from "./readings.ts";

type Text = { theme: string; topic: string; level: Level; /** Lo que alguien escribiría para llegar a él */ tags: string[]; reading: Reading };
export const library = { file: join(process.cwd(), "data", "lecturas.json") };
let saved: { file: string; texts: Promise<Text[]> } | undefined;
function open(): Promise<Text[]> {
  if (saved?.file !== library.file) {
    // Los 12 que vienen con la página, detrás
    const own = READINGS.map(({ topic, level, reading }): Text => ({ theme: "", topic, level, tags: [], reading }));
    saved = { file: library.file, texts: readFile(/* turbopackIgnore: true */ library.file, "utf8").then((t) => [...(JSON.parse(t) as Text[]), ...own], () => own) };
  }
  return saved.texts;
}

const SMALL = new Set("el la los las un una unos unas lo de del al a en con por para y o u e que mi mis tu tus su sus nuestro nuestra sobre algo cosa cosas tema texto historia cuento quiero me gusta gustan".split(" "));
/** «Mis primeros Días de trabajo» → primer, dia, trabajo: sin tildes, en singular y sin lo que no dice nada. */
const keys = (s: string) => (s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => !SMALL.has(w)).map((w) => w.replace(/(?<=[aeiou])s$|(?<=[^aeious])es$/, "").replace(/(?<=\w{3})[ao]$/, ""));

/** Los que hablan de eso, el que mejor va primero. Tiene que estar todo lo que se pidió: «un taxi en la luna» no es un texto cualquiera de taxis. */
export async function find(topic: string, level: Level): Promise<Reading[]> {
  const want = keys(topic);
  if (!want.length) return [];
  return (await open()).flatMap((t) => {
    if (t.level !== level) return [];
    const theme = keys(t.theme), own = keys(t.topic), all = new Set([...theme, ...own, ...t.tags.flatMap(keys)]);
    if (!want.every((w) => all.has(w))) return [];
    const whole = (k: string[]) => k.length === want.length && k.every((w) => want.includes(w));
    return [{ reading: t.reading, rank: whole(own) ? 3 : whole(theme) ? 2 : want.some((w) => theme.includes(w)) ? 1 : 0 }];
  }).sort((a, b) => b.rank - a.rank).map((x) => x.reading);
}
export type Shelf = { theme: string; topic: string; level: Level; title: string; title_es: string }[];
/** Lo que hay, para elegir. */
export const shelf = async (): Promise<Shelf> => (await open()).filter((t) => t.theme).map(({ theme, topic, level, reading: { title, title_es } }) => ({ theme, topic, level, title, title_es }));
