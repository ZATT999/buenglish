// Sigue la voz por un texto: por qué palabra va, cuándo acabó el renglón y si lo dijo bien. Puro: sirve en Node y en el navegador.
// No oye por su cuenta: recibe el audio (`push`), dice qué tramo tiene que oír el modelo (`next`) y decide con lo que este devuelve (`take`).
import { EAR_MODEL, LIMITS } from "./ear-model.ts";
import { fit, logProbs, scoreSpeech, unitsOf, type SpeechScore, type Unit } from "./ear-score.ts";
import { soundsOf } from "./pronunciation.ts";
import { syllablesOf } from "./sounds.ts";
import type { SaidWord, WordScore } from "./types.ts";

const { vocab, secondsPerFrame } = EAR_MODEL, COLS = vocab.length;
const NEVER = -1e15;
/** Volver atrás en el texto: menos que la voz sobrante de repetir dos palabras, más que un parecido casual. */
const BACK = 7;
/** Empezar por una palabra que no es la primera, al repetir. */
const ENTER = 3;
/** Ventaja con la que una palabra se da por dicha, y con la que se cree que ya empezó a leer. */
const SURE = 2.5, BEGUN = 6;

type Said = { word: number; from: number; to: number };
export type Place = {
  /** Palabras que lleva: 3 es que ya dijo las tres primeras. */
  done: number;
  /** Las que de verdad se oyeron, en orden, con los cuadros que ocupan. Si repitió, vale la última vez. */
  said: Said[];
  /** La palabra que tiene a medias, y desde cuándo. */
  inside?: Said;
  /** Si volvió atrás, cuántas palabras lleva desde entonces. */
  again: number;
};

/**
 * El mejor camino hasta el último cuadro, que puede quedar en cualquier punto del texto. Como `align`, pero con final libre y pudiendo volver atrás.
 * `own`: cuántas palabras son del renglón; las demás son lo que viene después. `loose`: puede empezar por cualquiera, para repetir solo lo que falta.
 */
