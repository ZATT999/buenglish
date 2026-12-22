import test from "node:test";
import assert from "node:assert/strict";
import { respell, type Accent } from "../lib/pronunciation.ts";
import { sayText } from "../lib/say.ts";

const words = async (text: string, accent?: Accent) => (await sayText(text, accent)).flatMap((s) => s.words);
const ipa = async (text: string, accent?: Accent) => (await words(text, accent)).map((w) => w.ipa).join(" ");
const all = async (cases: [string, string][], accent?: Accent) => { for (const [text, want] of cases) assert.equal(await ipa(text, accent), want, text); };

test("cada palabra se queda con sus sonidos aunque espeak las pegue", async () => {
  await all([
    ["I'm in the car with a friend.", "aɪm ɪn ðə ˈkɑːɹ wɪð ə ˈfɹɛnd"],
    ["It would have been one of the best.", "ɪt wʊd əv bɪn ˈwʌn əv ðə ˈbɛst"],
    ["The end of the hour and a half.", "ði ˈɛnd əv ði ˈaʊɚ ənd ə ˈhæf"],
  ]);
  // Con fuerza, una palabra suena en la frase igual que a solas
  const text = `The storm is expected to reach the coast by Friday morning. Scientists have discovered a new species of frog in the Amazon.
    You need to restart your computer to finish the installation. I wrote a script to automate the whole process. My sister and I share a room.
    There's nothing in the fridge, so let's order a pizza. Turn off the lights before you leave. Artificial intelligence is changing the way we work.
    The company laid off nearly a quarter of its workforce. She told me that the neighbours were looking for a new apartment. We ran out of time.`;
  for (const accent of ["us", "uk"] as const) {
    const strong = (await words(text, accent)).filter((w) => w.ipa.includes("ˈ"));
    assert.ok(strong.length > 50, `${strong.length}`);
    for (const w of strong) assert.equal(w.ipa.replace(/ɹ$/, ""), (await words(w.word, accent))[0].ipa.replace(/ɹ$/, ""), `${w.word} (${accent})`);
  }
});

test("lo escrito, su palabra y su lectura aproximada", async () => {
  const [s] = await sayText("“The meeting,” he said, is John's idea 😍");
  assert.deepEqual(s.words.map((w) => w.text), ["“The", "meeting,”", "he", "said,", "is", "John's", "idea", "😍"]);
  assert.deepEqual(s.words.map((w) => w.word), ["the", "meeting", "he", "said", "is", "John", "idea", ""]);
  assert.deepEqual(s.words[1], { text: "meeting,”", word: "meeting", ipa: "ˈmiːɾɪŋ", say: "MII-ring" });
  assert.deepEqual(s.words[7], { text: "😍", word: "", ipa: "", say: "" });
  for (const w of s.words) assert.equal(w.say, w.ipa && respell(w.ipa));
  assert.deepEqual(await sayText(" \n "), []);
});

test("números, siglas, símbolos y abreviaturas", () => all([
  ["It costs $5.", "ɪt ˈkɔsts ˈfaɪv ˈdɑːlɚz"],
  ["$1.5 million at 3:30 PM", "ˈwʌn ˈpɔɪnt ˈfaɪv ˈmɪljən ˈdɑːlɚz ət ˈθɹiː ˈθɝɾi ˌpiːˈɛm"],
  ["In 1998, 25% of them.", "ɪn ˈnaɪntiːn ˈnaɪnti ˈeɪt ˈtwɛnti ˈfaɪv pɚˈsɛnt əv ðəm"],
  ["May 3rd", "ˈmeɪ ˈθɝd"],
  ["Dr. Smith & the FBI", "ˈdɑːktɚ ˈsmɪθ ən ði ˌɛfˌbiːˈaɪ"],
  ["The CEO's T-shirt", "ðə ˌsiːˌiːˈoʊz ˈtiː ˈʃɝt"],
  ["NASA's website: example.com", "ˈnæsəz ˈwɛbsaɪt ɪɡˈzæmpəl ˈdɑːt ˈkɑːm"],
  ["GET OUT NOW!", "ˈɡɛt ˈaʊt ˈnaʊ"],
  ["2M views and 1.5M likes", "ˈtuː ˈmɪljən ˈvjuːz ən ˈwʌn ˈpɔɪnt ˈfaɪv ˈmɪljən ˈlaɪks"],
  ["5 m at 100 km/h", "ˈfaɪv ˈmiːɾɚz ət ˈwʌn ˈhʌndɹɪd kɪˈlɑːmɪɾɚz ˈpɝ ˈaʊɚ"],
  ["Gettin' ready, 'cause it's 9 o'clock", "ˈɡɛɾɪn ˈɹɛdi kəz ɪts ˈnaɪn əˈklɑːk"],
]));

