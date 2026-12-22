"use client";
import { accent as preferred } from "@/lib/device";
import { asGloss } from "@/lib/labels";
import { asSought } from "@/lib/language";
import { respell } from "@/lib/pronunciation";
import { useSaid } from "@/lib/text-said";
import type { AiState } from "@/lib/use-ai";
import { useWord } from "@/lib/use-word";
import { WordLink } from "./bits";
import { glossOf } from "./Head";
import { Said } from "./Said";
import { Way } from "./Way";

/** Otras maneras de decir lo mismo, para no repetir siempre la misma. */
export function Others({ ai }: { ai: AiState }) {
  const list = ai.view?.others ?? [];
  const { said } = useSaid(list.map((o) => o.en));
  if (!list.length) return null;
  return (
    <section className="part" aria-labelledby="t-otras">
      <h2 id="t-otras" className="label">Otras formas de decirlo</h2>
      {list.map((o) => (
        <Way key={o.en} en={o.en} es={o.es} said={said(o.en)} when={<span className="es">{asGloss(o.es, o.en)}</span>}>{o.note_es && <p className="ui">{o.note_es}</p>}</Way>
      ))}
    </section>
  );
}

// Lo que ya sabe cualquiera que esté leyendo esto; explicarlo en cada frase estorba
const PLAIN = new Set("i you he she it we they me my your his her our the a an to of in on at and or but is are was be am do does did not no".split(" "));
/** La frase, palabra por palabra: cada una con su sonido, lo que significa y su ficha. */
export function Words({ phrase }: { phrase: string }) {
  // «I was born in May» es mayo, no «puede que»: las mayúsculas dicen qué palabra es, salvo la que solo abre la frase
  const text = (/\p{Ll}/u.test(phrase) ? phrase : phrase.toLowerCase()).replace(/’/g, "'");
  const all = [...new Set([...text.matchAll(/\p{L}+(?:['-]\p{L}+)*/gu)].map((m) => asSought(m[0], !m.index).replace(/^i(?=$|')/, "I")))];
  const useful = all.filter((w) => !PLAIN.has(w.toLowerCase()));
  const words = useful.length > 1 ? useful : all; // de «I love it», las tres: una sola fila no es «palabra por palabra»
  if (all.length < 2) return null;
  return (
    <section className="part" aria-labelledby="t-palabras">
      <h2 id="t-palabras" className="label">Palabra por palabra</h2>
      {words.map((w) => <Part key={w} word={w} />)}
    </section>
  );
}
function Part({ word }: { word: string }) {
  const accent = preferred.use();
  const { data: res } = useWord(word);
  const d = res?.found ? res.data : undefined, ipa = d && (d[accent] ?? d.us ?? d.uk);
  return (
    <div className="cols plain">
      <span className="spoken"><WordLink w={word} />{ipa && <Said say={respell(ipa)} className="how" />}</span>
      <span className="es">{d ? glossOf(d).slice(0, 3).join(", ") || (d.lemma ? `${d.lemma.relation} de ${d.lemma.word}` : "") : "\u00a0"}</span>
    </div>
  );
}
