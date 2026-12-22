"use client";
import { useState } from "react";
import { folds } from "@/lib/device";
import { ALSO, BE, NAMES, when } from "@/lib/forms";
import { useSaid } from "@/lib/text-said";
import type { Pair as PairData, WordData } from "@/lib/types";
import { useWord } from "@/lib/use-word";
import { quoted, WordLink } from "./bits";
import { Section } from "./Details";
import { Said } from "./Said";
import { Pair } from "./Uses";
import { Say } from "./Voice";

type Use = { name: string; when: string; example?: PairData };
type Shape = { word: string; uses: Use[] };

/** «Runs», «ran», «running»: qué es cada una, cuándo se usa y una frase real. */
export function Forms({ data }: { data: WordData }) {
  // Lo de cada forma se busca cuando la persona abre el renglón. Si lo prefiere abierto, ya: al volver con Atrás, la página tiene que medir lo mismo
  const [seen, setSeen] = useState(() => folds.get().formas === true);
  const shapes: Shape[] = data.word === "be" ? BE.map(([word, name, when]) => ({ word, uses: [{ name, when }] }))
    : (data.forms ?? []).map((f) => ({ word: f.word, uses: f.uses.map(({ kind, example }) => ({ name: NAMES[kind], when: when(kind, data.word, f.word), example })) }));
  if (!shapes.length) return null;
  return (
    <Section id="formas" title="Formas" side={shapes.map((s) => s.word).join(", ")} onOpen={() => setSeen(true)}>
      {seen && <Shapes shapes={shapes} base={data.word} />}
    </Section>
  );
}

function Shapes({ shapes, base }: { shapes: Shape[]; base: string }) {
  const { said } = useSaid(shapes.map((s) => s.word));
  return (
    <ul className="shapes">
      {shapes.map((s) => (
        <li key={s.word}>
          <div className="pair">
            <h3 className="spoken"><WordLink w={s.word} className="big" /><span className="how">{said(s.word)?.map((w, i) => <Said key={i} say={w.say} ipa={w.ipa} />)}</span></h3>
            <Say text={s.word} />
          </div>
          {s.uses.map((u) => (
            <div key={u.name} className="cols plain">
              <h4>{u.name}</h4>
              <div>
                <p className="ui">{quoted(u.when)}</p>
                {u.example && <Pair {...u.example} />}
              </div>
            </div>
          ))}
          {s.word !== base && <Own word={s.word} />}
        </li>
      ))}
    </ul>
  );
}
/** «Meeting» no solo es la forma de «meet»: también es «reunión». */
function Own({ word }: { word: string }) {
  const { data: res } = useWord(ALSO[word] ? undefined : word);
  const own = res?.found && !res.data.lemma ? res.data.translations.slice(0, 3).join(", ") : "";
  if (!ALSO[word] && !own) return null;
  return (
    <div className="cols plain">
      <h4>Además</h4>
      <p className="ui">{ALSO[word] ? quoted(ALSO[word]) : <>Es una palabra aparte: <span className="es">{own}</span>. <WordLink w={word} className="link"><span lang="es">Ver su ficha</span></WordLink></>}</p>
    </div>
  );
}
