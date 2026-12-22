// Compara lo que oyó el modelo con los sonidos esperados: dónde sonó bien, dónde mal y qué sonó en su lugar. Puro: sirve en Node y en el navegador.
import { ACCEPT, HOW, JUDGE, LIMITS, SAME, SPANISH } from "./ear-model.ts";
import { respell, soundsOf, type Sound } from "./pronunciation.ts";
import type { SaidWord, Score, SoundScore, Verdict, WordScore } from "./types.ts";

export type SpeechInput = { logits: Float32Array; frames: number; vocab: string[]; secondsPerFrame: number; words: SaidWord[] };
/** `problem`: no hay nada que puntuar (palabras «omitida», nota 0). «silencio»: no se oyó voz; «ruido»: no se distingue; «otra frase»: se oyó voz, pero no este texto. */
export type SpeechScore = Score & { problem?: "silencio" | "ruido" | "otra frase" };

export type Unit = {
  word: number;
  /** Sonido esperado; `null` en una vocal que solo aparece si la persona la añade («eschool», «asked» en dos sílabas). */
  sound: Sound | null;
  base: string;
  first: boolean;
  last: boolean;
  /** Columnas del modelo que valen como este sonido. */
  ok: number[];
  rivals: { heard: string; cols: number[]; weight: number }[];
};
type Span = [from: number, to: number];

const SILENCE = 0;
const NEVER = -1e15;

export function unitsOf(words: SaidWord[], vocab: string[]): Unit[] {
  const col = new Map(vocab.map((v, i) => [v, i])), cols = (s: string) => s.split(",").flatMap((v) => col.get(v) ?? []);
  const any = vocab.map((_, i) => i).slice(SILENCE + 1); // un sonido que el modelo no conoce no puede contar como error
  const extra = (word: number, first: boolean): Unit => ({ word, sound: null, base: "", first, last: false, ok: cols("ɛ,es:e,ə,ɪ,eɪ"), rivals: [] });
  return words.flatMap((w, word) => {
    const sounds = soundsOf(w.ipa);
    return sounds.flatMap((sound, i): Unit[] => {
      // «with» acaba en θ para casi todo EE. UU.
      const base = SAME[sound.ipa] ?? sound.ipa, first = i === 0, last = i === sounds.length - 1, prev = sounds[i - 1], next = sounds[i + 1], known = cols((ACCEPT[base] ?? base) + (last && base === "ð" ? ",θ" : ""));
      const unit: Unit = { word, sound, base, first, last, ok: known.length ? known : any, rivals: (JUDGE[base]?.rivals ?? []).map(([heard, s, weight]) => ({ heard, cols: cols(s), weight })) };
      if (first && base === "s" && next && !next.vowel) return [extra(word, true), { ...unit, first: false }];
      if (last && /^[td]$/.test(base) && /ed$/i.test(w.word) && prev && !prev.vowel && !/^[tdɾ]$/.test(prev.ipa)) return [extra(word, false), unit];
      return [unit];
    });
  });
}

/** Logaritmo de la probabilidad de cada columna en cada cuadro. */
export function logProbs(logits: Float32Array, frames: number, cols: number): Float32Array {
  const out = new Float32Array(frames * cols);
  for (let at = 0; at < out.length; at += cols) {
    let top = -Infinity, sum = 0;
    for (let k = 0; k < cols; k++) top = Math.max(top, logits[at + k]);
    for (let k = 0; k < cols; k++) sum += Math.exp(logits[at + k] - top);
    for (let k = 0; k < cols; k++) out[at + k] = logits[at + k] - top - Math.log(sum);
  }
  return out;
}

/** Lo que cuesta que en un cuadro suene la unidad: exacto si es lo esperado, algo más si es un cambio conocido y con tope si es otra cosa. */
export function fit(u: Unit, lp: Float32Array, at: number): number {
  let best = -LIMITS.other;
  for (const k of u.ok) best = Math.max(best, lp[at + k]);
  for (const r of u.rivals) for (const k of r.cols) best = Math.max(best, lp[at + k] - 1);
  return best;
}

