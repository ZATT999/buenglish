import test from "node:test";
import assert from "node:assert/strict";
import { sayEs } from "../lib/say-es.ts";

const all = (cases: [string, string][]) => { for (const [text, want] of cases) assert.equal(sayEs(text), want, text); };

test("español: los sonidos de espeak «es», con la «s» y la «y» de América Latina", () => all([
  ["¿Qué entendiste?", "kˈe ˌentendˈiste?"],
  ["Al hablar rápido, estas dos palabras se juntan.", "al aβlˈaɾ rˈapiðo, ˈestas ðˈos palˈaβɾas se xˈuntan."],
  ["Cecilia perdió el zapato azul.", "sesˈilja peɾðjˈo el sapˈato asˈul."],
  ["La lluvia no paró en la calle.", "la ʝˈuβja nˈo paɾˈo en la kˈaʝe."],
  ["Pero el perro, para mí, corre bien.", "pˌeɾo el pˈero, pˌaɾa mˈi, kˈore βjˈen."],
  ["Un vaso de agua y otro de vino.", "ˈum bˈaso ðe ˈaɣwa i ˈotɾo ðe βˈino."],
  ["La niña agarró la guitarra.", "la nˈiɲa ˌaɣarˈo la ɣitˈara."],
  ["Quiero que tengas suerte, gente.", "kjˈeɾo ke tˈɛŋɡas swˈeɾte, xˈɛnte."],
]));

test("español: diptongos, hiatos y fuerza", () => all([
  ["Hoy hay seis reyes en el baile de Laura.", "ˈoɪ ˈI sˈAs rˈeʝes en el βˈIle ðe lˈWɾa."],
  ["muy, fui, ruido, cuidado, abrió, prueba", "mˈuj, fwˈi, ruˈiðo, kwiðˈaðo, ˌaβɾiˈo, pɾuˈeβa"],
  ["Prohibido: ahí había un búho.", "pɾˌoiβˈiðo: aˈi aβˈia ˈum bˈuo."],
  ["rápidamente, universidad, corazón, México", "rˈapiðamˈente, ˌuniβˌeɾsiðˈad, kˌoɾasˈon, mˈexiko"],
  ["Mary, Anna y Tom", "mˈaɾi, ˈana i tˈom"],
  ["Mike y Sarah ven YouTube.", "mˈIk i sˈaɾa βˈen ʝˈutub."],
  ["Obvio: el constructor hizo un stop.", "ˈobβjo: el kˌonstɾuktˈoɾ ˈiso ˈun estˈop."],
]));

test("español: cifras, siglas, letras y signos", () => {
  for (const [text, words] of [
    ["Tengo 21 años.", "Tengo veintiún años."],
    ["Son las 3:30.", "Son las tres y treinta."],
    ["Cuesta $1.250.", "Cuesta mil doscientos cincuenta dólares."],
    ["En 1998, el 25 %.", "En mil novecientos noventa y ocho, el veinticinco por ciento."],
    ["2.000.000 de personas", "dos millones de personas"],
    ["La Sra. Gómez vive en EE. UU.", "La señora Gómez vive en Estados Unidos"],
    ["la TV y el FBI", "la té vé y el éfe bé í"],
    ["La «t» de «cara» no: la «r».", "La té de cara no: la érre."],
    ["un sonido de «ch» y uno de «y»", "un sonido de ché y uno de yé"],
  ]) assert.equal(sayEs(text), sayEs(words), text);
  assert.equal(sayEs("La ONU."), "la ˈonu.");
  assert.equal(sayEs("Espera… ¡ya!"), "espˈeɾa… ʝˈa!");
  for (const nothing of ["", " ", "…", "¿?", "—"]) assert.equal(sayEs(nothing), "", nothing);
});

test("español: todo lo que sale existe en el alfabeto de la voz", () => {
  const known = new Set(" ;:,.!?—…abdefhijklmnopqrstuvwxzɾβðɣɡŋɲʝʃʧɛɪʊːIWAˈˌ");
  for (const text of ["El pingüino Güicho excavó un túnel: ¡qué vergüenza!", "Whisky, sándwich, taxi, kiwi, pizza, Netflix, Washington, jazz", "Aceptó el examen de psicología del Dr. Ñáñez a las 10:05.", "Íbamos a Uruguay, Paraguay y Haití; oí al búho, leí y me caí."])
    for (const c of sayEs(text)) assert.ok(known.has(c), `${c} en «${sayEs(text)}»`);
});
