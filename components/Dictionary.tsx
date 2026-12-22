"use client";
import { useEffect, useMemo, useState } from "react";
import { remember } from "@/lib/device";
import { correct, go, hrefOf, usePlace } from "@/lib/nav";
import { useSessions } from "@/lib/practice";
import type { WordData } from "@/lib/types";
import { isSaying } from "@/lib/labels";
import { AI_STATUS, useAi } from "@/lib/use-ai";
import { useGet } from "@/lib/use-get";
import { useWord } from "@/lib/use-word";
import { voice } from "@/lib/voice";
import { modeOf } from "@/lib/reading";
import { between, follow, markOf, tapWord } from "./bits";
import { Box } from "./Box";
import { Everything, Spanish } from "./Details";
import { glossOf, Head, lemmaOf } from "./Head";
import { Home } from "./Home";
import { Icon } from "./icons";
import { late } from "./late";
import { NotFound, Problem } from "./Missing";
import { Modes } from "./Modes";
import { Others, Words } from "./PhraseParts";
import { Menu } from "./reading/Menu";
import { Sources } from "./Sources";
import { SpanishPage } from "./SpanishPage";
import { Uses } from "./Uses";
import { VoiceBar } from "./Voice";

const Down = ({ retry }: { retry: () => void }) => (
  <section className="miss">
    <h1 className="big">No se pudo cargar esta pantalla</h1>
    <p className="ui">Revisa tu internet. Lo que tenías guardado sigue ahí.</p>
    <div className="acts"><button type="button" className="act" onClick={retry}><Icon name="redo" />Reintentar</button></div>
  </section>
);
const loadText = () => import("./text/TextView").then((m) => m.TextView);
const TextView = late(loadText, (retry) => <Down retry={retry} />);
const ReadingView = late(() => import("./reading/ReadingView").then((m) => m.ReadingView), (retry) => <Down retry={retry} />);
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
  const place = usePlace(), { at, w } = place ?? { at: undefined, w: "" };
  const reading = at === "read", mode = reading ? modeOf(place!.mode) : undefined, home = at === "home" || (reading && !w), inText = at === "text", spanish = at === "es", q = at === "en" || at === "q" ? w : "";
  // Al entrar, la caja aparece ya en su sitio; solo viaja al pasar de una pantalla a otra
  const [moves, setMoves] = useState(false);
  useEffect(() => { const t = setTimeout(() => setMoves(true), 300); return () => clearTimeout(t); }, []);
  useGet(AI_STATUS); // se pregunta de una vez: la ficha ya lo sabrá cuando llegue
  // «Texto» se adelanta: así abre al instante, y también si se cae la red
  useEffect(() => { const t = setTimeout(() => void loadText().catch(() => {}), 1500); return () => clearTimeout(t); }, []);
  const { data: res, error, offline, useless, retry } = useWord(q, at === "en");
  const data = res?.found ? res.data : undefined;
  // Ya se sabe en qué idioma está lo que se escribió: la dirección lo dice, y Atrás no vuelve a preguntarlo
  const lang = at !== "q" || !res ? undefined : res.found ? "en" : res.spanish ? "es" : undefined;
  useEffect(() => { if (lang) correct(hrefOf(w, lang)); }, [lang, w]);

  // Lo que sonaba era de la pantalla anterior
  useEffect(() => () => voice.stop(), [w, inText, spanish]);
  useEffect(() => { document.title = inText ? `Texto · ${NAME}` : reading && !w ? `${mode![0].toUpperCase()}${mode!.slice(1)} · ${NAME}` : w ? `${w} · ${NAME}` : `${NAME} · ${WHAT}`; }, [w, inText, reading, mode]);
  useEffect(() => {
    if (!data || data.phrase) return; // de una frase lo recuerda su ficha, que es la que llega a saber qué significa
    const lemma = lemmaOf(data);
    remember({ w: data.word, es: lemma ? `${lemma.relation} de ${lemma.word}` : glossOf(data).slice(0, 3).join(", ") });
  }, [data]);

  const said = !q || lang === "es" ? "" : error ? error : !res ? `Buscando ${q}` : data ? `${data.word}: ${glossOf(data).join(", ")}` : `No encontré ${q}`;
  return (
    <div className="page" data-home={home || undefined} data-moves={moves || undefined} onClick={tapWord}>
      <header className="bar">
        <a className="home" href="/" aria-label={`${NAME}, inicio`} onClick={follow(() => go("/"))}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="15.5" r="1.7" /><circle cx="12" cy="12" r="2.5" /><circle cx="19" cy="8.5" r="1.7" className="es" /></svg>
          <Name />
        </a>
        <Box home={home} mode={mode} />
      </header>
      {place && <Modes place={place} />}
      <p className="sr" role="status">{said}</p>
      <main id="main" tabIndex={-1}>
        {inText ? <TextView />
          : spanish ? <SpanishPage key={w} text={w} />
          : home ? <><Brand />{mode ? <Menu mode={mode} /> : <Home />}</>
          : reading ? <ReadingView />
          : !q || lang === "es" ? null
          : error ? <Problem word={q} error={error} offline={offline} useless={useless} retry={retry} />
          : res && !res.found ? <NotFound word={q} suggestions={res.suggestions} />
          : <article key={q}>{data ? <Entry data={data} /> : <Head word={q} />}</article>}
      </main>
      <VoiceBar />
      <PracticeHost />
    </div>
  );
}

/** La misma ficha para una palabra, una expresión o una frase que no está en el diccionario. */
function Entry({ data }: { data: WordData }) {
  const ai = useAi(data.word), v = ai.view;
  const mark = useMemo(() => markOf([data.word.replace(/[.?!…]+$/, ""), ...data.entries.flatMap((e) => e.forms.map((f) => f.word))]), [data]);
  // De una frase, lo que significa lo dice la IA; mientras escribe, el renglón guarda su sitio
  const means = ai.phase === "writing" ? undefined : [...new Set(v?.contexts.flatMap((c) => c.translations.slice(0, 2)) ?? [])].slice(0, 3);
  const es = (data.translations.length ? data.translations : (means ?? [])).slice(0, 3).join(between(isSaying(data)));
  useEffect(() => { if (data.phrase) remember({ w: data.word, es }); }, [data, es]);
  return (
    <>
      <Head word={data.word} data={data} means={means} />
      <Spanish data={data} />
      <Uses data={data} ai={ai} mark={mark} />
      <Others ai={ai} />
      {isSaying(data) && <Words phrase={data.word} />}
      <Everything data={data} ai={ai} mark={mark} />
      {v && <p className="label written">Los usos y parte de los consejos los escribió una IA y pueden tener errores.</p>}
      <Sources of={data.sources} />
    </>
  );
}
