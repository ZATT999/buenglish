import test from "node:test";
import assert from "node:assert/strict";
import { ALSO, formsOf, kindsOf, mistake, shows, when, type Kind } from "../lib/forms.ts";

test("cada forma una vez, con todos sus usos; «put» en pasado también cuenta", () => {
  const verb = (f: [string, string][]) => ({ pos: "verb", forms: f.map(([word, label]) => ({ word, label })) });
  assert.deepEqual(formsOf([verb([["works", "él / ella"], ["worked", "pasado"], ["worked", "participio"], ["working", "-ing"]]), { pos: "noun", forms: [{ word: "works", label: "plural" }] }], "work"), [
    { word: "works", kinds: [{ kind: "third", sure: true }, { kind: "plural", sure: false }] },
    { word: "worked", kinds: [{ kind: "past", sure: true }, { kind: "participle", sure: true }] },
    { word: "working", kinds: [{ kind: "ing", sure: true }] },
  ]);
  assert.deepEqual(formsOf([verb([["puts", "él / ella"], ["put", "pasado"]])], "put").map((f) => f.word), ["puts", "put"]);
  // Los nombres que usa la cabecera de «ran»
  assert.deepEqual(["pasado simple", "pasado y participio", "forma en -ing", "tercera persona del singular", "escritura incorrecta"].map(kindsOf), [["past"], ["past", "participle"], ["ing"], ["third"], []]);
});
test("el error típico solo se avisa si es irregular", () => {
  const cases: [string, string, Kind, string | undefined][] = [["run", "ran", "past", "runned"], ["go", "went", "past", "goed"], ["child", "children", "plural", "childs"], ["good", "better", "more", "gooder"], ["wife", "wives", "plural", "wifes"],
    ["stop", "stopped", "past", undefined], ["study", "studied", "past", undefined], ["travel", "travelled", "past", undefined], ["box", "boxes", "plural", undefined], ["potato", "potatoes", "plural", undefined], ["big", "bigger", "more", undefined], ["happy", "happiest", "most", undefined], ["person", "people", "plural", undefined], ["give up", "gave up", "past", undefined]];
  for (const [base, form, kind, wrong] of cases) assert.equal(mistake(base, form, kind), wrong, form);
});
test("cuándo se usa: los verbos que no están «pasando» y los de cómo te sientes van aparte", () => {
  assert.match(when("ing", "work", "working"), /I'm working/);
  assert.match(when("ing", "know", "knowing"), /no «I'm knowing»/);
  assert.match(when("participle", "bore", "bored"), /Cómo te sientes/);
  assert.match(when("past", "fuck", "fucked"), /did you fuck up/);
  for (const [form, text] of Object.entries(ALSO)) assert.ok(/^[«A-ZÁÉÍÓÚ].*[.?]$/.test(text), form);
});
test("la frase de ejemplo muestra ese uso y no otro", () => {
  const yes: [string, Kind, string][] = [["He runs every day.", "third", "runs"], ["I've run out of patience.", "participle", "run"], ["Have you ever broken a bone?", "participle", "broken"], ["The child ran to his mother.", "past", "ran"], ["Everyone was looking at me.", "ing", "looking"], ["He concentrated on his studies.", "plural", "studies"], ["China is bigger than Japan.", "more", "bigger"], ["This is the biggest cat.", "most", "biggest"]];
  const no: [string, Kind, string][] = [["You have a run in your stocking.", "participle", "run"], ["Don't put the table there.", "participle", "put"], ["I'm completely bored.", "past", "bored"], ["Your bag looks heavy.", "plural", "looks"], ["I have some English books.", "third", "books"], ["Tom is very loving.", "ing", "loving"], ["A bigger house.", "more", "bigger"]];
  for (const [s, kind, form] of yes) assert.ok(shows(s, kind, form), s);
  for (const [s, kind, form] of no) assert.ok(!shows(s, kind, form), s);
  assert.ok(!shows("I put it there.", "past", "put", true)); // presente o pasado: no se sabe
});
