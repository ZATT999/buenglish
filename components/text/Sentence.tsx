"use client";
import { useState, type KeyboardEvent, type ReactNode } from "react";
import { accent as preferred } from "@/lib/device";
import { go } from "@/lib/nav";
import { practice } from "@/lib/practice";
import { BATCH, explain, toggle, useText, type Explained, type Part } from "@/lib/text-store";
import { signsOf, useSaid } from "@/lib/text-said";
import type { SaidWord, WordResponse } from "@/lib/types";
import { useGet } from "@/lib/use-get";
import { voice } from "@/lib/voice";
import { En } from "../bits";
import { Icon } from "../icons";
import { Retry } from "../Retry";
import { Said } from "../Said";
import { Say } from "../Voice";

type Props = {
  i: number; line: string; x?: Explained; en?: string; spanish: boolean; words?: SaidWord[]; /** Se está leyendo */ now: boolean;
  /** Se puede pedir la explicación; sin definir mientras no se sabe */ ai?: boolean; locked: boolean; /** La primera sin explicar */ first: boolean; left: number; onPractice: () => void; onSound: () => void;
};

export function Sentence({ i, line, x, en, spanish, words, now, ai, locked, first, left, onPractice, onSound }: Props) {
  const { open, asking, queue, failed, slow } = useText();
  const { word, part } = open[i] ?? {};
  const good = x?.fix.en || en;
  const busy = [asking, ...queue].find((r) => r && i >= r.from && i < r.to);
  return (
    <li className="sentence" id={`frase-${i}`} data-now={now || undefined}>
      {en ? <Words i={i} text={en} words={words} open={word} onSound={onSound} /> : <p className="big es own">{line}</p>}
      {good && (
        <div className="side">
          <Say text={good} slow={slow} className="tap" label="Escuchar esta frase" onPlay={onSound} />
          <button type="button" className="tap" aria-label="Practicar esta frase" onClick={onPractice}><Icon name="mic" /></button>
        </div>
      )}
      {words && word !== undefined && words[word] && <WordLine key={word} w={words[word]} />}
      {x ? <Explanation x={x} part={part} onPart={(p) => toggle(i, { part: p === part ? undefined : p })} onSound={onSound} />
        : busy ? <Waiting like={line} first={i === busy.from} spanish={spanish} />
        : ai && locked ? first && <Code from={i} error={failed?.error} />
        : failed?.at === i ? <Retry error={failed.error} until={failed.until} note={spanish ? "" : " La pronunciación y la voz siguen funcionando."} onRetry={() => void explain(failed.at, failed.count)} />
        : ai ? (
          <div className="acts parts">
            {first && left > 1 && <button type="button" className="act" onClick={() => explain(i)}>Explicar las {Math.min(left, BATCH)} siguientes</button>}
            <button type="button" className="act" onClick={() => explain(i, 1)}>{spanish ? "Pasar a inglés" : first && left > 1 ? "Solo esta" : "Explicar"}</button>
          </div>
        ) : ai === false && spanish && <p className="ui">Está en español: para pasarla a inglés hace falta la IA.</p>}
    </li>
  );
}