export function follow(units: Unit[], cost: number[], own: number, loose: boolean, lp: Float32Array, frames: number): Place {
  const n = units.length, words = cost.length, start = new Int32Array(words + 1).fill(-1), end = new Int32Array(words + 1).fill(-1);
  units.forEach((u, i) => { if (start[u.word] < 0) start[u.word] = i; end[u.word] = i; });
  const last = new Float64Array(n).fill(NEVER), gap = new Float64Array(words + 1).fill(NEVER), ready = new Float64Array(words + 1), fresh = new Float64Array(words + 1);
  const fromUnit = new Uint8Array(frames * n), fromWord = new Uint8Array((frames + 1) * (words + 1));
  let idle = 0; // lo que valdría que no haya dicho nada del texto
  const settle = (t: number) => {
    const row = t * (words + 1);
    for (let w = 0; w <= words; w++) {
      let best = gap[w], how = 0;
      if (w) {
        const e = end[w - 1], skip = ready[w - 1] - cost[w - 1];
        if (e >= 0 && last[e] > best) { best = last[e]; how = 1; }
        if (skip > best) { best = skip; how = 2; }
      }
      ready[w] = fresh[w] = best;
      fromWord[row + w] = how;
    }
    // Una vez dicho entero ya no se vuelve: lo que venga después es otra cosa, aunque se parezca al principio
    for (let top = loose ? words : own - 1, w = top - 1; w >= 0; w--) {
      if (fresh[top] - BACK > ready[w]) { ready[w] = fresh[top] - BACK; fromWord[row + w] = 3 + top; }
      if (fresh[w] > fresh[top]) top = w;
    }
    const price = (w: number) => (w ? BACK : ENTER);
    if (loose) for (let w = 1, top = 0; w < own; w++) {
      if (fresh[top] - price(top) > ready[w]) { ready[w] = fresh[top] - price(top); fromWord[row + w] = 3 + top; }
      if (fresh[w] - price(w) > fresh[top] - price(top)) top = w;
    }
  };
  gap[0] = 0;
  settle(0);
  for (let t = 0; t < frames; t++) {
    const at = t * COLS;
    for (let i = n - 1; i >= 0; i--) {
      const u = units[i], before = (j: number) => (units[j].first ? ready[u.word] : last[j - 1]), enter = before(i) - (u.sound ? 0 : 2);
      let best = last[i], how = 0;
      if (enter > best) { best = enter; how = 1; }
      if (!u.first && !units[i - 1].sound && before(i - 1) > best) { best = before(i - 1); how = 2; }
      last[i] = best + fit(u, lp, at);
      fromUnit[t * n + i] = how;
    }
    let top = -Infinity;
    for (let k = 0; k < COLS; k++) top = Math.max(top, lp[at + k]);
    const rest = Math.max(top - LIMITS.noise, lp[at]);
    idle += rest;
    for (let w = 0; w <= words; w++) gap[w] = ready[w] + rest;
    settle(t + 1);
  }
  // Mejor final en cada palabra: antes de empezarla o a medias
  const at = Array.from(fresh), half = at.map(() => -1);
  units.forEach((u, i) => { if (i !== end[u.word] && last[i] > at[u.word]) { at[u.word] = last[i]; half[u.word] = i; } });
  let w = at.indexOf(Math.max(...at)), i = half[w], t = frames, done = 0;
  const best = at[w], list: Said[] = i < 0 ? [] : [{ word: w, from: t, to: t }];
  if (best - idle >= BEGUN) for (let p = 1, less = at[0]; p <= w && best - less >= SURE; less = Math.max(less, at[p++])) done = p;
  // Se desanda el camino. De cada palabra vale la última vez que se dijo
  let jump = Infinity;
  while (t > 0 || w > 0) {
    if (i < 0) {
      const how = fromWord[t * (words + 1) + w];
      if (how > 2) { if (jump === Infinity && how - 3 > w) jump = w; w = how - 3; }
      else if (how) { w--; if (how === 1) { i = end[w]; list.push({ word: w, from: t, to: t }); } }
      else t--;
      continue;
    }
    list.at(-1)!.from = --t;
    const how = fromUnit[t * n + i];
    if (!how) continue;
    const j = how === 2 ? i - 1 : i;
    i = units[j].first ? -1 : j - 1;
  }
  let least = done;
  const said = list.filter((s) => s.word < least && ((least = s.word), true)).reverse();
  return { done, said, inside: list.find((s) => s.word === done && s.to === frames), again: Math.max(0, done - jump) };
}

export type Mark = "later" | "now" | "said" | "good" | "bad";
export type Miss = { word: number; text: string; say: string; /** Cómo sonó, para leerlo en español */ heard?: string; tip?: string; missing?: true };
export type Hint = "silencio" | "ruido" | "otra cosa";
/** Un tramo de audio que el modelo tiene que oír. `at`: en qué cuadro empieza, contando desde el principio. `again`: es un repaso, con más contexto que de costumbre. */
export type Job = { samples: Float32Array; at: number; again: boolean };

const RATE = 16000, HOP = RATE * secondsPerFrame;
/** El último cuadro mira un poco más allá de los suyos. */
const FIELD = 80;
/** Cuadros (de 20 ms) junto al borde de una ventana que salen mal por falta de contexto. */
const EDGE = 6;
/** Lo que se deja a cada lado de un renglón: la «th» o la «f» con que empieza o termina apenas se distingue del silencio. */
const LEAD = 15;
/** Lo que oye el modelo cada vez: lo corriente y lo más largo. Y el paso con que se recorre lo atrasado. */
const SHORT = 60, LONG = 200, STEP = 25;
/** Lo que tiene que oírse antes y después del final de una palabra para juzgarla bien. */
const LEFT = 90, RIGHT = 40;
/** Silencio con el que quizá terminó un renglón, con el que ya terminó y con el que se deja de guardar audio. */
const HUSH = 8, PAUSE = 18, REST = 35;

