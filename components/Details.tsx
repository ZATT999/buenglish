"use client";
import { Fragment, useMemo, type ReactNode } from "react";
import { posEs } from "@/lib/labels";
import { respell } from "@/lib/pronunciation";
import { hardest, syllablesOf } from "@/lib/sounds";
import { buildTips } from "@/lib/tips";
import type { Phrase, Sense, WordData } from "@/lib/types";
import type { AiState } from "@/lib/use-ai";
import { useGet } from "@/lib/use-get";
import { folds } from "@/lib/device";
import { En, More, WordLink } from "./bits";
import { Fold } from "./Fold";
import { Forms } from "./Forms";
import { useSound } from "./Head";
import { Said } from "./Said";
import { labelsOf, Pair } from "./Uses";
import { VoiceNote } from "./Voice";

type Props = { data: WordData; ai: AiState; mark: RegExp };

/** Un renglón de la ficha que recuerda, para todas las palabras, si la persona lo prefiere abierto. */
export function Section({ id, title, side, onOpen, children }: { id: string; title: string; side: ReactNode; onOpen?: () => void; children: ReactNode }) {
  const open = folds.use();
  const now = open[id] ?? id === "frases";
  return <Fold title={title} side={<span className="peek">{side}</span>} open={now} onToggle={(o) => { if (o) onOpen?.(); if (o !== now) folds.set({ ...folds.get(), [id]: o }); }}>{children}</Fold>;
}
const Row = ({ title, children }: { title: string; children: ReactNode }) => <div className="cols plain"><span>{title}</span><span className="side">{children}</span></div>;
const list = (words: string[]) => words.map((w, i) => <Fragment key={w}>{i > 0 && ", "}<WordLink w={w} /></Fragment>);

/** Las categorías y sus significados en español, lo primero después de la cabecera. */
export function Spanish({ data }: { data: WordData }) {
  const groups = data.spanish.filter((e) => !(data.lemma && /^forma /i.test(e.pos)));
  if (!groups.length) return null;
  return (
    <section className="part" aria-label="Significados en español">
      {groups.map((e, k) => (
        <div key={k} className="cols plain">
          <h2 className="label">{e.pos[0].toUpperCase() + e.pos.slice(1)}</h2>
          <ul className="means">{e.senses.slice(0, 8).map((s, i) => <li key={i} className="es">{s.text.replace(/\.$/, "")}{s.labels.length > 0 && <small> {s.labels.join(", ")}</small>}</li>)}</ul>
        </div>
      ))}
    </section>
  );
}

/** Todo lo demás, en renglones que dicen qué traen y se abren en su sitio. */
export function Everything({ data, ai, mark }: Props) {
  const { ipa, spoken } = useSound(data), sound = ipa ?? spoken?.map((w) => w.ipa).filter(Boolean).join(" ");
  const same = (pick: "synonyms" | "antonyms") => [...new Set(data.entries.flatMap((e) => e[pick]))].filter((w) => w !== data.word).slice(0, 8);
  // En una palabra con decenas de sentidos, un sinónimo suelto no se sabe de cuál es
  const clear = count(data.entries.flatMap((e) => e.senses)) <= 20;
  const alike = clear ? same("synonyms") : [], against = clear ? same("antonyms") : [];
  return (
    <section className="part" aria-label="Más sobre la palabra">
      {sound && <Sounds ipa={sound} />}
      <Phrases data={data} ai={ai} mark={mark} />
      <Tips data={data} ai={ai} mark={mark} />
      <Forms data={data} />
      {alike.length > 0 && <Row title="Se parecen">{list(alike)}</Row>}
      {against.length > 0 && <Row title="Lo contrario">{list(against)}</Row>}
      <English data={data} mark={mark} />
    </section>
  );
}

function Sounds({ ipa }: { ipa: string }) {
  const syllables = useMemo(() => syllablesOf(ipa), [ipa]);
  const all = syllables.flatMap((s) => s.pieces);
  if (!all.length) return null;
  const hard = all[hardest(all)];
  return (
    <Section id="sonidos" title="Sonidos" side={<>Cuida la <b>{hard.text}</b>. {hard.hint}</>}>
      <ul className="sounds">
        {syllables.flatMap((s, k) => s.pieces.map((p, i) => (
          <li key={`${k}-${i}`}>{s.strong ? <b>{p.text}</b> : <span className="ui">{p.text}</span>}<span className="ipa" lang="en-fonipa">{p.ipa}</span><span className="ui">{p.hint}</span></li>
        )))}
      </ul>
      {respell(ipa).includes("-") && <p className="label">La sílaba que brilla es la que se dice con más fuerza.</p>}
      <VoiceNote />
    </Section>
  );
}