/** Cada palabra con su sonido debajo. Con el tabulador se entra a la frase; con las flechas se va de palabra en palabra. */
function Words({ i, text, words, open, onSound }: { i: number; text: string; words?: SaidWord[]; open?: number; onSound: () => void }) {
  const { slow, script } = useText();
  const accent = preferred.use();
  const press = (w: SaidWord, n: number) => {
    onSound();
    if (open === n) return toggle(i, { word: undefined });
    toggle(i, { word: n });
    const said = w.word || w.text;
    void voice.speak({ key: `${accent}${slow ? "-lento" : ""}:${said}`, text: said, accent, slow });
  };
  const keys = (e: KeyboardEvent<HTMLElement>, w: SaidWord, n: number) => {
    const step = e.key === "ArrowRight" ? "nextElementSibling" : e.key === "ArrowLeft" ? "previousElementSibling" : undefined;
    if (step) {
      let to = e.currentTarget[step] as HTMLElement | null;
      while (to && !to.hasAttribute("tabindex")) to = to[step] as HTMLElement | null;
      to?.focus();
    } else if (e.key === "Enter" || e.key === " ") press(w, n);
    else return;
    e.preventDefault();
  };
  // Mientras se calcula, las mismas palabras con el sitio de su sonido ya guardado
  const all = words ?? text.split(/\s+/).map((t) => ({ text: t, word: "", ipa: "", say: "" }));
  const enter = open ?? all.findIndex((w) => w.say);
  let at = 0;
  return (
    <p className="big words" lang="en">
      {all.map((w, n) => {
        // «and/or» son dos palabras sin espacio entre ellas
        const from = text.indexOf(w.text, at), glued = n > 0 && from === at;
        if (from >= 0) at = from + w.text.length;
        const tap = w.say ? {
          role: "button", tabIndex: n === enter ? 0 : -1, "aria-label": w.text, "aria-expanded": open === n,
          onClick: () => { if (getSelection()?.isCollapsed) press(w, n); }, onKeyDown: (e: KeyboardEvent<HTMLElement>) => keys(e, w, n),
        } : {};
        return [
          !glued && n > 0 && " ",
          <span key={n} className="word" data-open={open === n || undefined} data-mute={!w.say || undefined} {...tap}>
            <span className="spell">{w.text}</span>
            <span className="sound" translate="no">{w.say && <span className="sign">{signsOf(w.text)[0]}</span>}{w.say ? script === "ipa" ? <Ipa ipa={w.ipa} /> : <Said say={w.say} ipa={w.ipa} /> : null}<span className="sign">{w.say ? signsOf(w.text)[1] : w.text}</span></span>
          </span>,
        ];
      })}
    </p>
  );
}

const Ipa = ({ ipa }: { ipa: string }) => <span className="said" lang="en-fonipa">{ipa.split(" ").map((s, k) => [k > 0 && " ", /ˈ/.test(s) ? <b key={k}>{s}</b> : <i key={k}>{s}</i>])}</span>;

/** Lo mínimo de una palabra, sin salir del texto. */
function WordLine({ w }: { w: SaidWord }) {
  const { script } = useText();
  const { word } = w;
  const { data, error } = useGet<WordResponse>(word ? `/api/word?w=${encodeURIComponent(word)}` : undefined);
  const found = data?.found ? data.data : undefined, es = found?.translations.slice(0, 3).join(", ") ?? "";
  return (
    <div className="word-line">
      <p className="cols">
        <span><span lang="en">{word || w.text}</span> {script === "ipa" ? <Ipa ipa={w.ipa} /> : <Said say={w.say} ipa={w.ipa} />}</span>
        <span>
          {es ? <span className="es">{es}</span> : <span className="ui">{!word ? "" : error ? "No se pudo buscar" : !data ? "Buscando…" : found?.lemma ? "" : "Sin traducción corta"}</span>}
          {found?.lemma && <span className="ui lemma">{found.lemma.relation} de <span lang="en">{found.lemma.word}</span></span>}
        </span>
      </p>
      <div className="acts">
        <button type="button" className="act" onClick={() => { voice.stop(); practice.open({ items: [word || w.text], es: [es] }); }}><Icon name="mic" />Practicar</button>
        {word && <button type="button" className="act" onClick={() => { voice.stop(); go(word); }}><Icon name="go" />Ver ficha</button>}
      </div>
    </div>
  );
}

/** Las notas también citan estas, aunque no salgan en la frase: «con «be», no con «have»». */
const GRAMMAR = "be is are was were do does did don't have had will would can could should to of in on at for with the it that";