test("formas débiles, y plenas donde se dicen plenas", () => all([
  ["I want to go to the park.", "aɪ ˈwɔnt tə ˈɡoʊ tə ðə ˈpɑːɹk"],
  ["What are you waiting for?", "ˈwʌt ɑːɹ juː ˈweɪɾɪŋ fɔːɹ"],
  ["Can you do it? Yes, I can.", "kən juː ˈduː ɪt ˈjɛs aɪ ˈkæn"],
  ["I was tired, but he wasn't.", "aɪ wəz ˈtaɪɚd bət hiː ˈwʌzənt"],
  ["I have to eat an apple.", "aɪ ˈhæf tʊ ˈiːt ən ˈæpəl"],
  ["I know that you like that song.", "aɪ ˈnoʊ ðət juː ˈlaɪk ˈðæt ˈsɔŋ"],
  ["There are two over there.", "ðɛɹ ɑːɹ ˈtuː ˈoʊvɚ ˈðɛɹ"],
  ["I used to have a dog.", "aɪ ˈjuːst tə ˈhæv ə ˈdɑːɡ"],
  ["A little penalty.", "ə ˈlɪɾəl ˈpɛnəlti"], // tras «l» la «t» no se ablanda
]));

test("un renglón que sigue la frase de arriba: «that» es «que», no «eso»", () => all([
  ["that I didn't sleep at all.”", "ðət aɪ ˈdɪdənt ˈsliːp ət ˈɔl"],
  ["that says, “Quiet, please,”", "ðət ˈsɛz ˈkwaɪət ˈpliːz"],
  ["that Nick got married in June.", "ðət ˈnɪk ˈɡɑːt ˈmæɹid ɪn ˈdʒuːn"],
  ["is that the trash is real.", "ɪz ðət ðə ˈtɹæʃ ɪz ˈɹiːəl"],
  ["that we stayed home", "ðət wiː ˈsteɪd ˈhoʊm"],
  ["that sounds good", "ˈðæt ˈsaʊndz ˈɡʊd"], // sin punto: alguien que escribe deprisa
  ["Is that a good idea?", "ɪz ˈðæt ə ˈɡʊd aɪˈdiːə"],
  ["had it wrapped,", "ˈhæd ɪt ˈɹæpt"], // lo mandó a envolver
]));

test("«that», «can», «him» y «his» según lo que hacen en la frase", () => all([
  ["two swans that couldn't fly", "ˈtuː ˈswɑːnz ðət ˈkʊdənt ˈflaɪ"],
  ["I found something that helps.", "aɪ ˈfaʊnd ˈsʌmθɪŋ ðət ˈhɛlps"],
  ["So that night, I did it.", "soʊ ˈðæt ˈnaɪt aɪ ˈdɪd ɪt"],
  ["I forgot to explain that part.", "aɪ fɚˈɡɑːt tʊ ɪkˈspleɪn ˈðæt ˈpɑːɹt"],
  ["That can wait.", "ˈðæt kən ˈweɪt"],
  ["That can of soda.", "ˈðæt ˈkæn əv ˈsoʊdə"],
  ["Oh, no. It's him!", "ˈoʊ ˈnoʊ ɪts ˈhɪm"],
  ["She sold her bread for two, so he sold his for one.", "ʃiː ˈsoʊld hɚ ˈbɹɛd fɚ ˈtuː soʊ hiː ˈsoʊld ˈhɪz fɚ ˈwʌn"],
]));

test("lo que espeak dice mal", async () => {
  for (const [word, want] of Object.entries({ monster: "ˈmɑːnstɚ", curiosity: "ˌkjʊɹiˈɑːsɪɾi", quality: "ˈkwɑːlɪɾi", wallet: "ˈwɑːlɪt", grandma: "ˈɡɹænmɑː", grandparents: "ˈɡɹænpɛɹənts", grandstand: "ˈɡɹændstænd", sandwich: "ˈsænwɪtʃ", downstairs: "ˌdaʊnˈstɛɹz", accent: "ˈæksɛnt", caveman: "ˈkeɪvmæn", libra: "ˈliːbɹə" }))
    assert.equal(await ipa(word), want, word);
  // «sixTEEN» no se confunde con «SIXty»; delante de otra fuerte se adelanta
  await all([["He's sixteen.", "hiːz ˌsɪksˈtiːn"], ["Sixteen years.", "ˈsɪkstiːn ˈjɪɹz"], ["Seventeen of them.", "ˌsɛvənˈtiːn əv ðəm"]]);
});

test("británico", () => all([
  ["The better car is far away.", "ðə ˈbɛtə ˈkɑːɹ ɪz ˈfɑːɹ əˈweɪ"],
  ["I can't dance for an hour at home.", "aɪ ˈkɑːnt ˈdɑːns fəɹ ən ˈaʊəɹ ət ˈhəʊm"],
  ["The monster across the street", "ðə ˈmɒnstəɹ əˈkɹɒs ðə ˈstɹiːt"],
], "uk"));

