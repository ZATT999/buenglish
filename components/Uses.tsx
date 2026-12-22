"use client";
import { useMemo, useState } from "react";
import { asGloss, isSaying, labelEs } from "@/lib/labels";
import type { Entry, Sense, WordData } from "@/lib/types";
import type { AiState } from "@/lib/use-ai";
import { between, En, isExpression, More, Whole, WordLink } from "./bits";
import { Fold } from "./Fold";
import { Icon } from "./icons";
import { Retry } from "./Retry";
import { Say } from "./Voice";

// Etiquetas de gramática: dicen cómo se construye, no en qué contexto se usa
const GRAMMAR = /^(in)?transitive$|^ditransitive$|^(un)?countable$|comparable$|^ergative$|^copulative$|^reflexive$|^usually$|^often$|^sometimes$|^chiefly$|^in the plural$|^attributive$|^auxiliary$|^modal$/i;
export const labelsOf = (l: string[]) => l.filter((x) => !GRAMMAR.test(x)).map(labelEs).join(", ");

type Rated = { sense: Sense; score: number; at: number };
/** Las acepciones que más ayudan a quien aprende: vigentes, con traducción y con ejemplo; y la primera de cada categoría. */
function usefulSenses(entries: Entry[]): Sense[] {
  const all: Rated[] = [];
  for (const e of entries) {
    let first = true;
    const add = (s: Sense) => {
      if (s.children.length) return s.children.forEach(add);
      if (s.old || s.formOf) return;
      all.push({ sense: s, at: all.length, score: (s.es.length ? 4 : 0) + Math.min(s.examples.length, 3) + (first ? 3 : 0) - (labelsOf(s.labels) ? 1 : 0) });
      first = false;
    };
    e.senses.forEach(add);
  }
  all.sort((a, b) => b.score - a.score || a.at - b.at);
  // Se eligen por utilidad, pero se leen en el orden del diccionario
  return [all.slice(0, FEW), all.slice(FEW, 2 * FEW)].flatMap((part) => part.sort((a, b) => a.at - b.at)).map((p) => p.sense);
}
const FEW = 6;

/** Una frase en los dos idiomas, con sus botones en el borde derecho: oírla y abrirla entera. `first`: cuál va arriba. */
export function Pair({ en, es, note, mark, first = "en" }: { en: string; es?: string; note?: string; mark?: RegExp; first?: "en" | "es" }) {
  const english = isExpression(en) ? <p><WordLink w={en}>{mark ? en.split(mark).map((s, i) => (i % 2 ? <mark key={i}>{s}</mark> : s)) : en}</WordLink></p> : <En as="p" text={en} mark={mark} />;
  const spanish = es && <p className="es">{es}</p>;
  return (
    <div className="pair">
      {first === "en" ? <>{english}{spanish}</> : <>{spanish}{english}</>}
      <span className="tools"><Say text={en} /><Whole text={en} /></span>
      {note && <p className="ui">{note}</p>}
    </div>
  );
}

/** En qué contextos se usa: los de la IA si ya se pidieron; si no, las acepciones más útiles del diccionario. */
export function Uses({ data, ai, mark }: { data: WordData; ai: AiState; mark: RegExp }) {
  const useful = useMemo(() => usefulSenses(data.entries).filter((s) => !data.lemma || s.es.length || s.examples.length), [data]);
  const v = ai.view, phrase = isSaying(data);
  if (!useful.length && !v && !ai.ready) return null;
  return (
    <section className="part" aria-labelledby="t-usos">
      <div className="title">
        <h2 id="t-usos" className="label">Según el contexto</h2>
        <AiStatus ai={ai} ask="Explicar cada uso" />
      </div>
      {ai.phase === "writing" ? <Coming /> : v ? (
        <>
          {v.contexts.length > 2 && v.overview_es && <p className="ui idea">{v.overview_es}</p>}
          {v.contexts.map((c, i) => (
            <Fold key={i} id={`uso ${i}`} open={i === 0} title={<span className="es">{(phrase ? c.translations.map((t) => asGloss(t, data.word)) : c.translations).join(between(phrase)) || c.label_es}</span>} side={c.register === "neutro" ? c.label_es : `${c.label_es}, ${c.register}`}>
              <p className="ui">{c.meaning_es}</p>
              <En as="p" text={c.meaning_en} />
              <div className="examples">{c.examples.map((e) => <Pair key={e.en} {...e} mark={mark} />)}</div>
            </Fold>
          ))}
        </>
      ) : (
        <ul>
          <More id="usos" items={useful} max={FEW}>
            {(s, i) => {
              const labels = labelsOf(s.labels);
              // Sin traducción ni ámbito, la definición ocupa todo el renglón
              const title = s.es.length ? <span className="es">{s.es.slice(0, 3).join(", ")}</span> : labels ? <span className="ui">{labels}</span> : undefined;
              const def = <En text={s.def} />;
              return (
                <li key={i}>
                  {s.examples.length ? (
                    <Fold id={`acepción ${i}`} open={i === 0} title={title ?? def} side={title && def}>
                      {labels && s.es.length > 0 && <p className="label">{labels}</p>}
                      <div className="examples">{s.examples.slice(0, 3).map((e) => <Pair key={e} en={e} mark={mark} />)}</div>
                    </Fold>
                  ) : title ? <div className="cols plain"><span>{title}</span><span className="side">{def}</span></div> : <p className="plain">{def}</p>}
                </li>
              );
            }}
          </More>
        </ul>
      )}
    </section>
  );
}

type Asked = Pick<AiState, "ready" | "needsCode" | "phase" | "error" | "until" | "ask" | "stop"> & { view?: unknown };
/** Mientras la IA escribe, los renglones que vendrán ya ocupan su sitio. */
export const Coming = ({ lines = 6 }: { lines?: number }) => <ul className="coming" aria-hidden="true">{[62, 74, 55, 80, 66, 48].slice(0, lines).map((w, i) => <li key={i} style={{ "--w": `${w}%`, "--i": i } as React.CSSProperties} />)}</ul>;

/** Cómo va la explicación: escribiendo, falló, falta el código o no se ha pedido. Nada si la IA no está configurada o ya respondió. */
export function AiStatus({ ai, ask }: { ai: Asked; ask: string }) {
  const [asking, setAsking] = useState(false);
  const [draft, setDraft] = useState("");
  if (!ai.ready || ai.view) return null;
  if (ai.phase === "writing" || ai.phase === "again") return <button type="button" className="act" data-state="busy" onClick={ai.stop} aria-label="Escribiendo la explicación. Cancelar"><Icon name="busy" />Escribiendo…</button>;
  if (ai.error && !ai.needsCode) return <Retry error={ai.error} until={ai.until} onRetry={() => void ai.ask()} />;
  return (
    <>
      {ai.needsCode && asking ? (
        <form className="code" onSubmit={(e) => { e.preventDefault(); if (draft.trim()) ai.ask(draft.trim()); setDraft(""); }}>
          <input type="password" autoComplete="off" autoFocus placeholder="Código de acceso" aria-label="Código de acceso" value={draft} onChange={(e) => setDraft(e.target.value)} />
          <button type="submit" className="tap" aria-label="Enviar el código"><Icon name="go" /></button>
        </form>
      ) : <button type="button" className="act" onClick={() => (ai.needsCode ? setAsking(true) : ai.ask())}>{ask}<Icon name="go" /></button>}
      {ai.error && <p role="alert" className="ui idea">{ai.error}</p>}
    </>
  );
}