function Explanation({ x, part, onPart, onSound }: { x: Explained; part?: Part; onPart: (p: Part) => void; onSound: () => void }) {
  const parts = ([["pieces", x.pieces.length > 1 ? "Expresiones" : "Expresión", x.pieces.length], ["others", x.others.length > 1 ? "Otras formas" : "Otra forma", x.others.length], ["grammar", "Gramática", x.grammar_es], ["connected", "De corrido", x.connected]] as const).filter(([, , has]) => has);
  const english = [GRAMMAR, x.en, x.fix.en, ...x.others.map((o) => o.en), ...x.pieces.map((p) => p.en)].join(" ").toLowerCase();
  return (
    <div className="explained">
      {x.fix.en && <div className="fix"><p className="label">Hay un error. Se dice así:</p><Line en={x.fix.en} onSound={onSound}><p className="ui"><Note of={english}>{x.fix.why_es}</Note></p></Line></div>}
      <p className="es">{x.es}</p>
      {x.meaning_es && <p className="ui"><Note of={english}>{x.meaning_es}</Note></p>}
      {parts.length > 0 && (
        <div className="acts parts">
          {parts.map(([id, name]) => <button key={id} type="button" className="act" aria-expanded={part === id} onClick={() => onPart(id)}>{name}</button>)}
        </div>
      )}
      {part && (
        <div className="inside">
          {part === "pieces" && x.pieces.map((p, k) => <Line key={k} en={p.en} onSound={onSound}><p className="es">{p.es}</p>{p.note_es && <p className="ui"><Note of={english}>{p.note_es}</Note></p>}</Line>)}
          {part === "others" && x.others.map((o, k) => <Line key={k} en={o.en} onSound={onSound}>{o.note_es && <p className="ui"><Note of={english}>{o.note_es}</Note></p>}</Line>)}
          {part === "grammar" && <p className="ui"><Note of={english}>{x.grammar_es}</Note></p>}
          {part === "connected" && <Line en={x.connected} onSound={onSound}><p className="ui">Así se oye cuando se dice rápido.</p></Line>}
        </div>
      )}
    </div>
  );
}

/** Otra frase en inglés con su sonido, y lo que se diga de ella. */
function Line({ en, onSound, children }: { en: string; onSound: () => void; children: ReactNode }) {
  const { slow, script } = useText();
  const words = useSaid([en]).said(en);
  return (
    <div className="pair">
      <En text={en} as="p" />
      <Say text={en} slow={slow} className="tap" onPlay={onSound} />
      <p className="line-said" aria-hidden="true">{words?.map((w, k) => [k > 0 && " ", w.say && (script === "ipa" ? <Ipa key={k} ipa={w.ipa} /> : <Said key={k} say={w.say} ipa={w.ipa} />)]) ?? "\u00a0"}</p>
      {children}
    </div>
  );
}

/** En una nota en español, las citas que salen de la frase van en blanco, como todo el inglés. Una letra sola es un sonido. */
function Note({ of, children }: { of: string; children: string }) {
  return children.split(/«([^»]+)»/).map((s, k) => {
    if (k % 2 === 0) return s;
    const english = s.length > 1 && s.toLowerCase().match(/[\p{L}']+/gu)?.every((w) => new RegExp(`(?<![\\p{L}'])${w}(?![\\p{L}'])`, "u").test(of));
    return <span key={k}>«{english ? <span className="en" lang="en">{s}</span> : s}»</span>;
  });
}

/** Guarda el sitio de la explicación (traducción, sentido y botones) para que lo de abajo salte lo menos posible. En español todo sale más largo. */
function Waiting({ like, first, spanish }: { like: string; first: boolean; spanish: boolean }) {
  const ghost = <p className="ghost" aria-hidden="true">{like} {like.slice(0, like.length / 3)}</p>;
  return <div className="waiting"><p className="ui" role={first ? "status" : undefined}>{spanish ? "Pasando a inglés…" : "Explicando…"}</p>{ghost}{ghost}</div>;
}

/** Solo si la página está protegida con un código. */
function Code({ from, error }: { from: number; error?: string }) {
  const [code, setCode] = useState("");
  return (
    <><p className="ui" role="status">{error ?? "La explicación pide un código de acceso."}</p>
    <form className="code" onSubmit={(e) => { e.preventDefault(); if (code.trim()) void explain(from, BATCH, code.trim()); }}>
      <input value={code} onChange={(e) => setCode(e.target.value)} type="password" autoComplete="current-password" aria-label="Código de acceso" placeholder="Código de acceso" />
      <button className="act"><Icon name="lock" />Explicar</button>
    </form></>
  );
}
