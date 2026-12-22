"use client";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { accent, sends } from "@/lib/device";
import { ear, MAX_SECONDS, useEar, type Recording } from "@/lib/ear";
import { EAR_MODEL } from "@/lib/ear-model";
import type { SpeechScore } from "@/lib/ear-score";
import { practice, useSessions, type Session } from "@/lib/practice";
import { sayText } from "@/lib/say";
import type { SaidSentence, WordResponse } from "@/lib/types";
import { useGet } from "@/lib/use-get";
import { useVoice, voice } from "@/lib/voice";
import { Icon, type IconName } from "../icons";
import { Said } from "../Said";
import { Say } from "../Voice";
import { levelsOf, Wave } from "./Wave";
import { Native } from "./Native";
import { Misses } from "./Misses";
import "./practice.css";

const MB = Math.round(EAR_MODEL.bytes / 1e6);

/** Se monta una vez. Practicar una palabra suelta desde una frase abre otra encima: al volver, el resultado de la frase sigue ahí. */
export function PracticeHost() {
  const sessions = useSessions();
  const dialog = useRef<HTMLDialogElement>(null);
  const before = useRef<Session[]>([]);
  const [body, setBody] = useState<HTMLElement>(); // fuera de la página, para poder esconderla entera
  useEffect(() => setBody(document.body), []);
  useLayoutEffect(() => {
    const d = dialog.current, was = before.current;
    if (!d) return;
    before.current = sessions;
    if (sessions.length && !d.open) d.showModal();
    if (!sessions.length && d.open) d.close();
    if (sessions.length > was.length) { scrollTo(0, 0); d.focus({ preventScroll: true }); }
    if (sessions.length < was.length) {
      const back = () => scrollTo(0, was[sessions.length].from);
      back();
      requestAnimationFrame(back); // el navegador también intenta recolocar la página al ir atrás
    }
  }, [sessions, body]);
  return body && createPortal(
    <dialog ref={dialog} className="practice" aria-label="Practicar" tabIndex={-1} onCancel={(e) => { e.preventDefault(); practice.close(); }} onClose={() => practice.close()}>
      {sessions.map((s, i) => <Practice key={i} session={s} hidden={i < sessions.length - 1} />)}
    </dialog>, body,
  );
}

function Practice({ session, hidden }: { session: Session; hidden: boolean }) {
  const { items, es, said } = session;
  const [at, setAt] = useState(session.index ?? 0);
  const step = (to: number, name: string, icon: IconName) => (
    <button type="button" className="tap" aria-label={name} disabled={!items[to]} onClick={() => { setAt(to); scrollTo(0, 0); }}><Icon name={icon} /></button>
  );
  return (
    <div className="page" hidden={hidden}>
      <header className="bar">
        <button type="button" className="act" onClick={() => practice.close()}><Icon name="back" />Volver</button>
        {items.length > 1 && <p className="steps label">{step(at - 1, "Frase anterior", "left")}<span>{at + 1} de {items.length}</span>{step(at + 1, "Frase siguiente", "right")}</p>}
      </header>
      <Item key={at} text={items[at]} es={es?.[at]} known={said} />
    </div>
  );
}

type Take = { rec: Recording; score?: SpeechScore };
const good = (s: SpeechScore) => s.words.filter((w) => w.verdict === "bien");

