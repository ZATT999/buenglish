import test from "node:test";
import assert from "node:assert/strict";
import { languageOf, likelier, placeOf, type Lang } from "../lib/language.ts";

/** Un trozo de las listas de verdad (apariciones por millón): lo justo para estas pruebas, sin salir a internet. */
const counts = (s: string) => new Map(s.split(" ").map((x) => { const [w, n] = x.split(":"); return [w, Number(n)] as const; }));
const EN = counts("you:39700 i:37353 the:31390 a:19975 is:10206 me:8888 he:7607 no:6033 come:3039 has:1427 son:449 real:406 once:371 idea:362 hot:171 because:900 show:400 red:147 meeting:134 fever:20 hotel:97 butterfly:9 sea:84 crush:12 cafe:9 pan:13 sin:24 si:10 un:10 hay:5.9 casa:2.6 mi:8 city:250 pie:24 sexy:30 café:0.5");
const ES = counts("de:34988 que:34895 no:29955 a:23108 es:16922 un:13564 me:9504 mi:5815 si:5683 hay:2454 he:1985 son:1624 casa:1422 has:1191 sin:1148 sea:853 idea:467 real:156 pie:123 hotel:119 canción:102 café:290 cafe:2 the:133 you:69 ventana:60 zapato:15 come:57 red:56 pan:54 show:40 necesito:900 gracias:1886 ventanas:20 sexy:40 hot:5.8 once:17.8 city:20 caso:300");
const say = (s: string) => likelier(s, EN, ES);
const all = (f: (s: string) => Lang | undefined, want: Lang | undefined, texts: string[]) => { for (const t of texts) assert.equal(f(t), want, t); };

test("lo evidente se decide en la página, con o sin tildes y en mayúsculas", () => {
  all(languageOf, "es", ["qué más", "que mas", "parce", "hágale", "hagale", "me da pena", "chévere", "no manches", "quiero hacer un meeting", "COMO ESTAS", "tengo hambre", "me gusta", "vamos a comer", "cancion", "Me equivoqué", "¿listo?", "chuspa", "rumbear"]);
  all(languageOf, "en", ["gonna", "lemme", "what's up", "whats up", "no way", "come on", "me too", "hot sexy", "I LOVE YOU", "give me the pan", "I love Los Angeles", "y’all", "meeting"]);
});
test("lo que no es evidente queda para el servidor", () => all(languageOf, undefined, ["", "123", "red", "once", "hotel", "no", "son", "come", "he", "pan", "fiancé", "cliché", "André", "pared", "toothpaste"]));

test("palabras sueltas: gana el idioma en que más se usan", () => {
  all(say, "es", ["ventana", "zapato", "casa", "cancion", "canción", "gracias", "café", "hay", "sin"]);
  all(say, "en", ["butterfly", "come", "city", "crush", "show"]);
  all(say, undefined, ["red", "once", "hotel", "no", "son", "sea", "he", "real", "pie"]);
});
test("palabras de los dos idiomas: decide la compañía o el orden", () => {
  all(say, "es", ["no me has", "me caso", "no come pan", "sin casa", "mi crush", "un show", "hay un hotel"]);
  all(say, "en", ["no idea", "has no idea", "show me", "he has a pan", "hay fever", "the red hotel", "red city"]);
});
test("una tecla mal puesta no cambia el idioma", () => {
  all(say, "es", ["ventanna", "grcaias", "zapatto"]);
  all(say, "en", ["becuase", "buterfly", "meetting"]);
});
test("sin las listas decide solo lo evidente", () => {
  assert.equal(likelier("tengo hambre", new Map(), ES), "es");
  assert.equal(likelier("ventana", EN, new Map()), undefined);
});
test("qué pantalla le toca", () => {
  for (const t of ["bueno", "me da pena", " ¿Qué hora es? "]) assert.equal(placeOf(t), "spanish", t);
  for (const t of ["run", "I love it", "hot sexy", "red", "one two three four five six seven eight nine"]) assert.equal(placeOf(t), "word", t);
  for (const t of ["I love it. Me too.", "Me gusta. Mucho.", "one two three four five six seven eight nine ten", "hola\namigo", "a".repeat(81)]) assert.equal(placeOf(t), "text", t);
});