/** El mejor reparto de los cuadros entre los sonidos (Viterbi). Una palabra puede faltar, y entre palabras puede sobrar voz: titubeos, repeticiones, otra cosa. */
function align(units: Unit[], words: number, lp: Float32Array, frames: number, cols: number): { spans: (Span | null)[]; extra: Span[] } {
  const n = units.length, start = new Int32Array(words + 1).fill(-1), end = new Int32Array(words + 1).fill(-1);
  units.forEach((u, i) => { if (start[u.word] < 0) start[u.word] = i; end[u.word] = i; });
  // said[i]: acaba de sonar la unidad i. gap[w]: pausa o voz de sobra antes de la palabra w. ready[w]: todo listo para empezar la palabra w
  const said = new Float64Array(n).fill(NEVER), gap = new Float64Array(words + 1).fill(NEVER), ready = new Float64Array(words + 1);
  const fromUnit = new Uint8Array(frames * n), fromWord = new Uint8Array((frames + 1) * (words + 1)), noisy = new Uint8Array(frames);
  const settle = (t: number) => {
    for (let w = 0; w <= words; w++) {
      let best = gap[w], how = 0;
      if (w) {
        const e = end[w - 1];
        if (e >= 0 && said[e] > best) { best = said[e]; how = 1; }
        const skip = ready[w - 1] - (e < 0 ? 0 : LIMITS.skip + e - start[w - 1] + 1);
        if (skip > best) { best = skip; how = 2; }
      }
      ready[w] = best;
      fromWord[t * (words + 1) + w] = how;
    }
  };
  gap[0] = 0;
  settle(0);
  gap[0] = NEVER;
  for (let t = 0; t < frames; t++) {
    const at = t * cols;
    for (let i = n - 1; i >= 0; i--) {
      const u = units[i], before = (j: number) => (units[j].first ? ready[u.word] : said[j - 1]), enter = before(i) - (u.sound ? 0 : 2);
      let best = said[i], how = 0;
      if (enter > best) { best = enter; how = 1; }
      if (!u.first && !units[i - 1].sound && before(i - 1) > best) { best = before(i - 1); how = 2; } // sin la vocal añadida
      said[i] = best + fit(u, lp, at);
      fromUnit[t * n + i] = how;
    }
    let top = -Infinity;
    for (let k = 0; k < cols; k++) top = Math.max(top, lp[at + k]);
    noisy[t] = top - LIMITS.noise > lp[at + SILENCE] ? 1 : 0;
    for (let w = 0; w <= words; w++) gap[w] = ready[w] + Math.max(top - LIMITS.noise, lp[at + SILENCE]);
    settle(t + 1);
  }
  const spans: (Span | null)[] = units.map(() => null), extra: Span[] = [];
  let t = frames, w = words, i = -1;
  while (t > 0 || w > 0) {
    if (i < 0) {
      const how = fromWord[t * (words + 1) + w];
      if (how) { w--; if (how === 1) { i = end[w]; spans[i] = [t, t]; } continue; }
      if (noisy[--t]) { if (extra[0]?.[0] === t + 1) extra[0][0] = t; else extra.unshift([t, t + 1]); }
      continue;
    }
    spans[i]![0] = --t;
    const how = fromUnit[t * n + i];
    if (!how) continue;
    const j = how === 2 ? i - 1 : i;
    i = units[j].first ? -1 : j - 1;
    if (i >= 0) spans[i] = [t, t];
  }
  return { spans, extra };
}

/** Mejor camino por unas columnas seguidas entre dos cuadros. */
function chain(states: number[][], lp: Float32Array, cols: number, from: number, to: number): number {
  const s = new Float64Array(states.length).fill(NEVER);
  for (let t = from; t < to; t++) {
    for (let i = states.length - 1; i >= 0; i--) {
      let best = -12;
      for (const k of states[i]) best = Math.max(best, lp[t * cols + k]);
      s[i] = best + Math.max(s[i], i ? s[i - 1] : t === from ? 0 : NEVER);
    }
  }
  return s[s.length - 1];
}

/** Lo que se oyó en el lugar de un sonido esperado. */
export type Evidence = {
  unit: Unit;
  span: Span;
  /** Ventaja de cada cambio posible sobre lo esperado (logaritmo; 0 = empate). */
  lead: number[];
  /** Ventaja de que el sonido no se haya dicho. */
  gone: number;
  /** Fuerza de la vocal añadida justo antes. */
  added: number;
  /** Qué tan bien encaja el tramo con lo esperado o con un cambio conocido: 0 es perfecto. */
  match: number;
  /** El sonido que más se oyó, sea cual sea, y su ventaja sobre lo esperado. */
  top: { heard: string; lead: number };
};