function Item({ text, es, known }: { text: string; es?: string; known?: SaidSentence }) {
  const mine = accent.use(), e = useEar(), v = useVoice();
  const one = !/\s/.test(text.trim()), what = one ? "palabra" : "frase";
  // De una palabra suelta se aprovechan la grabación humana y la traducción de su ficha
  const { data: found } = useGet<WordResponse>(one ? `/api/word?w=${encodeURIComponent(text.toLowerCase())}` : undefined);
  const word = found?.found ? found.data : undefined;
  const url = word?.audio.find((a) => a.accent === mine)?.url;
  const meaning = es || word?.translations.slice(0, 3).join(", ");

  const [said, setSaid] = useState(known);
  const [take, setTake] = useState<Take>();
  const [last, setLast] = useState<SpeechScore>(); // el intento anterior, para decir si mejoró
  const [stage, setStage] = useState<"idle" | "opening" | "recording" | "working">("idle");
  const [tried, setTried] = useState(false);
  const [levels, setLevels] = useState<number[]>([]);
  const allowed = sends.use();

  useEffect(() => {
    if (known) return;
    let gone = false;
    sayText(text, mine).then((all) => { if (!gone) setSaid({ text, words: all.flatMap((s) => s.words) }); }, () => {});
    return () => { gone = true; };
  }, [text, mine, known]);
  useEffect(() => {
    voice.stop(); // lo que viniera sonando de la otra pantalla
    return () => { ear.cancel(); voice.stop(); };
  }, []);

  async function record() {
    voice.stop();
    if (take?.score && !take.score.problem) setLast(take.score);
    setTake(undefined);
    setLevels([]);
    setTried(true);
    setStage("opening");
    scrollTo({ top: 0, behavior: "smooth" });
    await ear.start();
    setStage((s) => (s === "opening" ? "recording" : s));
  }
  async function judge(rec: Recording) {
    setStage("working");
    setTake({ rec });
    try {
      setTake({ rec, score: await ear.score(rec, said!) });
    } catch {} // el motivo ya quedó en `error`
    setStage("idle");
  }
  async function finish() {
    setStage("working");
    try {
      await judge(await ear.stop());
    } catch { setStage("idle"); }
  }
  // Si no se pudo abrir el micrófono, se desconectó o la página quedó oculta, `ear` ya lo soltó y dejó el motivo
  useEffect(() => { if (stage === "recording" && !e.recording) setStage("idle"); }, [stage, e.recording]);
  // El modelo baja mientras la persona habla, y solo si ya dio permiso
  useEffect(() => { if (stage === "recording" && e.recording && e.model !== "ready") void ear.prepare(); }, [stage, e.recording]); // eslint-disable-line
  useEffect(() => {
    if (stage !== "recording" || !e.recording) return;
    setLevels((l) => [...l, e.level]);
    if (e.seconds >= MAX_SECONDS) void finish();
  }, [e.seconds]); // eslint-disable-line

  // Con una frase larga en el celular, el resultado quedaría por debajo de lo que se ve
  const now = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (take?.score && now.current!.getBoundingClientRect().top > innerHeight - (innerWidth < 704 ? 260 : 120)) now.current!.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [take?.score]);

  const press = () => (stage === "recording" ? void finish() : stage === "idle" && said && void record());
  const score = take?.score, right = score && good(score).length, total = score?.words.length ?? 0;
  const [icon, name]: [IconName, string] = stage === "recording" ? ["stop", "Terminar"] : stage === "idle" ? ["mic", take ? "Otra vez" : "Grabar"] : ["busy", stage === "working" ? "Revisando" : "Abriendo el micrófono"];
  const error = tried && stage === "idle" && !score ? e.error : null;

  return (
    <main className="item" data-one={one || undefined}>
      <Phrase said={said} text={text} score={score?.problem ? undefined : score} />
      {(meaning || one) && <p className="es">{meaning ?? "\u00a0"}</p>}
      <div className="acts">
        <Say className="act" text={text} url={url} label={`Escuchar la ${what}`} onPlay={ear.cancel} disabled={stage === "recording"}>Escuchar</Say>
        <Say className="act" text={text} url={url} slow label={`Escuchar la ${what} más lento`} onPlay={ear.cancel} disabled={stage === "recording"}>Más lento</Say>
      </div>
      <p className="tell label" role="status">
        {v.natural === "loading" ? `Descargando la voz natural: ${Math.round(v.progress * 100)} %`
          : v.error && <>{v.error} {v.natural !== "ready" && <button type="button" className="link" onClick={() => void voice.enableNatural()}>Descargar la voz natural (92 MB)</button>}</>}
      </p>

      <button type="button" className="record" aria-disabled={!said || icon === "busy"} onClick={press}>
        <span className="disc" style={{ "--level": stage === "recording" ? e.level : 0 } as CSSProperties}><Icon name={icon} /></span><span className="name">{name}</span>
      </button>

      <div className="now" ref={now}>
        <p className="sr" role="status">{score && !score.problem ? told(score, said!) : stage === "recording" ? "Grabando" : ""}</p>
        {stage === "recording" || stage === "opening" ? (
          <>
            <div className="heard"><Wave levels={levels} live /><span className="time">0:{String(Math.floor(e.seconds)).padStart(2, "0")}</span></div>
            <p className="ui">{stage === "opening" ? "Si tu navegador pregunta, permite el micrófono." : `Di la ${what} y toca «Terminar».`}</p>
          </>
        ) : stage === "working" ? (
          <>
            {take && <Heard rec={take.rec} />}
            <p className="ui">{e.model === "loading" ? (e.progress < 1 ? `Descargando lo que revisa tu voz: ${Math.round(e.progress * MB)} de ${MB} MB. Es una sola vez.` : "Preparando lo que revisa tu voz…") : "Revisando tu grabación…"}</p>
          </>
        ) : error || score?.problem ? (
          <>
            <p role="alert">{error ?? WHY[score!.problem!](what)}</p>
            {take && <Heard rec={take.rec} />}
            {take && error && <button type="button" className="act" onClick={() => void judge(take.rec)}><Icon name="redo" />Revisar de nuevo esta grabación</button>}
          </>
        ) : score ? (
          <>
            <h2 className="big ui">{one ? <b>{NAMES[score.words[0].verdict]}</b> : <><b>{right}</b> de {total} palabras bien</>}</h2>
            {last && !one && <p className="ui">{change(last, score, said!)}</p>}
            {take!.rec.warning && <p className="ui">{take!.rec.warning}</p>}
            <Heard rec={take!.rec} />
            <Misses score={score} said={said!} rec={take!.rec} one={one} />
            <Native key={take!.rec.seconds} rec={take!.rec} text={text} />
            <p className="foot">Es una guía automática y prudente: cuando marca algo mal casi siempre acierta, pero se le escapan dos de cada tres errores. «Bien» quiere decir que no oyó nada seguro que corregir.</p>
          </>
        ) : (
          <div className="ui intro">
            <p>{allowed ? "Tu grabación se revisa en este equipo y, como lo permitiste, también se envía a Groq para mostrarte lo que entendería un nativo." : "Tu grabación se revisa en este equipo y no sale de él."}</p>
            {e.model !== "ready" && <p>La primera vez se descargan {MB} MB y tu navegador pedirá permiso para el micrófono.</p>}
          </div>
        )}
      </div>
    </main>
  );
}

