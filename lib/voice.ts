"use client";
// Cómo suena la página: grabación humana → voz natural (Kokoro, en public/workers/voice.js) → voz del dispositivo.
import { useSyncExternalStore } from "react";
import { drop, read, write } from "./device.ts";
import { splitSentences } from "./sentences.ts";

export type Accent = "us" | "uk";
export type VoiceSnapshot = {
  /** Qué sonará si no hay grabación humana. */
  engine: "natural" | "system" | "none";
  /** «ready»: la persona ya la activó. El modelo se abre al usarla, no al entrar. */
  natural: "off" | "loading" | "ready" | "error";
  /** 0..1 mientras descarga. En 1 y aún «loading»: ya bajó y se está abriendo. */
  progress: number;
  /** Clave de lo que suena. */
  playing: string | null;
  /** Clave de lo que se está preparando. */
  busy: string | null;
  /** Mensaje en español listo para mostrar. */
  error: string | null;
};
type Request = { key: string; text: string; accent?: Accent; slow?: boolean; url?: string };
/** `lang: "es"`: la voz española. `ipa`: esos sonidos, con sus signos, y no los de leer el texto suelto. `gap`: segundos hasta la siguiente. */
export type Part = { key: string; text: string; lang?: "es"; slow?: boolean; ipa?: string; gap?: number };
type Options = {
  accent?: Accent; slow?: boolean; url?: string;
  /** Avisa cuando empieza a sonar cada una */
  onPart?: (i: number) => void;
  /** Segundos de silencio al final, que también se pueden cortar */
  rest?: number;
  /** Lo que se dirá después: se prepara mientras suena esto */
  next?: Part[];
};
/** Lo que se dice de un tirón, y a cuál de las partes pedidas pertenece. */
type Breath = { text: string; of: number; as: Accent | "es"; slow: boolean; ipa?: string; gap: number };

const SLOW = 0.65;
const SAVED = "dic:voz-natural";

/** Emojis y marcas que una voz leería en voz alta: «cara sonriente», «asterisco». */
const NOISE = /[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\u{1F1E6}-\u{1F1FF}\u200D\uFE0F*_~]+/gu;
const clean = (s: string) => s.replace(NOISE, " ").replace(/ +(?=[,.;:?!](?!\d))/g, "");
const PAUSES = [/[,;:—–](?= )/g, / (?=(?:and|but|so|because|that|which|who|when|while|if|y|pero|porque|que|cuando) )/g, / /g];
/** Una frase muy larga tardaría medio minuto en empezar a sonar: se corta donde se haría una pausa. */
function breaths(s: string): string[] {
  if (s.length <= 140) return [s];
  const head = s.slice(0, 130);
  const at = PAUSES.map((re) => [...head.matchAll(re)].map((m) => m.index + 1).filter((i) => i > 40).at(-1)).find(Boolean) ?? 130;
  return [s.slice(0, at).trim(), ...breaths(s.slice(at).trim())];
}
const inBreaths = (parts: Part[], accent: Accent, slow: boolean) => parts.flatMap((p, of) =>
  (p.ipa ? [p.text] : splitSentences(clean(p.text)).flatMap(breaths)).map((text, i, all): Breath => ({ text, of, as: p.lang ?? accent, slow: p.slow ?? slow, ipa: p.ipa, gap: (i === all.length - 1 ? p.gap : undefined) ?? 0.25 })));

let snap: VoiceSnapshot = { engine: "system", natural: "off", progress: 0, playing: null, busy: null, error: null };
const server = snap;
const subs = new Set<() => void>();
/** Voces en inglés del dispositivo; undefined mientras no se sabe. */
let voices: SpeechSynthesisVoice[] | undefined, spanish: SpeechSynthesisVoice[] = [];
/** ¿El dispositivo trae voz para todo esto? */
const able = (parts: { as: Breath["as"] }[]) => (parts.length ? parts : [{ as: "us" }]).every(({ as }) => (as === "es" ? spanish : voices)?.length);
function set(p: Partial<VoiceSnapshot>) {
  snap = { ...snap, ...p };
  snap.engine = snap.natural === "ready" ? "natural" : !voices || voices.length ? "system" : "none";
  subs.forEach((f) => f());
}
const subscribe = (f: () => void) => {
  subs.add(f);
  void start();
  return () => void subs.delete(f);
};
export function useVoice(): VoiceSnapshot {
  return useSyncExternalStore(subscribe, () => snap, () => server);
}

