"use client";
import { useMemo, useState } from "react";
import { labelEs } from "@/lib/labels";
import type { Entry, Sense, WordData } from "@/lib/types";
import type { AiState } from "@/lib/use-ai";
import { En, More } from "./bits";
import { Fold } from "./Fold";
import { Icon } from "./icons";
import { Retry } from "./Retry";
import { Say } from "./Voice";

// Etiquetas de gramática: dicen cómo se construye, no en qué contexto se usa
const GRAMMAR = /^(in)?transitive$|^ditransitive$|^(un)?countable$|comparable$|^ergative$|^copulative$|^reflexive$|^usually$|^often$|^sometimes$|^chiefly$|^in the plural$|^attributive$|^auxiliary$|^modal$/i;
export const labelsOf = (l: string[]) => l.filter((x) => !GRAMMAR.test(x)).map(labelEs).join(", ");

type Pick = { sense: Sense; score: number; at: number };
/** Las acepciones que más ayudan a quien aprende: vigentes, con traducción y con ejemplo; y la primera de cada categoría. */
function usefulSenses(entries: Entry[]): Sense[] {
  const all: Pick[] = [];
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

/** Inglés, su traducción debajo y el botón de escuchar en el borde derecho. */
export function Pair({ en, es, note, mark }: { en: string; es?: string; note?: string; mark?: RegExp }) {
  return (
    <div className="pair">
      <En as="p" text={en} mark={mark} />
      <Say text={en} />
      {es && <p className="es">{es}</p>}
      {note && <p className="ui">{note}</p>}
    </div>
  );
}

/** En qué contextos se usa: los de la IA si ya se pidieron; si no, las acepciones más útiles del diccionario. */
export function Uses({ data, ai, mark }: { data: WordData; ai: AiState; mark: RegExp }) {
  const useful = useMemo(() => usefulSenses(data.entries).filter((s) => !data.lemma || s.es.length || s.examples.length), [data]);
  const v = ai.view;
  if (!useful.length && !v && !ai.ready) return null;
  return (
    <section className="part" aria-labelledby="t-usos">
      <div className="title">
        <h2 id="t-usos" className="label">Según el contexto</h2>
        {ai.ready && !v && (!ai.error || ai.needsCode) && <AskAi ai={ai} />}
      </div>
      {ai.error && (ai.needsCode ? <p role="alert" className="ui idea">{ai.error}</p> : <Retry error={ai.error} until={ai.until} onRetry={() => void ai.ask()} />)}
      {ai.phase === "writing" ? (
        <ul className="coming" aria-hidden="true">{[62, 74, 55, 80, 66, 48].map((w, i) => <li key={i} style={{ "--w": `${w}%`, "--i": i } as React.CSSProperties} />)}</ul>
      ) : v ? (
        <>
          {v.contexts.length > 2 && v.overview_es && <p className="ui idea">{v.overview_es}</p>}
          {v.contexts.map((c, i) => (
            <Fold key={i} open={i === 0} title={<span className="es">{c.translations.join(", ") || c.label_es}</span>} side={c.register === "neutro" ? c.label_es : `${c.label_es}, ${c.register}`}>
              <p className="ui">{c.meaning_es}</p>
              <En as="p" text={c.meaning_en} />
              <div className="examples">{c.examples.map((e) => <Pair key={e.en} {...e} mark={mark} />)}</div>
            </Fold>
          ))}
        </>
      ) : (
        <ul>
          <More items={useful} max={FEW}>
            {(s, i) => {
              const labels = labelsOf(s.labels);
              // Sin traducción ni ámbito, la definición ocupa todo el renglón
              const title = s.es.length ? <span className="es">{s.es.slice(0, 3).join(", ")}</span> : labels ? <span className="ui">{labels}</span> : undefined;
              const def = <En text={s.def} />;
              return (
                <li key={i}>
                  {s.examples.length ? (
                    <Fold open={i === 0} title={title ?? def} side={title && def}>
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

/** Pedir la explicación. Solo se pinta si la IA está configurada. */
function AskAi({ ai }: { ai: AiState }) {
  const [asking, setAsking] = useState(false);
  const [draft, setDraft] = useState("");
  if (ai.phase === "writing") return <button type="button" className="act" data-state="busy" onClick={ai.stop} aria-label="Escribiendo la explicación. Cancelar"><Icon name="busy" />Escribiendo…</button>;
  if (asking && ai.needsCode)
    return (
      <form className="code" onSubmit={(e) => { e.preventDefault(); if (draft.trim()) ai.ask(draft.trim()); setDraft(""); }}>
        <input type="password" autoComplete="off" autoFocus placeholder="Código de acceso" aria-label="Código de acceso" value={draft} onChange={(e) => setDraft(e.target.value)} />
        <button type="submit" className="tap" aria-label="Enviar el código"><Icon name="go" /></button>
      </form>
    );
  return <button type="button" className="act" onClick={() => (ai.needsCode ? setAsking(true) : ai.ask())}>Explicar cada uso<Icon name="go" /></button>;
}