/** El sonido oído, para escribirlo. El modelo tiene una sola «o» abierta: escrita «oo» parecería la vocal larga británica. */
const nameOf = (v: string) => v.replace("es:", "").replace("ɔː", "ɔ");

/** Reparte la grabación entre las palabras y reúne las pruebas de cada sonido. Se exporta para poder volver a ajustar los pesos de `JUDGE`. */
export function listen({ logits, frames, vocab, words }: SpeechInput): { heard: (Evidence | null)[]; extra: Span[]; lp: Float32Array } {
  const cols = vocab.length, units = unitsOf(words, vocab), lp = logProbs(logits, frames, cols), { spans, extra } = align(units, words.length, lp, frames, cols);
  const all = (u: Unit) => [...u.ok, ...u.rivals.flatMap((r) => r.cols)];
  const near = (i: number, step: 1 | -1) => { let j = i + step; while (units[j] && !units[j].sound && !spans[j]) j += step; return spans[j] ? j : -1; };
  const heard = units.map((unit, i): Evidence | null => {
    const span = spans[i];
    if (!unit.sound || !span) return null;
    const [from, to] = span, mean = new Float32Array(cols);
    let match = 0;
    for (let t = from; t < to; t++) {
      for (let k = 0; k < cols; k++) mean[k] += logits[t * cols + k] / (to - from);
      match += fit(unit, lp, t * cols) / (to - from);
    }
    const best = (ks: number[]) => ks.reduce((m, k) => Math.max(m, mean[k]), -Infinity), ok = best(unit.ok);
    const p = near(i, -1), q = near(i, 1), left = p >= 0 && spans[p]![1] === from, right = q >= 0 && spans[q]![0] === to;
    const a = left ? spans[p]![0] : Math.max(0, from - 3), b = right ? spans[q]![1] : Math.min(frames, to + 3);
    const before = left ? all(units[p]) : [SILENCE], after = right ? all(units[q]) : [SILENCE];
    const v = i && !units[i - 1].sound ? spans[i - 1] : null;
    let added = 0;
    if (v) {
      const p = near(i - 1, -1), joined = p >= 0 && spans[p]![1] === v[0]; // «the Scottish»: la vocal puede ser de la palabra anterior
      for (let t = v[0]; t < v[1]; t++) {
        const at = t * cols;
        added += fit(units[i - 1], lp, at) - Math.max(joined ? fit(units[p], lp, at) : -LIMITS.other, fit(unit, lp, at), lp[at + SILENCE]);
      }
    }
    let loud = 1;
    for (let k = 2; k < cols; k++) if (mean[k] > mean[loud]) loud = k;
    return { unit, span, top: { heard: nameOf(vocab[loud]), lead: mean[loud] - ok }, lead: unit.rivals.map((r) => best(r.cols) - ok), gone: chain([before, after], lp, cols, a, b) - chain([before, all(unit), after], lp, cols, a, b), added, match };
  });
  return { heard, extra, lp };
}

const RANK: Record<Verdict, number> = { bien: 0, regular: 1, mal: 2 };
const capital = (s: string) => s && s[0].toUpperCase() + s.slice(1);

