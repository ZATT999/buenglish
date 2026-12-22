"use client";
import { recents } from "@/lib/device";
import { forgetTexts, openText } from "@/lib/text-store";
import { WordLink } from "./bits";

const TextLink = ({ text }: { text: string }) => <a href="/?texto" onClick={(e) => { e.preventDefault(); openText(text); }}>{text}</a>;
const PHRASE = "Long story short, we made it.";

/** Debajo de la caja: lo último que buscó o, la primera vez, un ejemplo de cada cosa que se puede escribir. */
export function Home() {
  const past = recents.use();
  if (!past.length)
    return (
      <ul className="recent" aria-label="Por ejemplo">
        <li className="cols wide"><span><WordLink w="though" /></span><span className="label">una palabra</span></li>
        <li className="cols wide"><span><WordLink w="give up" /></span><span className="label">una expresión</span></li>
        <li className="cols wide"><TextLink text={PHRASE} /><span className="label">una frase</span></li>
      </ul>
    );
  return (
    <>
      <ul className="recent" aria-label="Lo último que buscaste">
        {past.slice(0, 6).map((r) => r.n
          ? <li key={r.w} className="cols wide"><TextLink text={r.w} /><span className="label">texto · {r.n} {r.n === 1 ? "frase" : "frases"}</span></li>
          : <li key={r.w} className="cols"><span><WordLink w={r.w} /></span><span className="es">{r.es}</span></li>)}
      </ul>
      <button type="button" className="act forget" onClick={() => { recents.set([]); forgetTexts(); }}>Borrar la lista</button>
    </>
  );
}
