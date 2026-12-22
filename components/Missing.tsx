"use client";
import { fillBox } from "@/lib/box";
import { WordLink } from "./bits";
import { Icon } from "./icons";

/** `es`: lo que se buscó está en español, y lo que se le parece también. */
export const NotFound = ({ word, suggestions, es }: { word: string; suggestions: string[]; es?: boolean }) => (
  <article className="miss">
    <h1 className="big">No encontré «{word}»</h1>
    <p className="ui">Revisa cómo está escrita. Si la oíste en un video, escríbela como suena y mira las sugerencias.</p>
    <div className="acts">
      <button type="button" className="act" onClick={() => fillBox(word)}><Icon name="edit" />Corregir</button>
    </div>
    {suggestions.length > 0 && (
      <section className="part">
        <h2 className="label">Se parecen a lo que escribiste</h2>
        <ul className="near">{suggestions.map((s) => <li key={s}><WordLink w={s} es={es} /></li>)}</ul>
      </section>
    )}
  </article>
);

export function Problem({ word, error, offline, useless, retry }: { word: string; error: string; offline: boolean; useless: boolean; retry: () => void }) {
  return (
    <article className="miss">
      <h1 className="big">{offline ? "No hay conexión" : `No pude buscar «${word}»`}</h1>
      <p className="ui">{offline ? "Revisa tu internet. En cuanto vuelva, la búsqueda sigue sola." : error}</p>
      <div className="acts">{useless ? <button type="button" className="act" onClick={() => fillBox(word)}><Icon name="edit" />Corregir</button> : <button type="button" className="act" onClick={retry}><Icon name="redo" />Reintentar</button>}</div>
    </article>
  );
}