/** `risk`: probabilidad de que esté mal. `loss`: cuánto quita de la nota, 0 a 1. */
function judge(e: Evidence, word: SaidWord, blur: number): SoundScore & { risk: number; loss: number } {
  const { sound, base, rivals, first, last } = e.unit, { ipa, es } = sound!, { bias, gone } = JUDGE[base] ?? { bias: -9, gone: 0 };
  if (e.added > LIMITS.addedDoubt) {
    const sure = e.added > LIMITS.added, hint = base === "s" ? "Añadiste una «e» antes de la «s»: empieza directo con el siseo." : `La «-ed» de esta palabra no es otra sílaba: dila de un golpe, «${word.say}».`;
    return { ipa, es, verdict: sure ? "mal" : "regular", heard: base === "s" ? "ɛs" : "ɪd", hint, risk: sure ? 1 : LIMITS.doubt, loss: sure ? 1 : LIMITS.doubt };
  }
  // Regresión logística. Ni con un sonido perfecto el riesgo llega a cero: ese mínimo no cuenta en la nota
  const clip = (v: number) => Math.min(8, Math.max(-6, v)), chance = (f: (v: number) => number) => 1 / (1 + Math.exp(-(bias + gone * f(e.gone) + rivals.reduce((s, r, i) => s + r.weight * f(e.lead[i]), 0))));
  const risk = Math.max(0, chance(clip) - blur), least = chance(() => -6), loss = Math.max(0, (risk - least) / (1 - least));
  // Lo que sonó en su lugar: el cambio con ventaja que más pesa; si ninguno la tiene, quizá no se dijo; si tampoco, no hay nada que corregir
  const top = rivals.map((r, i) => ({ heard: r.heard, lead: e.lead[i], force: (r.weight + 0.01) * e.lead[i] })).filter((r) => r.lead > 0).sort((a, b) => b.force - a.force)[0];
  if (risk < LIMITS.doubt || (!top && e.gone <= 0)) return { ipa, es, verdict: "bien", risk, loss };
  const verdict = risk >= LIMITS.bad ? "mal" : "regular", how = HOW[base] ? ` ${capital(HOW[base])}.` : "";
  if (top) return { ipa, es, verdict, risk, loss, heard: top.heard, ...(top.lead >= 1 && { hint: `Sonó ${SPANISH[top.heard] ?? `«${top.heard}»`}.${how}` }) };
  return { ipa, es, verdict, risk, loss, heard: "", ...(e.gone >= 2 && { hint: `No se oyó${last ? " al final" : first ? " al empezar" : ""}.${how}` }) };
}

/** Escritura aproximada de lo que se oyó en un tramo, para «se oyó otra cosa». Cambiar de sonido cuesta: así no salta de uno a otro en cada cuadro. */
function transcribe(lp: Float32Array, vocab: string[], from: number, to: number): string {
  const cols = vocab.length, back = new Uint8Array((to - from) * cols);
  let score = new Float64Array(cols);
  for (let t = from; t < to; t++) {
    const top = score.indexOf(Math.max(...score)), jump = score[top] - 4;
    score = score.map((v, k) => {
      back[(t - from) * cols + k] = v >= jump ? k : top;
      return Math.max(v, jump) + lp[t * cols + k];
    });
  }
  const path = [score.indexOf(Math.max(...score))];
  for (let t = to - 1; t > from; t--) path.unshift(back[(t - from) * cols + path[0]]);
  return respell(path.filter((k, i) => k !== SILENCE && k !== path[i - 1]).map((k) => nameOf(vocab[k])).join(""));
}