let started: Promise<void> | undefined;
let heard: Promise<void>;
/** Al llegar: qué voces trae el dispositivo y si la persona ya había activado la natural. */
function start(): Promise<void> {
  return (started ??= (async () => {
    const synth = window.speechSynthesis as SpeechSynthesis | undefined;
    const look = () => {
      const all = synth?.getVoices() ?? [];
      voices = all.filter((v) => /^en\b/i.test(v.lang.replace("_", "-")));
      spanish = all.filter((v) => /^es\b/i.test(v.lang.replace("_", "-")));
      set({});
    };
    // La lista llega tarde (Chrome) o nunca (Brave en Linux, que además avisa con la lista vacía)
    heard = new Promise((ok) => {
      const known = () => { look(); ok(); };
      const some = () => { if (synth?.getVoices().length) known(); };
      if (synth) synth.onvoiceschanged = some;
      some();
      setTimeout(known, 1500);
    });
    // El navegador puede haber borrado el modelo para hacer espacio: sin él se ofrece otra vez, no se descarga a escondidas
    if (read(SAVED) && (await globalThis.caches?.has("voz").catch(() => false)) && snap.natural === "off") set({ natural: "ready" });
  })());
}

// ---------- Grabaciones y voz del dispositivo ----------
/** Corta lo que esté sonando. */
let halt = () => {};
let player: HTMLAudioElement | undefined;

function playClip(url: string, slow: boolean, began: () => void): Promise<void> {
  const a = (player ??= new Audio());
  if (a.src === url && !a.error) a.currentTime = 0;
  else {
    a.crossOrigin = "anonymous"; // Wikimedia lo permite, y así también suena si la página se aísla (COEP)
    a.src = url;
  }
  a.defaultPlaybackRate = a.playbackRate = slow ? SLOW : 1; // <audio> conserva el tono al cambiar la velocidad
  return new Promise<void>((ok, no) => {
    const late = setTimeout(() => no(new Error("la grabación no llega")), 6000);
    halt = () => { a.pause(); ok(); };
    a.onplaying = () => { clearTimeout(late); began(); };
    a.onended = () => ok();
    a.onerror = () => no(new Error("la grabación no carga"));
    a.play().catch(no);
  }).catch((e) => {
    a.pause();
    throw e;
  });
}

// macOS lista primero voces de broma («Albert», «Bells»): solo se elige por nombre entre las buenas; si no hay, decide el sistema.
const GOOD = /natural|neural|premium|enhanced|google|samantha|ava|daniel|serena|aria|jenny|sonia|zira|hazel|paulina|m[oó]nica|sabina|salom[eé]/i;
/** En español, primero una voz de América Latina. */
const HOME = { us: /^en-US/i, uk: /^en-GB/i, es: /^es-(?!ES)/i };
let uttered: SpeechSynthesisUtterance | undefined; // sin una referencia viva, Chrome pierde el aviso de que terminó
/** Frase por frase: de corrido, Chrome se calla a los 15 segundos. */
async function playSystem(parts: Breath[], live: () => boolean, began: (of: number) => void): Promise<void> {
  for (const part of parts) {
    if (!live()) return;
    const all = part.as === "es" ? spanish : voices!, own = all.filter((v) => HOME[part.as].test(v.lang.replace("_", "-")));
    const chosen = (own.length ? own : all).find((v) => GOOD.test(v.name)) ?? (own.length ? null : all[0]);
    const u = (uttered = new SpeechSynthesisUtterance(part.text));
    u.voice = chosen;
    u.lang = chosen?.lang ?? own[0].lang.replace("_", "-");
    u.rate = part.slow ? SLOW : 1;
    await new Promise<void>((ok, no) => {
      const mute = setTimeout(() => { speechSynthesis.cancel(); no(new Error("no responde")); }, 5000);
      halt = () => { clearTimeout(mute); speechSynthesis.cancel(); ok(); };
      u.onstart = () => { clearTimeout(mute); began(part.of); };
      u.onend = () => ok();
      u.onerror = (e) => { clearTimeout(mute); no(new Error(e.error)); };
      speechSynthesis.speak(u);
    });
  }
}

