import test from "node:test";
import assert from "node:assert/strict";
import { flowing, linksOf, ruleOf } from "../lib/linked.ts";
import { respell } from "../lib/pronunciation.ts";
import { sayText } from "../lib/say.ts";

const words = async (text: string) => (await sayText(text)).flatMap((s) => s.words);
/** «going to=GA-na | tell him=TE-lim», de lo que más sorprende a lo que menos. */
const heard = async (text: string) => linksOf(await words(text)).map((l) => `${l.text}=${l.say}`).join(" | ");
const all = async (cases: [string, string][]) => { for (const [text, want] of cases) assert.equal(await heard(text), want, text); };
const why = async (text: string) => linksOf(await words(text))[0]?.why;

test("lo que ya tiene forma propia", async () => {
  await all([
    ["I'm going to tell him.", "going to=GA-na | tell him=TE-lim"],
    ["What do you want to do?", "want to=WO-na | What do you=WA-ra-ya"],
    ["I've got to go.", "got to=GAA-ra"],
    ["What are you doing?", "What are you=WA-cha"],
    ["I don't know why.", "don't know=da-NOU"],
    ["Let me see.", "Let me=LE-mi"],
    ["Please give me that.", "give me=GUI-mi"],
    ["A lot of people came.", "A lot of=a-LAA-ra"],
    ["It's kind of late.", "kind of=KAIN-da"],
    ["We ran out of time.", "out of=AU-ra"],
    ["You have to see it.", "have to=JAEF-ta"],
    ["Oh, come on!", "come on=ka-MAAN"],
    ["So — I'm going to tell him 😍", "going to=GA-na | tell him=TE-lim"], // la raya suelta ocupa un sitio, pero no es una palabra
  ]);
  assert.equal(await why("I'm going to tell you."), "Al hablar rápido, «going to» se queda en «gonna».");
});

test("solo donde de verdad se dice así", async () => {
  await all([
    ["I'm going to the store.", ""], // ir a un lugar no es «gonna»
    ["I'm going to work.", ""],
    ["Are you going to?", ""],
    ["Do you want to?", "want to=WON-tu"],
    ["Who do you want to win?", "want to=WON-ta"], // quién gana, no a quién ganarle
    ["He's got to the point.", "got to=GAA-ta"],
    ["That's very kind of you.", "kind of=KAIN-dav"],
    ["Come on Monday.", "Come on=KA-maan"],
    ["A lot of ideas.", "lot of ideas=LAA-ra-vai-DII-az"],
    ["It was used to cut paper.", ""], // no es «used to»
  ]);
});

test("«you» detrás de «t» o «d», y las palabras que pierden el comienzo", () => all([
  ["Did you see it?", "Did you=DI-dya"],
  ["Don't you know?", "Don't you=DOUN-cha"],
  ["Nice to meet you.", "meet you=MII-chu"],
  ["Put your bag down.", "Put your=PU-cher"],
  ["Did you, Tom?", "Did you=DI-dyu"],
  ["Tell her now.", "Tell her=TE-ler"],
  ["Is he home?", "Is he=I-zi"],
  ["I asked about him.", "about him=a-BAU-rim"],
  ["Get them now.", "Get them=GUE-ram"],
  ["I should have known.", "should have=SHU-rav"],
  ["He must have left.", "must have=MAS-tav"],
  ["He is here.", ""], // al empezar, la «h» sí suena
  ["Yes, he is.", ""],
  ["It's his.", ""], // aquí lleva fuerza
  ["He sold his for one.", ""],
  ["Oh, no. It's him!", ""],
  ["Who is he?", "is he=I-zi"],
  ["I want him here.", ""], // se puede perder la «t» o no
  ["I saw him.", ""], // tras vocal, unas veces suena y otras no
]));

test("la «t» y la «d» entre vocales, y la consonante que se pega a la vocal", () => all([
  ["Get out!", "Get out=GUE-RAUT"],
  ["What about us?", "What about=WA-ra-BAUT"],
  ["I need a break.", "need a=NII-ra"],
  ["Pick it up.", "Pick it up=PI-ki-RAP"],
  ["Turn it off.", "Turn it off=TER-ni-ROF"],
  ["Let him out.", "Let him out=LE-ri-MAUT"],
  ["Look at us.", "Look at us=LU-ka-ras"],
  ["It took an hour.", "It took=i-TUK | an hour=a-NAU-er"],
  ["Does this cat eat fish?", "cat eat=KAE-RIIT"], // dicho solo, «eat» termina en «t»
  ["We went out.", ""], // tras «n», la «t» a veces se pierde
  ["It's part of me.", ""], // tras «r» no es la «r» de «cara»
  ["Get up, Ann.", "Get up=GUE-RAP"], // una coma los separa
  ["I'm going on.", ""],
]));

test("lo que casi no se oye y lo que suena una sola vez", () => all([
  ["Last night was fun.", "Last night=LAES NAIT"],
  ["I don't think so.", "don't think=DOUN THINK"],
  ["You must be tired.", "must be=mas BII"],
  ["Last year.", ""], // con «y» se vuelve otra cosa
  ["I can't see.", ""], // sin la «t» parecería «can»
  ["Black coffee.", "Black coffee=BLAE-KO-fi"],
  ["I used to smoke.", "used to=YUUS-ta"],
  ["This song.", "This song=DHI-SONG"],
  ["Each child.", ""], // la «ch» se dice dos veces
  ["Black and white.", "Black and white=BLAE-kan WAIT"],
  ["Black, and white.", ""],
  ["And nobody came.", ""], // nadie ve ahí dos sonidos iguales
]));

test("cada unión trae lo que hace falta para verla, decirla y explicarla", async () => {
  for (const text of ["“What are you going to do about it?” he asked, and I didn't answer.", "She picked them up at eight, but it isn't her car.", "Would you let him in?"]) {
    const list = await words(text), links = linksOf(list), used = links.flatMap((l) => Array.from({ length: l.to - l.from + 1 }, (_, i) => l.from + i));
    assert.ok(links.length >= 2, text);
    assert.equal(new Set(used).size, used.length); // ninguna palabra sale en dos
    for (const l of links) {
      assert.ok(l.to > l.from && list[l.to]);
      assert.equal(l.say, respell(l.ipa));
      assert.match(l.ipa, /ˈ/);
      assert.match(l.why, /^[«A-ZÉ].*\.$/);
      assert.ok(l.why.length <= 120, l.why);
      // Ni comas ni comillas del renglón
      assert.match(l.text, /^[\p{L}'][\p{L}' ]*$/u);
    }
  }
  assert.deepEqual(linksOf([]), []);
});

test("el renglón de corrido: lo que se funde va en la primera palabra", async () => {
  for (const [text, want] of [
    ["I'm going to tell him.", "aɪm|ˈɡʌnə||ˈtɛl|ɪm"],
    ["Did you get it out?", "dɪdʒə||ˈɡɛɾ|ɪɾ|ˈaʊt"],
    ["I went home.", "aɪ|ˈwɛnt|ˈhoʊm"],
  ]) assert.equal(flowing(await words(text)).join("|"), want, text);
});

test("la misma regla se reconoce aunque cambien las palabras", async () => {
  const rule = async (text: string) => ruleOf(linksOf(await words(text))[0]);
  assert.equal(await rule("Get out!"), await rule("I need a break."));
  assert.equal(await rule("Get out!"), await rule("Pick it up."));
  assert.equal(await rule("Tell him."), await rule("Let him out."));
  assert.notEqual(await rule("Give me that."), await rule("Let me see."));
});