/** Lee con la persona, renglón a renglón. Quien lo usa: `push` con lo que entra, y mientras `next` dé un tramo, dárselo al modelo y devolver lo que oyó con `take`. */
export class Follower {
  line: number;
  marks: Mark[] = [];
  tries = 0;
  misses: Miss[] = [];
  passed: Record<number, { tries: number; skipped?: true }> = {};
  hint: Hint | null = null;
  finished = false;
  /** Ya terminó el renglón y se está repasando antes de decir que algo salió mal. */
  checking = false;
  /** El último intento que no pasó, para que la persona se oiga: a 16 kHz, y dónde está cada palabra, en segundos. */
  heard = { samples: new Float32Array(0), at: new Map<number, [from: number, to: number]>() };

  #lines: SaidWord[][];
  // La cinta: el audio del renglón sin los silencios largos, si había voz y lo que oyó el modelo, cuadro por cuadro. Antes de `head` solo hay contexto
  #pcm = new Float32Array(RATE * 8);
  #voice: boolean[] = [];
  #lp = new Float32Array(400 * COLS);
  #known = 0;
  #head = 0;
  /** Cuadros que ya se soltaron. */
  #gone = 0;
  // Las palabras del renglón que se dicen y las primeras de lo que sigue
  #words: { word: SaidWord; at: number }[] = [];
  #own = 0;
  #units: Unit[] = [];
  #cost: number[] = [];
  /** Las ya aprobadas. */
  #good = new Set<number>();
  #shown = 0;
  /** Lo último que se dio por seguro. */
  #sure?: Place;
  /** Dónde acaba la primera palabra que parece mal y aún no se ha repasado, y hasta dónde se repasó. */
  #doubt = Infinity;
  #firm = 0;
  // La compuerta: volumen de los últimos 10 s (tal cual y realzando los agudos), lo justo de antes de la voz y cuánto lleva callada
  #block = new Float32Array(HOP);
  #filled = 0;
  #loud: number[][] = [[], []];
  #recent = [false, false, false];
  #before: Float32Array[] = [];
  #quiet = 0;
  /** Ya se oyó voz alguna vez: el micrófono funciona. */
  #works = false;

  constructor(lines: SaidWord[][], from = 0) {
    this.#lines = lines;
    this.line = from - 1;
    this.#next();
  }