// ---------- Voz natural ----------
const RATE = 24000;
/** Abierto, el modelo ocupa unos 400 MB. Sin uso se suelta, y vuelve de la caché en un par de segundos. */
const IDLE = 5 * 60_000;
type Pcm = Float32Array<ArrayBuffer>;
type Reply = { progress?: number; ready?: true; saved?: boolean; pcm?: Pcm; error?: string };
const NO_SPANISH = "No se pudo descargar la voz en español. Revisa tu conexión y vuelve a intentarlo.";
let opened: Promise<Worker> | undefined;
let close = (_why?: Error) => {};
let saved = true;
let idle: ReturnType<typeof setTimeout> | undefined;
/** Lo que se está generando. De a uno: el modelo no admite más. */
let job: { id: string; long: boolean; pcm: Promise<Pcm>; ok(pcm: Pcm): void; no(e: Error): void } | undefined;

/** Abre el modelo. Solo lo descarga si la persona lo pidió (`online`). */
function open(online = false): Promise<Worker> {
  return (opened ??= new Promise<Worker>((ok, no) => {
    const worker = new Worker("/workers/voice.js", { type: "module" });
    let ready = false;
    close = (why = new Error("cerrada")) => {
      worker.terminate();
      clearTimeout(idle);
      opened = undefined;
      no(why);
      job?.no(why);
      job = undefined;
    };
    const lost = (why: string) => {
      close(new Error(why));
      if (!ready) failed(why); // si falla con una frase, la siguiente lo vuelve a abrir
    };
    worker.onerror = (e) => lost(e.message || "red");
    worker.onmessage = ({ data }: { data: Reply }) => {
      if (data.progress !== undefined) { if (snap.natural === "loading") set({ progress: data.progress }); }
      else if (data.ready) { ready = true; saved = data.saved!; ok(worker); rest(); }
      else if (data.pcm) { job?.ok(data.pcm); job = undefined; rest(); }
      // Ya abierto, lo único que se baja es la voz española: si no llega, las demás siguen sirviendo
      else if (ready && data.error === "red") { job?.no(new Error(NO_SPANISH)); job = undefined; rest(); }
      else lost(data.error!);
    };
    worker.postMessage({ online });
  }));
}
function rest() {
  clearTimeout(idle);
  // Sin conexión, o si no quedó guardado, no se suelta: quizá no se pueda volver a abrir
  idle = setTimeout(() => (navigator.onLine && saved ? close() : rest()), IDLE);
}
function failed(why: string) {
  if (why === "falta") {
    drop(SAVED);
    set({ natural: "off" });
    return;
  }
  console.error("Voz natural:", why);
  set({
    natural: "error",
    error:
      why !== "red" ? "La voz natural no pudo abrirse en este navegador. Cierra otras pestañas para liberar memoria y vuelve a intentarlo."
      : navigator.onLine ? "Se cortó la descarga de la voz natural. Vuelve a intentarlo: sigue donde iba."
      : "No hay conexión para descargar la voz natural. Vuelve a intentarlo cuando tengas internet.",
  });
}

const made = new Map<string, Pcm>(); // lo ya generado, de lo más viejo a lo más reciente
function keep(id: string, pcm: Pcm): Pcm {
  made.delete(id);
  made.set(id, pcm);
  let room = 300 * RATE; // cinco minutos de audio: unos 29 MB
  for (const [old, p] of [...made].reverse()) if ((room -= p.length) < 0) made.delete(old);
  return pcm;
}

