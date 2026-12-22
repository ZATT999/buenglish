"use client";
import { useEffect, useMemo, useState } from "react";
import { remember } from "@/lib/device";
import { go, useInText, useQuery } from "@/lib/nav";
import { useSessions } from "@/lib/practice";
import { openText } from "@/lib/text-store";
import type { WordData, WordResponse } from "@/lib/types";
import { useAi } from "@/lib/use-ai";
import { useGet } from "@/lib/use-get";
import { voice } from "@/lib/voice";
import { markOf, tapWord } from "./bits";
import { Box } from "./Box";
import { Everything, Spanish } from "./Details";
import { glossOf, Head, lemmaOf } from "./Head";
import { Home } from "./Home";
import { Icon } from "./icons";
import { late } from "./late";
import { NotFound, Problem } from "./Missing";
import { Uses } from "./Uses";
import { VoiceBar } from "./Voice";

const loadText = () => import("./text/TextView").then((m) => m.TextView);
const TextView = late(loadText, (retry) => (
  <section className="miss">
    <h1 className="big">No se pudo cargar esta pantalla</h1>
    <p className="ui">Revisa tu internet. Tu texto sigue guardado.</p>
    <div className="acts"><button type="button" className="act" onClick={retry}><Icon name="redo" />Reintentar</button></div>
  </section>
));
const PracticeHost = late(() => import("./practice/PracticeHost").then((m) => m.PracticeHost), (retry) => <NoPractice retry={retry} />);
/** Si «Practicar» no se descargó, se vuelve a intentar cuando la persona lo toca. */
function NoPractice({ retry }: { retry: () => void }) {
  const asked = useSessions().length;
  useEffect(() => { if (asked) retry(); }, [asked, retry]);
  return asked ? <div className="notice" data-open role="alert"><p>No se pudo cargar «Practicar». Revisa tu internet.</p><button type="button" className="act" onClick={retry}><Icon name="redo" />Reintentar</button></div> : null;
}
const NAME = "Buenglish", WHAT = "El inglés como suena, en español";
/** «Buen» + «English», cada mitad con el color de su idioma: enseña de entrada cómo se leen los colores de la página. */
const Name = () => <span translate="no" aria-label={NAME}><span className="es">buen</span>glish</span>;
const Brand = () => (
  <div className="brand">
    <h1><Name /></h1>
    <p className="ui">{WHAT[0].toLowerCase() + WHAT.slice(1)}</p>
  </div>
);

export function Dictionary() {
  const q = useQuery();
  const inText = useInText();
  const home = q === "" && !inText;
  // Al entrar, la caja aparece ya en su sitio; solo viaja al pasar de una pantalla a otra
  const [moves, setMoves] = useState(false);
  useEffect(() => { const t = setTimeout(() => setMoves(true), 300); return () => clearTimeout(t); }, []);
  // «Texto» se adelanta: así abre al instante, y también si se cae la red
  useEffect(() => { const t = setTimeout(() => void loadText().catch(() => {}), 1500); return () => clearTimeout(t); }, []);
  const { data: res, error, offline, retry } = useGet<WordResponse>(q ? `/api/word?w=${encodeURIComponent(q)}` : undefined);
  const data = res?.found ? res.data : undefined;
  // «let me know» no está como expresión: se explica como frase, sin otro toque
  const phrase = !!res && !res.found && !res.spanish && !!q && q.includes(" ");
  useEffect(() => { if (phrase) openText(q, true); }, [phrase, q]);

  // Lo que sonaba era de la pantalla anterior
  useEffect(() => () => voice.stop(), [q, inText]);
  useEffect(() => { document.title = inText ? `Texto · ${NAME}` : q ? `${q} · ${NAME}` : `${NAME} · ${WHAT}`; }, [q, inText]);
  useEffect(() => {
    if (!data) return;
    const lemma = lemmaOf(data);
    remember({ w: data.word, es: lemma ? `${lemma.relation} de ${lemma.word}` : glossOf(data).slice(0, 3).join(", ") });
  }, [data]);

  const said = !q || phrase ? "" : error ? error : !res ? `Buscando ${q}` : data ? `${data.word}: ${glossOf(data).join(", ")}` : `No encontré ${q}`;
  return (
    <div className="page" data-home={home || undefined} data-moves={moves || undefined} onClick={tapWord}>
      <header className="bar">
        <a className="home" href="/" aria-label={`${NAME}, inicio`} onClick={(e) => { if (!e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); go(""); } }}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="15.5" r="1.7" /><circle cx="12" cy="12" r="2.5" /><circle cx="19" cy="8.5" r="1.7" className="es" /></svg>
          <Name />
        </a>
        <Box home={home} />
      </header>
      <p className="sr" role="status">{said}</p>
      <main id="main" tabIndex={-1}>
        {inText ? <TextView />
          : q === null ? null
          : !q ? <><Brand /><Home /></>
          : error ? <Problem word={q} error={error} offline={offline} retry={retry} />
          : phrase ? null
          : res && !res.found ? <NotFound word={q} res={res} />
          : <article key={q}><Head word={data?.word ?? q} data={data} />{data && <Details data={data} />}</article>}
      </main>
      {!home && !inText && <Sources data={data} />}
      <VoiceBar />
      <PracticeHost />
    </div>
  );
}

function Details({ data }: { data: WordData }) {
  const ai = useAi(data.word);
  const mark = useMemo(() => markOf([data.word, ...data.entries.flatMap((e) => e.forms.map((f) => f.word))]), [data]);
  return (
    <>
      <Spanish data={data} />
      <Uses data={data} ai={ai} mark={mark} />
      <Everything data={data} ai={ai} mark={mark} />
      {ai.view && <p className="label written">Los usos y parte de los consejos los escribió una IA y pueden tener errores.</p>}
    </>
  );
}

const LICENSE: Record<string, string> = { Wiktionary: "CC BY-SA 4.0", Wikcionario: "CC BY-SA 4.0", Tatoeba: "CC BY 2.0 FR", "FrequencyWords (OpenSubtitles)": "CC BY-SA 4.0" };
function Sources({ data }: { data?: WordData }) {
  if (!data?.sources.length) return <footer className="foot" />;
  return (
    <footer className="foot">
      Fuentes: {data.sources.map((s, i) => <span key={s.url}>{i > 0 && ", "}<a href={s.url} target="_blank" rel="noreferrer">{s.name}</a>{LICENSE[s.name] && ` (${LICENSE[s.name]})`}</span>)}.
    </footer>
  );
}