function Phrases({ data, ai, mark }: Props) {
  const { data: got } = useGet<Phrase[]>(data.expressions.length ? `/api/phrases?w=${encodeURIComponent(data.word)}` : undefined);
  const fromAi = ai.view?.phrases ?? [];
  const has = new Set(fromAi.map((p) => p.en.toLowerCase()));
  const known = (Array.isArray(got) ? got : []).filter((p) => !has.has(p.en.toLowerCase()));
  known.forEach((p) => has.add(p.en.toLowerCase()));
  const others = data.expressions.filter((e) => !has.has(e.toLowerCase())).slice(0, 14);
  const all: { en: string; es: string; note?: string }[] = [...fromAi.map((p) => ({ en: p.en, es: p.es, note: p.note_es })), ...data.examples.slice(0, 4), ...known, ...data.examples.slice(4)];
  // Mientras la IA escribe no se enseñan: al llegar las suyas, se iría de la vista lo que se estuviera leyendo
  if (ai.phase === "writing" || (!all.length && !others.length && !data.companions.length)) return null;
  return (
    <Section id="frases" title="Frases típicas" side={[...known.map((p) => p.en), ...others, ...data.companions].slice(0, 3).join(", ")}>
      <ul className="examples"><More id="frases" items={all} max={5}>{(p) => <li key={p.en}><Pair {...p} mark={mark} /></li>}</More></ul>
      {others.length > 0 && <p className="ui run">Otras: {list(others)}</p>}
      {data.companions.length > 0 && <p className="ui run">Suele ir así: {data.companions.map((c, i) => <Fragment key={c}>{i > 0 && ", "}<En text={c} /></Fragment>)}</p>}
    </Section>
  );
}

/** Dentro de una nota en español, lo que va en inglés se ve blanco. */
function Quoted({ text, mark }: { text: string; mark: RegExp }) {
  return text.split(/(«[^»]*»|(?<=: )[^.:«»]*→[^.«»]*)/).map((t, i, all) => {
    if (i % 2 === 0) return t;
    if (!t.startsWith("«")) return <span key={i} lang="en" className="en">{t}</span>;
    const inner = t.slice(1, -1), before = all[i - 1];
    if (/^[\p{L} -]*\p{Lu}{2}[\p{L} -]*$/u.test(inner) && /[- ]/.test(inner)) return <span key={i}>«<Said say={inner} />»</span>;
    const es = /(parece a|significa|es|decir) $/.test(before) && !mark.test(inner);
    const en = !es && (/se dice $/.test(before) || mark.test(inner) || /^(to|a|the|but|for|have|since)$/.test(inner));
    return <span key={i}>«{en ? <span lang="en" className="en">{inner}</span> : es ? <span className="es">{inner}</span> : inner}»</span>;
  });
}

function Tips({ data, ai, mark }: Props) {
  const own = useMemo(() => buildTips(data), [data]);
  const v = ai.view;
  const tips = [...(v?.tips ?? []).map((t) => ({ title: t.title_es, body: t.body_es })), ...own];
  if (!tips.length && !v?.mistakes.length && !v?.confusables.length) return null;
  return (
    <Section id="consejos" title="Consejos" side={[...tips.map((t) => t.title), ...(v?.mistakes.length ? ["errores comunes"] : []), ...(v?.confusables.length ? ["con qué se confunde"] : [])].slice(0, 3).join(" · ")}>
      <dl className="tips">{tips.map((t) => <div key={t.title + t.body}><dt>{t.title}</dt><dd className="ui"><Quoted text={t.body} mark={mark} /></dd></div>)}</dl>
      {v && v.mistakes.length > 0 && (
        <>
          <h3 className="label">Errores comunes</h3>
          <ul className="tips">
            {v.mistakes.map((m, i) => (
              <li key={i}>
                <p className="ui"><span className="sr">Mal: </span><s lang="en">{m.wrong}</s></p>
                <p><span className="sr">Bien: </span><En text={m.right} /></p>
                <p className="ui"><Quoted text={m.why_es} mark={mark} /></p>
              </li>
            ))}
          </ul>
        </>
      )}
      {v && v.confusables.length > 0 && (
        <>
          <h3 className="label">Se confunde con</h3>
          <dl className="tips">{v.confusables.map((c, i) => <div key={i}><dt><WordLink w={c.word} /></dt><dd className="ui"><Quoted text={c.difference_es} mark={mark} /></dd></div>)}</dl>
        </>
      )}
    </Section>
  );
}

const count = (ss: Sense[]): number => ss.reduce((n, s) => n + (s.children.length ? count(s.children) : 1), 0);

/** Todo lo del diccionario inglés: es la referencia, no la lectura. */
function English({ data, mark }: { data: WordData; mark: RegExp }) {
  const n = count(data.entries.flatMap((e) => e.senses));
  if (!n) return null;
  return (
    <Fold id="en inglés" title="En inglés" side={n === 1 ? "Su definición" : `Los ${n} significados del diccionario`}>
      {data.entries.map((e, i) => (
        <section key={i} className="kind">
          <h3 className="label">{posEs(e.pos)}</h3>
          <Tree senses={e.senses} mark={mark} />
        </section>
      ))}
    </Fold>
  );
}
function Tree({ senses, mark }: { senses: Sense[]; mark: RegExp }) {
  return (
    <ol className="tree">
      {senses.map((s, i) => (
        <li key={i}>
          <p><En text={s.def} />{(s.old || s.labels.length > 0) && <small> {[labelsOf(s.labels), s.old && !/antiguo|arcaico/.test(labelsOf(s.labels)) && "ya no se usa"].filter(Boolean).join(", ")}</small>}</p>
          {s.es.length > 0 && <p className="es">{s.es.join(", ")}</p>}
          {s.examples.slice(0, 2).map((e) => <En key={e} as="p" className="quote" text={e} mark={mark} />)}
          {s.children.length > 0 && <Tree senses={s.children} mark={mark} />}
        </li>
      ))}
    </ol>
  );
}