/** Puntúa una grabación contra la pronunciación esperada. Las palabras sin sonidos (un guion, por ejemplo) no aparecen en el resultado. */
export function scoreSpeech(input: SpeechInput): SpeechScore {
  const { frames, vocab, secondsPerFrame: tick, words } = input, cols = vocab.length;
  const spoken = words.flatMap((w, index) => { const count = soundsOf(w.ipa).length; return count ? [{ index, count }] : []; });
  const nothing = (problem: SpeechScore["problem"]): SpeechScore => ({ words: spoken.map(({ index }) => ({ index, verdict: "omitida", sounds: [], start: 0, end: 0 })), overall: 0, problem });
  if (!frames || !spoken.length) return nothing("silencio");

  const { heard, extra, lp } = listen(input);
  const isVoice = (t: number) => lp[t * cols + SILENCE] < -1;
  const voiced = (from: number, to: number) => { let n = 0; for (let t = from; t < to; t++) if (isVoice(t)) n++; return n; };
  const voice = voiced(0, frames);
  if (voice * tick < 0.1) return nothing("silencio");
  // Con ruido el modelo duda en cada cuadro. Esa duda se descuenta del riesgo: mejor callar que corregir mal
  let doubt = 0;
  for (let t = 0; t < frames; t++) if (isVoice(t)) { let top = -Infinity; for (let k = 0; k < cols; k++) top = Math.max(top, lp[t * cols + k]); doubt -= top / voice; }
  const blur = Math.max(0, doubt - LIMITS.clear);

  const all = heard.flatMap((e) => e ?? []), size = (e: Evidence) => e.span[1] - e.span[0], brief = (e: Evidence) => +(size(e) === 1), foreign = (e: Evidence) => +(e.top.lead > 3);
  const sum = (es: Evidence[], f: (e: Evidence) => number) => es.reduce((s, e) => s + f(e), 0);
  // Si se dijo otro texto, los sonidos se reparten a la fuerza: muchos duran un solo cuadro y sobra voz por todas partes. No depende del acento.
  // Con pocos sonidos esa cuenta es menos fiable y basta con mirar palabra por palabra
  const used = sum(all, size), spare = extra.reduce((s, [a, b]) => s + b - a, 0), odd = all.length ? sum(all, brief) / all.length + spare / (used + spare) : 9;
  if (odd > LIMITS.strange + 0.05 * Math.max(0, 10 - all.length) || doubt > LIMITS.noisy) return nothing(doubt > (LIMITS.clear + LIMITS.noisy) / 2 ? "ruido" : "otra frase");

  const parts = spoken.map(({ index }) => all.filter((e) => e.unit.word === index));
  // Una palabra que no se dijo, o se cambió por otra, encaja mal: sonidos de un cuadro y otros que no vienen al caso
  const fits = parts.map((es) => es.length > 0 && sum(es, (e) => e.match * size(e)) / sum(es, size) - (sum(es, brief) + 1.5 * sum(es, foreign)) / es.length >= [-4.4, -3.9, -3.5][Math.min(3, es.length) - 1] - 5 * blur);
  if (!fits.includes(true)) return nothing("otra frase");

  let said = 0, lost = 0;
  const scores = spoken.map(({ index, count }, n): WordScore => {
    const es = parts[n], word = words[index];
    let from = es[0]?.span[0] ?? 0, to = es.at(-1)?.span[1] ?? 0, other = "";
    if (!fits[n]) {
      // El hueco entre las vecinas que sí se dijeron: ¿hay voz de sobra para esta palabra?
      const before = fits.lastIndexOf(true, n - 1), after = fits.indexOf(true, n + 1), alone = (n === 0 || before === n - 1) && (n === fits.length - 1 || after === n + 1);
      from = n && before >= 0 ? parts[before].at(-1)!.span[1] : 0;
      to = after < 0 ? frames : parts[after][0].span[0];
      if (!alone || voiced(from, to) < Math.max(6, 2 * count)) return { index, verdict: "omitida", sounds: [], start: from * tick, end: to * tick, tip: "No se oyó esta palabra." };
      if (count > 2) other = transcribe(lp, vocab, from, to);
    }
    const judged = es.map((e) => {
      const x = judge(e, word, blur);
      return other && x.verdict === "bien" && foreign(e) ? { ...x, verdict: "regular" as const, risk: LIMITS.doubt, loss: LIMITS.doubt, heard: e.top.heard } : x;
    });
    said += count;
    lost += es.length ? judged.reduce((s, x) => s + x.loss, 0) : count;
    const worst = judged.reduce<(typeof judged)[number] | undefined>((a, b) => (!a || RANK[b.verdict] > RANK[a.verdict] || (b.verdict === a.verdict && b.risk > a.risk) ? b : a), undefined);
    const verdict = !worst ? "mal" : other && worst.verdict === "bien" ? "regular" : worst.verdict;
    const tip = other ? `No se entendió bien: sonó a algo como «${other}».` : worst?.hint?.replace(/^(Sonó|No se oyó)/, (m) => `La «${worst.es}» ${m[0].toLowerCase()}${m.slice(1)}`);
    return { index, verdict, sounds: judged.map(({ risk: _risk, loss: _loss, ...x }) => x), start: from * tick, end: (to + 1) * tick, ...(tip && { tip }) };
  });
  // La nota sale del riesgo de todos los sonidos, no de lo marcado: así refleja también lo que no llega a marcarse.
  // Con estos números un nativo saca 97 de media, y a los hispanohablantes de prueba les da lo mismo que quienes los anotaron: 84
  const total = spoken.reduce((s, w) => s + w.count, 0);
  return { words: scores, overall: said ? Math.round((100 * said * Math.max(0, 1 - 1.6 * Math.max(0, lost / said - 0.01))) / total) : 0 };
}