/** Los sonidos de una frase: los mismos que se ven escritos y con los que se califica a la persona. Con los signos que dan la entonación. */
async function sounds({ text, as: accent, ipa }: Breath): Promise<string> {
  if (ipa) return ipa;
  if (accent === "es") return (await import("./say-es.ts")).sayEs(text);
  const { sayText } = await import("./say.ts");
  const said = (await sayText(text, accent)).flatMap(({ words }) => words.map(({ text, ipa }, i) => {
    const sign = text.match(/[,.;:?!…—–-]+(?=[^\p{L}\p{N}]*$)/u)?.[0] ?? "";
    return ipa + (sign === "." && i < words.length - 1 ? "" : sign); // el punto de «Mr. Smith» no es una pausa
  }));
  return said.some((s) => /\p{L}/u.test(s)) ? said.join(" ") : "";
}

/** Genera una frase, o la recuerda. Devuelve undefined si no hay nada que decir o la persona ya pasó a otra cosa. `soon`: es para después. */
async function make(part: Breath, live: () => boolean, soon = false): Promise<Pcm | undefined> {
  const { as: accent, slow } = part, id = `${accent}${slow ? " lento" : ""}: ${part.ipa ?? part.text}`;
  for (;;) {
    const known = made.get(id);
    if (known) return keep(id, known);
    const [worker, ipa] = await Promise.all([open(), sounds(part)]);
    if (!live() || !ipa) return;
    if (!job) {
      clearTimeout(idle);
      let ok!: (pcm: Pcm) => void, no!: (e: Error) => void;
      const pcm = new Promise<Pcm>((yes, fail) => { ok = yes; no = fail; });
      job = { id, long: !soon && part.text.length > 60, pcm, ok, no };
      worker.postMessage({ ipa, accent, slow });
      return keep(id, await pcm);
    }
    // Una frase larga que ya no interesa tarda más en terminar que el modelo en volver a abrirse
    if (job.id !== id && job.long) close();
    else await job.pcm.catch(() => {});
  }
}

let ctx: AudioContext | undefined;
/** El permiso para sonar caduca a los pocos segundos y preparar una frase puede tardar más: el audio se abre dentro del toque. */
function unlock() {
  ctx ??= new AudioContext({ sampleRate: RATE });
  if (ctx.state !== "running") ctx.resume().catch(() => {});
}
/** Suena en cuanto está la primera frase; las demás, y lo que se dirá después, se preparan mientras tanto. */
async function playNatural(parts: Breath[], next: Breath[], live: () => boolean, began: (of: number) => void): Promise<void> {
  const nodes: AudioBufferSourceNode[] = [], volume = new GainNode(ctx!);
  volume.connect(ctx!.destination);
  const cut = new Promise<undefined>((ok) => {
    halt = () => {
      ok(undefined);
      volume.gain.setTargetAtTime(0, ctx!.currentTime, 0.008); // cortar de golpe suena a chasquido
      nodes.forEach((n) => n.stop(ctx!.currentTime + 0.05));
    };
  });
  let at = 0, ended: Promise<unknown> | undefined;
  for (const part of parts) {
    const pcm = await Promise.race([make(part, live), cut]);
    if (!live()) return;
    if (!pcm) continue;
    const buffer = new AudioBuffer({ length: pcm.length, sampleRate: RATE }), node = new AudioBufferSourceNode(ctx!, { buffer });
    buffer.copyToChannel(pcm, 0);
    node.connect(volume);
    ended = new Promise((ok) => { node.onended = ok; });
    node.start((at = Math.max(at, ctx!.currentTime)));
    // Se prepara antes de tiempo: se avisa cuando de verdad empieza a sonar
    setTimeout(began, (at - ctx!.currentTime) * 1000, part.of);
    at += buffer.duration + part.gap;
    nodes.push(node);
  }
  void (async () => { for (const part of next) if (live()) await make(part, live, true); })().catch(() => {}); // si falla, se verá al decirlo
  await Promise.race([ended, cut]);
}

