// Lo que comparten la voz en vivo (voice.js) y la que se graba antes (scripts/grabar.ts): qué voz, qué se le pide y cómo se recorta. Así suenan igual.
export const REPO = "https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/1939ad2a8e416c0acfeecc08a694d14ef25f2231/";
// La mejor calificada de cada acento. En español, la que mejor se entendió de tres: la inglesa dice «caro» por «carro» y «cana» por «caña»
export const VOICES = { us: "af_heart", uk: "bf_emma", es: "ef_dora" };
const LOUDER = 1.12; // la española viene 1 dB más baja que la inglesa, y al alternarlas se nota
const RATE = 24000;

/** Del AFI que muestra la página al alfabeto con que se entrenó Kokoro. Sin esto también habla, pero pronuncia peor. */
function adapt(ipa, uk) {
  const p = ipa.replace(/([ˈˌ])([^\saæɑɒɔəɚɛɜɝeiɪoʊuʌ]*)/g, "$2$1").replace(/[ˈˌ](?![aæɑɒɔəɚɛɜɝeiɪoʊuʌ])/g, "") // el acento va pegado a la vocal
    .replace(/aɪ/g, "I").replace(/aʊ/g, "W").replace(/eɪ/g, "A").replace(/ɔɪ/g, "Y").replace(/dʒ/g, "ʤ").replace(/tʃ/g, "ʧ")
    .replace(/əl(?![ˈˌa-zæɑɒɔəɚɛɜɝɪʊʌAIOQWY])/g, "ᵊl").replace(/\.{2,}/g, "…").replace(/[–-]+/g, "—");
  return uk
    ? p.replace(/eə/g, "ɛː").replace(/iə/g, "ɪə").replace(/əʊ/g, "Q").replace(/æ/g, "a")
    : p.replace(/oʊ/g, "O").replace(/ɚ/g, "əɹ").replace(/ɝ|ɜːɹ?/g, "ɜɹ").replace(/ː/g, "").replace(/ɾ/g, "T").replace(/tən(?![ˈˌaæɑɔəɛɜiɪʊuʌAIOWY])/g, "tᵊn");
}

/** Lo que recibe el modelo para decir esos sonidos. */
export function plan(vocab, ipa, accent, slow) {
  // Los sonidos del español ya vienen en el alfabeto de Kokoro (lib/say-es.ts)
  const ids = Array.from(accent === "es" ? ipa : adapt(ipa, accent === "uk"), (c) => vocab[c]).filter(Boolean).slice(0, 510);
  return {
    ids: BigInt64Array.from([0, ...ids, 0], BigInt),
    row: Math.min(ids.length, 509) * 256, // cada voz trae un estilo por cada largo de frase
    speed: !slow ? 1 : ids.length > 20 ? 0.6 : 0.7, // una palabra suelta, más estirada, se deforma
  };
}

/** Kokoro deja 0,4 s de silencio en cada extremo: sin ellos suena en cuanto está listo. */
export function trim(pcm, accent) {
  const gain = accent === "es" ? LOUDER : 1;
  const peak = pcm.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  if (!(peak > 0.01 && peak < 2)) throw new Error("audio dañado"); // un modelo roto da ruido a todo volumen
  const loud = (v) => Math.abs(v) > peak / 100;
  const cut = pcm.slice(Math.max(0, pcm.findIndex(loud) - RATE * 0.04), pcm.findLastIndex(loud) + RATE * 0.12), up = Math.min(gain, 0.98 / peak);
  return gain > 1 ? cut.map((v) => v * up) : cut;
}
