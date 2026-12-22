"use client";
import { Fragment } from "react";
import { fillBox } from "@/lib/box";
import { posEs } from "@/lib/labels";
import type { WordResponse } from "@/lib/types";
import { En, WordLink } from "./bits";
import { Icon } from "./icons";
import { Say } from "./Voice";

/** «board; committee (formal)»: cada equivalencia corta es un enlace; lo demás queda como texto. */
const Equivalent = ({ text }: { text: string }) =>
  text.split(/(\([^)]*\)|[;,] ?)/).map((t, i) => {
    const w = t.trim();
    return i % 2 === 0 && /^[\p{L}'’-]+( [\p{L}'’-]+){0,2}$/u.test(w) ? <Fragment key={i}><WordLink w={w} />{t.endsWith(" ") && " "}</Fragment> : <En key={i} text={t} />;
  });

export function NotFound({ word, res }: { word: string; res: Extract<WordResponse, { found: false }> }) {
  const { spanish, suggestions } = res;
  const near = suggestions.length > 0 && (
    <section className="part">
      <h2 className="label">{spanish ? "O quizá buscabas en inglés" : "Se parecen a lo que escribiste"}</h2>
      <ul className="near">{suggestions.map((s) => <li key={s}><WordLink w={s} /></li>)}</ul>
    </section>
  );
  if (spanish)
    return (
      <article className="miss">
        <h1 className="big es">{spanish.word}</h1>
        <p className="ui">Es una palabra en español. En inglés se dice:</p>
        <ul className="examples">{spanish.meanings.map((m, i) => <li key={i} className="pair"><p className="big"><Equivalent text={m.text} /></p><Say text={m.text} /><p className="label">{posEs(m.pos)}</p></li>)}</ul>
        {near}
      </article>
    );
  return (
    <article className="miss">
      <h1 className="big">No encontré «{word}»</h1>
      <p className="ui">Revisa cómo está escrita. Si la oíste en un video, escríbela como suena y mira las sugerencias.</p>
      <div className="acts">
        <button type="button" className="act" onClick={() => fillBox(word)}><Icon name="edit" />Corregir</button>
      </div>
      {near}
    </article>
  );
}

export function Problem({ word, error, offline, retry }: { word: string; error: string; offline: boolean; retry: () => void }) {
  return (
    <article className="miss">
      <h1 className="big">{offline ? "No hay conexión" : `No pude buscar «${word}»`}</h1>
      <p className="ui">{offline ? "Revisa tu internet. En cuanto vuelva, la búsqueda sigue sola." : error}</p>
      <div className="acts"><button type="button" className="act" onClick={retry}><Icon name="redo" />Reintentar</button></div>
    </article>
  );
}