/** Un silencio, que también se puede cortar. */
const hush = (seconds: number) => new Promise<void>((ok) => {
  const t = setTimeout(ok, seconds * 1000);
  halt = () => { clearTimeout(t); ok(); };
});

let turn = 0; // cada toque anula al anterior
/** Se resuelve cuando termina de sonar (true), se detiene o falla (el motivo queda en `error`). No lanza. */
async function say(parts: Part[], { accent = "us", slow = false, url, onPart, rest = 0, next = [] }: Options): Promise<boolean> {
  voice.stop();
  unlock();
  const mine = turn, live = () => mine === turn;
  const said = inBreaths(parts, accent, slow);
  let on = -1, whole = false, why = "";
  const began = (of = 0) => {
    if (!live() || of === on) return;
    on = of;
    set({ busy: null, playing: parts[of].key });
    onPart?.(of);
  };
  /** true si ya no hay que probar otra voz: terminó, se cortó a la mitad o la persona pasó a otra cosa. */
  const done = (play: Promise<void>) => play.then(async () => {
    if (rest && live()) { set({ busy: null, playing: null }); await hush(rest); }
    whole = live();
    return true;
  }, (e: Error) => {
    if (e.message === NO_SPANISH) why = NO_SPANISH;
    if (on >= 0 && live()) set({ error: why || "Se cortó el audio. Vuelve a intentarlo." });
    return on >= 0 || !live();
  });
  set({ busy: parts[0]?.key ?? null, error: null });
  try {
    if (url && (await done(playClip(url, slow, began)))) return whole;
    await start();
    if (snap.natural !== "ready") await heard;
    if (!live()) return false;
    // Sin voz en el dispositivo se espera a que termine la descarga en vez de quedarse callado
    if (snap.natural === "ready" || (snap.natural === "loading" && !able(said))) {
      if (await done(playNatural(said, inBreaths(next, accent, slow), live, began))) return whole;
      await heard;
    }
    if (able(said) && live() && (await done(playSystem(said, live, began)))) return whole;
    if (live() && !snap.error)
      set({
        error:
          why ? why
          : snap.natural === "ready" ? "No se pudo preparar el audio. Vuelve a intentarlo."
          : able(said) ? "La voz de tu dispositivo no responde. Prueba con la voz natural."
          : said.some((p) => p.as === "es") ? "Tu navegador no trae voz en español. Descarga la voz natural para oír a la guía."
          : "Tu navegador no trae voz en inglés.",
      });
    return false;
  } finally {
    if (live()) set({ busy: null, playing: null });
  }
}
export const voice = {
  speak: ({ key, text, ...options }: Request) => say([{ key, text }], options),
  /** Varias frases de corrido: mientras suena una se prepara la siguiente. */
  read: say,
  /** Lo que pasa ahora, para quien no es un componente. */
  now: () => snap,
  stop(): void {
    turn++;
    halt();
    halt = () => {};
    if (snap.busy || snap.playing || snap.error) set({ busy: null, playing: null, error: null });
  },
  /** Descarga Kokoro (92 MB, queda en caché) y lo recuerda. No lanza: si falla queda en `natural` y `error`. */
  async enableNatural(): Promise<void> {
    unlock();
    await start();
    if (snap.natural === "ready") return;
    if (snap.natural !== "loading") set({ natural: "loading", progress: 0, error: null });
    try {
      await open(true);
      if (snap.natural !== "loading") return;
      if (saved) write(SAVED, true);
      set({ natural: "ready", progress: 1, error: saved ? null : "La voz natural ya funciona, pero este navegador no dejó guardarla: la próxima vez habrá que descargarla de nuevo." });
    } catch {} // el motivo ya quedó en `error`
  },
  disableNatural(): void {
    drop(SAVED);
    set({ natural: "off", error: null });
    voice.stop();
    close();
  },
};