/** La frase, con lo que suena debajo de cada palabra. La marca va bajo el sonido. */
function Phrase({ said, text, score }: { said?: SaidSentence; text: string; score?: SpeechScore }) {
  const words = said?.words ?? text.split(/\s+/).map((t) => ({ text: t, word: t, ipa: "", say: "" }));
  return (
    <h1 lang="en" style={{ "--n": text.length } as CSSProperties}>
      {words.map((w, i) => (
        <span key={i} className="wd" data-mark={score?.words.find((x) => x.index === i)?.verdict}>
          <span className="en">{w.text}</span>{" "}
          <span aria-hidden="true" className="snd">{w.say ? <Said say={w.say} ipa={w.ipa} /> : "\u00a0"}</span>
        </span>
      ))}
    </h1>
  );
}

const Heard = ({ rec }: { rec: Recording }) => {
  const [levels] = useState(() => levelsOf(rec.samples));
  return <div className="heard"><Wave levels={levels} /><Play rec={rec} name="Oír mi grabación" /></div>;
};

/** Oír la grabación propia, entera o un tramo. Mientras suena, el mismo botón detiene. */
export function Play({ rec, from = 0, to = rec.seconds, name }: { rec: Recording; from?: number; to?: number; name: string }) {
  const [on, setOn] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const press = () => {
    clearTimeout(timer.current);
    if (on) ear.cancel();
    else {
      ear.play(rec, from, to);
      timer.current = setTimeout(() => setOn(false), (to - from) * 1000);
    }
    setOn(!on);
  };
  return <button type="button" className="tap" data-state={on ? "stop" : undefined} aria-label={on ? "Detener" : name} onClick={press}><Icon name={on ? "stop" : "play"} /></button>;
}

const WHY: Record<NonNullable<SpeechScore["problem"]>, (what: string) => string> = {
  silencio: () => "No se oyó ninguna voz. Habla más cerca del micrófono.",
  ruido: () => "Hay demasiado ruido para distinguir tu voz. Acércate al micrófono o busca un sitio más callado.",
  "otra frase": (what) => `Se oyó tu voz, pero no esta ${what}. Escúchala y vuelve a grabarla.`,
};
const NAMES = { bien: "Bien", regular: "Con dudas", mal: "Mal", omitida: "No se oyó" };
const quote = (all: string[]) => all.map((w) => `«${w}»`).join(", ").replace(/, (?=[^,]*$)/, " y ");
/** El resultado con palabras, para quien no ve las marcas. */
function told(score: SpeechScore, said: SaidSentence) {
  const which = (verdict: string) => quote(score.words.filter((w) => w.verdict === verdict).map((w) => said.words[w.index].word));
  if (score.words.length === 1) return NAMES[score.words[0].verdict];
  const parts = (["mal", "regular", "omitida"] as const).flatMap((k) => (which(k) ? [`${NAMES[k]}: ${which(k)}.`] : []));
  return `${good(score).length} de ${score.words.length} palabras bien. ${parts.join(" ")}`;
}
function change(last: SpeechScore, now: SpeechScore, said: SaidSentence) {
  const was = new Set(good(last).map((w) => w.index)), better = good(now).filter((w) => !was.has(w.index)).map((w) => said.words[w.index].word || said.words[w.index].text);
  const more = good(now).length - was.size;
  const count = more === 0 ? "Igual que la vez pasada." : `${["Una", "Dos", "Tres"][Math.abs(more) - 1] ?? Math.abs(more)} ${more > 0 ? "más" : "menos"} que la vez pasada.`;
  return better.length ? `${count} Ahora sí: ${quote(better)}.` : count;
}