test("palabras con dos pronunciaciones", async () => {
  const cases: Record<string, [string, string][]> = {
    read: [["ˈɹiːd", "I want to read it. / My kids read a lot. / If you read the label, you'll see."], ["ˈɹɛd", "I have read it twice. / She read me a story. / We read about it this morning."]],
    live: [["ˈlɪv", "They live next door. / Where do you live?"], ["ˈlaɪv", "It's a live show. / We watched the game live on TV."]],
    lives: [["ˈlɪvz", "He lives with his mom."], ["ˈlaɪvz", "It changed our lives."]],
    lead: [["ˈliːd", "I'll lead the way. / He took the lead."], ["ˈlɛd", "Lead paint is dangerous. / The pipes are made of lead."]],
    close: [["ˈkloʊz", "Close the door. / I need to close my account."], ["ˈkloʊs", "We're close friends. / Stay close to me."]],
    use: [["ˈjuːz", "Can I use your phone?"], ["ˈjuːs", "What's the use of worrying? / It's no use."]],
    used: [["ˈjuːst", "I used to live there. / You'll get used to it."], ["ˈjuːzd", "She used my card. / A used car is cheaper."]],
    wind: [["ˈwɪnd", "The wind is strong."], ["ˈwaɪnd", "You'll wind up in jail."]],
    wound: [["ˈwuːnd", "The nurse cleaned the wound."], ["ˈwaʊnd", "We wound up staying."]],
    tear: [["ˈtɪɹ", "A tear rolled down her cheek."], ["ˈtɛɹ", "Don't tear the paper."]],
    bow: [["ˈboʊ", "A bow and arrow."], ["ˈbaʊ", "He took a bow."]],
    row: [["ˈɹoʊ", "Three days in a row."], ["ˈɹaʊ", "They had a huge row about money."]],
    minute: [["ˈmɪnɪt", "Wait a minute."], ["maɪˈnuːt", "She described it in minute detail."]],
    object: [["ˈɑːbdʒɛkt", "What's that object?"], ["əbˈdʒɛkt", "I object to that."]],
    record: [["ˈɹɛkɚd", "They broke the world record."], ["ɹɪˈkɔːɹd", "Can I record this call?"]],
    present: [["ˈpɹɛzənt", "Open your present."], ["pɹɪˈzɛnt", "He'll present his ideas."]],
    content: [["ˈkɑːntɛnt", "She makes content for YouTube."], ["kənˈtɛnt", "I'm content with my life."]],
    excuse: [["ɪkˈskjuːs", "That's no excuse."], ["ɪkˈskjuːz", "Excuse me, where is it?"]],
    house: [["ˈhaʊs", "My house is small."], ["ˈhaʊz", "They house two hundred students."]],
    separate: [["ˈsɛpɹət", "We sleep in separate rooms."], ["ˈsɛpəˌɹeɪt", "You need to separate the eggs."]],
    desert: [["ˈdɛzɚt", "They crossed the desert."], ["dɪˈzɝt", "Don't desert me now."]],
    refuse: [["ɹɪˈfjuːz", "I refuse to answer."], ["ˈɹɛfjuːs", "They took out the refuse."]],
    perfect: [["ˈpɝfɪkt", "Nobody's perfect."], ["pɚˈfɛkt", "I need to perfect my English."]],
    produce: [["pɹəˈduːs", "They produce cars here."], ["ˈpɹoʊduːs", "The farm sells fresh produce."]],
    resume: [["ɹɪˈzuːm", "We'll resume after lunch."], ["ˈɹɛzəmeɪ", "Send me your resume."]],
    dove: [["ˈdʌv", "A white dove is a symbol of peace."], ["ˈdoʊv", "He dove into the pool."]],
    bass: [["ˈbeɪs", "He plays the bass guitar."], ["ˈbæs", "We caught a huge bass in the lake."]],
    does: [["dʌz", "What does it mean?"], ["ˈdʌz", "He does it all the time."]],
  };
  for (const [word, sides] of Object.entries(cases)) for (const [want, list] of sides) for (const text of list.split(" / "))
    assert.equal((await words(text)).find((w) => w.word === word)?.ipa, want, `${word}: ${text}`);
});

test("al escribir deprisa cada llamada recibe su texto y la última llega al final", async () => {
  const typed = "I will see you tomorrow at the airport.", order: string[] = [];
  await Promise.all([...typed].map((_, i) => sayText(typed.slice(0, i + 1)).then((r) => order.push(r.map((s) => s.text).join()))));
  assert.deepEqual(order, [...typed].map((_, i) => typed.slice(0, i + 1).trim()));
});