  // ---------- Lo que entra ----------
  /** Audio a 16 kHz. */
  push(x: Float32Array) {
    for (let i = 0; i < x.length; ) {
      const n = Math.min(x.length - i, HOP - this.#filled);
      this.#block.set(x.subarray(i, i + n), this.#filled);
      i += n;
      if ((this.#filled += n) === HOP) { this.#filled = 0; this.#gate(this.#block.slice()); }
    }
  }
  #gate(x: Float32Array) {
    let sum = 0, e = 0, h = 0;
    for (let i = 0; i < HOP; i++) { sum += x[i]; e += x[i] ** 2; if (i) h += (x[i] - 0.95 * x[i - 1]) ** 2; }
    // Voz: lo que asoma sobre el ruido de fondo. Al principio aún no se sabe cuál es: ante la duda, se escucha
    const loud = [e - sum ** 2 / HOP, h].map((v, k) => {
      const db = 10 * Math.log10(Math.max(0, v) / HOP + 1e-12), past = this.#loud[k];
      if (past.push(db) > 500) past.shift();
      const sorted = Float32Array.from(past).sort(), least = Math.max(sorted[Math.floor(past.length * 0.1)] + 6, sorted[Math.floor(past.length * 0.95)] - 40);
      return db > (past.length < 50 ? Math.min(least, -50) : least);
    }).includes(true);
    this.#recent = [...this.#recent.slice(1), loud];
    const voice = this.#recent.filter(Boolean).length > 1; // un clic suelto no es voz
    this.#quiet = voice ? 0 : this.#quiet + 1;
    if (voice) {
      this.#works = true;
      if (this.hint === "silencio") this.hint = null;
      this.#before.splice(0).forEach((b) => this.#keep(b, false));
    }
    if (this.#quiet <= REST) this.#keep(x, voice);
    else if (this.#before.push(x) > LEAD) this.#before.shift();
    if (this.#quiet > (this.#works ? 1000 : 250) && !this.#shown) this.hint = "silencio"; // 5 s al empezar; después puede estar leyendo para sí: 20
    if ((this.#quiet === PAUSE || this.#quiet === REST) && this.#still) this.#decide();
  }
  #keep(x: Float32Array, voice: boolean) {
    const at = this.#voice.length * HOP;
    if (at + HOP > this.#pcm.length) this.#pcm = grow(this.#pcm);
    this.#pcm.set(x, at);
    this.#voice.push(voice);
  }
  /** Calló y el modelo ya oyó todo lo que dijo. */
  get #still() { return this.#quiet >= HUSH && !this.checking && this.#known >= this.#voice.lastIndexOf(true) + EDGE; }

  // ---------- Lo que oye el modelo ----------
  /** Lo que hay que darle a oír ahora, si hay algo. */
  next(): Job | undefined {
    const total = this.#voice.length - 1, fresh = total - Math.max(this.#known, this.#head), hush = this.#quiet >= HUSH;
    if (this.finished || total < 1) return;
    const job = (from: number, to: number, again: boolean): Job => ({ samples: this.#pcm.slice(from * HOP, to * HOP + FIELD), at: this.#gone + from, again });
    // Mientras habla, seguido. Al callar espera un poco, para estar libre cuando el silencio confirme que terminó
    if (!this.checking && (fresh < 1 || this.#still || (fresh < STEP && (this.#quiet < 4 ? fresh < 5 : !hush)))) return;
    // Lo que parece mal se repasa con más contexto, si se puede antes de que termine el renglón
    if (this.checking || (hush ? this.#doubt < Infinity : this.#doubt < total - RIGHT)) return job(Math.max(0, this.#head - EDGE, Math.floor(this.#doubt) - LEFT), Math.min(total, this.#known + SHORT), true);
    const from = Math.max(0, Math.min(this.#known - 2 * EDGE, total - SHORT));
    return job(from, Math.min(total, from + LONG), false);
  }
  /** Lo que oyó en ese tramo. */
  take({ at, again }: Job, logits: Float32Array, frames: number) {
    // Mientras el modelo oía se pudo pasar de renglón y soltar el principio de la cinta
    const from = at - this.#gone, skip = Math.max(-from, at ? EDGE : 0);
    if (skip >= frames) return;
    while ((from + frames) * COLS > this.#lp.length) this.#lp = grow(this.#lp);
    this.#lp.set(logProbs(logits, frames, COLS).subarray(skip * COLS), (from + skip) * COLS);
    if (again) this.#firm = from + frames - (this.checking || this.#quiet >= HUSH ? 0 : RIGHT);
    let more = Math.max(0, from + frames - this.#known);
    const sure = this.checking;
    this.checking = false;
    if (sure || !more) this.#decide(sure);
    // Tras un atraso (bajaba el modelo) llegan varios renglones de una vez: se recorren poco a poco, como si acabara de decirlos
    for (; more > 0 && !this.checking; more -= STEP) {
      this.#known += Math.min(more, STEP);
      this.#decide();
    }
  }

  // ---------- Lo que se decide ----------
  /** Por dónde va, en cuadros de la cinta. */
  #place(): Place {
    const head = this.#head, place = follow(this.#units, this.#cost, this.#own, this.tries > 0, this.#lp.subarray(head * COLS), Math.max(0, this.#known - head));
    for (const s of new Set([...place.said, ...(place.inside ? [place.inside] : [])])) { s.from += head; s.to += head; }
    return place;
  }
  /** `sure`: el renglón acaba de repasarse y no hace falta otra vez. */
  #decide(sure = false) {
    for (; !this.finished; sure = false) {
      const own = this.#own, known = this.#known, still = this.#still && this.#quiet >= PAUSE, long = this.#still && this.#quiet >= REST;
      let place = this.#place();
      // Una lectura confirmada no se olvida porque una palabra salga muy rara y el camino se pierda
      if (this.#sure && place.done < 3 && !place.again && this.#voiced(this.#sure.said.at(-1)!.to, known) < 75) place = this.#sure;
      const mine = place.said.filter((s) => s.word < own), last = mine.at(-1), after = place.said[mine.length] ?? place.inside;
      const said = new Set(mine.map((s) => s.word)), left = this.#words.slice(0, own).flatMap((w, i) => (this.#good.has(w.at) ? [] : [i])), rest = left.filter((i) => !said.has(i));
      const end = place.said.at(-1)?.to ?? this.#head, stray = this.#stray(end);

      // Dijo lo que faltaba, y calló, siguió con otra cosa o ya va por el renglón siguiente
      const all = (this.tries ? !rest.length : place.done >= own) && (place.done > own || (last !== undefined && (still || known - last.to >= PAUSE)));
      // Calló y quedó voz sin encajar que dura lo que faltaba: lo dijo, aunque de un modo irreconocible
      const length = 4 * rest.reduce((s, i) => s + soundsOf(this.#words[i].word.ipa).length, 0), lost = !all && long && place.done <= own && stray.frames > length * 0.4 && stray.frames < length * 2 + 8;
      // Una o dos palabras en medio de otra voz no prueban nada: quien repite lo que le falta lo dice solo
      const used = mine.reduce((s, x) => s + x.to - x.from, 0), chance = all && (this.tries > 0 || mine.length < 4) && this.#voiced((mine[0]?.from ?? this.#head) - 25, after?.from ?? last!.to + 25) - used > 12 + used / 2;
      if (chance || (!all && !lost && (stray.frames > (last ? 500 : 150) || known - this.#head > 1500 || (long && !last && stray.frames > 30)))) {
        if (long) this.hint ??= "otra cosa";
        this.#cut(chance && end > this.#head ? end : chance || long ? known : known - 50);
        this.#forget();
        if (chance) continue;
        break;
      }

      const from = Math.max(this.#head, (mine[0]?.from ?? stray.from) - LEAD), to = Math.min(known, after?.from ?? (last && !lost ? last.to + LEAD : known));
      if (to <= from) break;
      // La primera vez cuenta el renglón entero; después, lo que haya dicho y lo que faltaba
      const which = this.#words.slice(0, all || lost ? own : (last?.word ?? -1) + 1).flatMap((_, i) => (!this.tries || left.includes(i) || said.has(i) ? [i] : []));
      const score = scoreSpeech({ logits: this.#lp.subarray(from * COLS, to * COLS), frames: to - from, vocab, secondsPerFrame, words: which.map((i) => this.#words[i].word) });
      const bad = score.words.filter((w) => left.includes(which[w.index]) && wrong(w, this.#words[which[w.index]].word));
      // Unas palabras sueltas se parecen a cualquier cosa. No se encienden si están dispersas entre otra voz o casi todas suenan mal, y una o dos se apagan si lo que sigue no es de aquí
      const alien = score.problem || (place.done < 3 && stray.frames >= 50) || (last !== undefined && this.#voiced(mine[0].from, last.to) > used * 2) || score.words.filter((w) => w.verdict === "bien").length * 2 < score.words.length;
      if (alien) { if (stray.frames >= 50) this.#forget(); }
      else if (place.done !== 1 || place.inside || this.#quiet >= HUSH) this.#point(place, said);
      if (!alien && !this.tries && last && place.done > 2 && bad.length * 3 < which.length) this.#sure = place;

      this.#doubt = score.problem ? Infinity : Math.min(Infinity, ...bad.map((w) => from + Math.round(w.end / secondsPerFrame) - 1).filter((t) => t > this.#firm));
      if (!all && !lost) break;
      if (!sure && (score.problem || this.#doubt < Infinity)) { // antes de decir que algo está mal, se repasa
        if (score.problem) this.#doubt = 0;
        this.checking = true;
        break;
      }
      if (lost && last && this.tries && !bad.length && !score.problem) { this.#cut(known); this.#forget(); break; } // dijo otras y no la que faltaba: eso no la aprueba
      this.#judge(score, which, bad.map((w) => which[w.index]), from, to, lost);
      this.#cut(score.problem || still ? known : (after?.from ?? last!.to));
    }
  }
  #judge(score: SpeechScore, which: number[], bad: number[], from: number, to: number, lost: boolean) {
    if (score.problem) {
      // Al repetir una sola palabra no hay más con qué comparar: si dura lo que ella, lo intentó, y vale lo que ya se le dijo
      if (this.tries && lost && score.problem !== "ruido") this.tries++;
      else this.hint = score.problem === "ruido" ? "ruido" : "otra cosa";
      this.#restart();
      return;
    }
    this.hint = null;
    for (const w of score.words) if (!bad.includes(which[w.index])) this.#good.add(this.#words[which[w.index]].at);
    if (!bad.length) {
      this.passed = { ...this.passed, [this.line]: { tries: this.tries } };
      this.#next();
      return;
    }
    this.tries++;
    const x = this.#pcm.slice(from * HOP, to * HOP), gain = Math.min(30, 0.9 / x.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-6));
    this.heard = { samples: x.map((v) => v * gain), at: new Map() };
    const weight = (w: WordScore) => (w.verdict === "omitida" ? 9 : w.sounds.reduce((s, x) => s + { mal: 1, regular: 0.3, bien: 0 }[x.verdict], 0));
    this.misses = score.words.filter((w) => bad.includes(which[w.index])).sort((a, b) => weight(b) - weight(a)).map((w): Miss => {
      const { word, at } = this.#words[which[w.index]];
      this.heard.at.set(at, [w.start, w.end]);
      return { word: at, text: word.text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""), say: word.say, ...(w.verdict === "omitida" ? { missing: true as const } : asHeard(w, word)) };
    });
    this.#restart();
  }
  /** Lleva las marcas a donde va la voz. Solo retrocede si está leyendo otra vez desde antes, no por repetir una palabra. */
  #point({ done, inside, again }: Place, said: Set<number>) {
    if (done > this.#shown || again > 1) this.#shown = done;
    if (done > 1) this.hint = null;
    const now = inside && done >= this.#shown ? done : this.#shown || -1;
    this.marks = this.#lines[this.line].map((w, at): Mark => {
      const i = this.#words.findIndex((x, k) => x.at === at && k < this.#own);
      if (i < 0 || this.#good.has(at)) return "good";
      if (this.tries) return said.has(i) ? "said" : inside && i === now ? "now" : "bad";
      return i < this.#shown ? "said" : i === now ? "now" : "later";
    });
  }
  /** Apaga lo encendido. */
  #forget() {
    this.#shown = 0;
    this.#point(NOTHING, new Set());
  }
  /** Cuadros con voz, según el modelo. */
  #voiced(from: number, to: number) {
    let n = 0;
    for (let t = Math.max(0, from); t < Math.min(to, this.#known); t++) if (this.#lp[t * COLS] < -1) n++;
    return n;
  }
  /** Voz que no encaja con nada desde ese cuadro. Si es mucha, está diciendo otra cosa o hay ruido. */
  #stray(from: number) {
    let frames = 0, first = this.#known, doubt = 0;
    for (let t = from; t < this.#known; t++) {
      const lp = this.#lp.subarray(t * COLS, (t + 1) * COLS);
      if (lp[0] > -1) continue;
      if (!frames++) first = t;
      doubt -= lp.reduce((a, b) => Math.max(a, b));
    }
    if (frames >= 100) this.hint = doubt / frames > (LIMITS.clear + LIMITS.noisy) / 2 ? "ruido" : "otra cosa";
    return { frames, from: first };
  }

  // ---------- Cambios de renglón ----------
  /** Suelta lo ya usado: lo que cuenta empieza en `at`. Queda un poco de antes, para que el modelo tenga contexto. */
  #cut(at: number) {
    const from = Math.max(0, at - LEAD);
    this.#pcm.copyWithin(0, from * HOP);
    this.#lp.copyWithin(0, from * COLS);
    this.#voice.splice(0, from);
    this.#gone += from;
    this.#sure = undefined;
    this.#known = Math.max(0, this.#known - from);
    this.#head = at - from;
    this.#firm = 0;
  }
  /** Prepara el renglón para un intento. */
  #restart() {
    const spoken = (words: SaidWord[] = []) => words.flatMap((word, at) => (soundsOf(word.ipa).length ? [{ word, at }] : []));
    const mine = spoken(this.#lines[this.line]), ahead = this.#lines.slice(this.line + 1, this.line + 5).flatMap(spoken).slice(0, 4);
    this.#own = mine.length;
    this.#words = [...mine, ...ahead];
    this.#units = unitsOf(this.#words.map((w) => w.word), vocab);
    this.#cost = this.#words.map(({ word }) => LIMITS.skip + soundsOf(word.ipa).length);
    this.#doubt = Infinity;
    this.#sure = undefined;
    this.checking = false;
    this.#forget();
  }
  /** Da por visto el renglón. Lo que ya venga diciendo del siguiente cuenta. */
  skip() {
    if (this.finished) return;
    this.passed = { ...this.passed, [this.line]: { tries: this.tries, skipped: true } };
    this.#next();
  }
  /** Empieza desde ese renglón: lo oído hasta ahora no cuenta. */
  jump(line: number) {
    this.#cut(this.#voice.length);
    this.line = line - 1;
    this.#next();
  }
  #next() {
    this.tries = 0;
    this.misses = [];
    this.hint = null;
    this.#good.clear();
    // Un renglón sin nada que decir (un guion) ya está dicho
    while (++this.line < this.#lines.length && !this.#lines[this.line].some((w) => soundsOf(w.ipa).length)) this.passed = { ...this.passed, [this.line]: { tries: 0 } };
    this.finished = this.line >= this.#lines.length;
    if (this.finished) this.line = Math.max(0, this.#lines.length - 1);
    else this.#restart();
  }
}

const NOTHING: Place = { done: 0, said: [], again: 0 };

/** A qué se pareció, si no se pareció a la palabra. */
const otherwise = (w: WordScore) => w.tip?.match(/sonó a algo como «(.+)»/)?.[1];
/**
 * Lo que detiene la lectura: una palabra mal dicha, otra en su lugar o una que falta. Lo «regular» pasa: marcar de más desanima.
 * Que no se oyera una de un solo sonido («I», «a») no prueba nada: hablando de corrido, hasta un nativo se la come.
 */
const wrong = (w: WordScore, { ipa }: SaidWord) => w.verdict === "mal" || otherwise(w) !== undefined || (w.verdict === "omitida" && soundsOf(ipa).length > 1);

const grow = (x: Float32Array) => { const more = new Float32Array(x.length * 2); more.set(x); return more; };

/** Lo que se oyó puede ser un sonido del español, que en la tabla del inglés se escribiría de otra manera. */
const SPANISH: Record<string, string> = { a: "a", e: "e", i: "i", o: "o", u: "u", r: "rr", x: "j", "ɔː": "o", "ɛs": "es·", "ɪd": "·id" };
/** Cómo sonó, con las sílabas de la palabra: «es·to·ri». Si escrito queda igual que lo esperado, no se pone. */
function asHeard(w: WordScore, { ipa }: SaidWord): Pick<Miss, "heard" | "tip"> {
  const { sounds, tip } = w, other = otherwise(w);
  if (other) return { heard: other.toLowerCase().replaceAll("-", "·") };
  const said = sounds.map((s) => (s.heard === undefined ? s.es : (SPANISH[s.heard] ?? soundsOf(s.heard).map((x) => x.es).join("")))), syllables = syllablesOf(ipa).map((s) => s.pieces.length);
  if (!sounds.length || said.join("") === sounds.map((s) => s.es).join("")) return { ...(tip && { tip }) };
  let n = 0;
  const heard = (syllables.reduce((a, b) => a + b, 0) === said.length ? syllables.map((k) => said.slice(n, (n += k)).join("")) : [said.join("")]).filter(Boolean).join("·");
  return { ...(heard && { heard }), ...(tip && { tip }) };
}
