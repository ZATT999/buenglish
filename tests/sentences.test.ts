import test from "node:test";
import assert from "node:assert/strict";
import { splitSentences } from "../lib/sentences.ts";

/** Cada caso es el resultado esperado; el texto de entrada son sus frases unidas con un espacio. */
const joined = (cases: string[][]) => { for (const c of cases) assert.deepEqual(splitSentences(c.join(" ")), c); };

test("abreviaturas, iniciales y siglas", () => joined([
  ["Mr. Smith paid Dr. Who.", "Then he left."],
  ["Bring fruit, e.g. apples, pears, etc. and don't be late.", "Bring water, etc.", "John will come."],
  ["I live in the U.S.", "My brother doesn't."],
  ["He joined the U.S. Army in 2010.", "It was hard."],
  ["J. K. Rowling wrote it.", "George W. Bush read it.", "Take vitamin C.", "It helps."],
  ["She has a Ph.D. in physics.", "He got his Ph.D.", "He was happy."],
  ["He works at Apple Inc.", "The pay is good.", "Martin Luther King Jr. Day is in January."],
  ["Gen. Lee was there.", "This is the next gen.", "We love it."],
  ["El Sr. García vive en EE. UU. desde 2010.", "La Dra. Ruiz también, p. ej. en Miami."],
]));
test("horas, fechas, números y decimales", () => joined([
  ["We met at 5 p.m.", "We talked.", "See you at 5 p.m. Monday."],
  ["Nos vemos a las 5 p. m.", "Luego vamos al cine."],
  ["The meeting is on Jan. 5.", "We start in Jan. and end in Feb.", "It's short."],
  ["It costs $3.50.", "Is it 3.5 or 4?", "It's 3.5."],
  ["No. 5 is alive.", "No.", "I don't think so.", "See Fig. 3 for details."],
  ["Visit www.example.com for more.", "Go to example.com.", "It works."],
]));
test("puntos suspensivos: pausa o final", () => joined([
  ["Well... I don't know.", "He was... different."],
  ["I waited for hours...", "She never came back."],
  ["Wait... What?", "So… you knew?"],
]));
test("comillas, paréntesis y quién habla", () => joined([
  ['"What?" he asked.', '"I\'m tired."', "She left."],
  ['"Stop!" Tom said.', "“Are you ok?” Mary asked quietly."],
  ['Who said "Stop!"?', "I did."],
  ["(He was late.)", "She wasn't.", "He came (at 5 p.m.) and left."],
  ["« Hello. »", "« Bye. »"],
]));
test("diálogos con guion y listas en la misma línea", () => joined([
  ["—Hola —dijo ella.", "—¿Cómo estás? —preguntó él.", "—Bien."],
  ["- Hi!", "- Hello, how are you?", "- Fine."],
  ["1. Open the door.", "2. Close it.", "3. Leave."],
]));
test("emojis y caritas se quedan con lo que ya se dijo", () => joined([
  ["I love it! 😍😍", "See you tomorrow"],
  ["I love it 😍", "See you tomorrow"],
  ["Thanks! :)", "See you <3"],
]));
test("mensajes en minúsculas y sin signos", () => joined([
  ["hey!", "how are you?", "i'm fine.", "thanks"],
  ["hello how are you i am fine thanks"],
  ["What?!", "No way!!!", "Really?!"],
]));
test("los saltos de línea separan y lo que no dice nada se descarta", () => {
  assert.deepEqual(splitSentences("1. Open the file\r\n2. Save it\n\n- Buy milk\n---\n• Bread\n🙂\n25"), ["1. Open the file", "2. Save it", "- Buy milk", "• Bread", "25"]);
  for (const nothing of ["", "  \n\t\n", "...", "🙂", "?!"]) assert.deepEqual(splitSentences(nothing), []);
});
test("falta el espacio tras el punto", () => {
  assert.deepEqual(splitSentences("I went home.Then I slept."), ["I went home.", "Then I slept."]);
  assert.deepEqual(splitSentences("—Hi.—Hello."), ["—Hi.", "—Hello."]);
});
test("un texto larguísimo sin puntos se corta sin perder nada", () => {
  const text = "so i was walking down the street and then he said ".repeat(30).trim();
  const parts = splitSentences(text);
  assert.ok(parts.length > 5 && parts.every((p) => p.length <= 300));
  assert.equal(parts.join(" "), text);
  assert.equal(splitSentences("a".repeat(2000)).join(""), "a".repeat(2000));
});
