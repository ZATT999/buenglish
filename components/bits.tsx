"use client";
import { Fragment, memo, useState, type MouseEvent, type ReactNode } from "react";
import { asSought, placeOf } from "@/lib/language";
import { go, hrefOf } from "@/lib/nav";
import { openAny } from "@/lib/open";
import { Icon } from "./icons";

export { Icon } from "./icons";

/** Con Ctrl, rueda o clic largo se comporta como cualquier enlace. */
export const follow = (open: () => void) => (e: MouseEvent) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  open();
};
/** Enlace a otra palabra o expresión, entera. `es`: es española. */
export const WordLink = ({ w, children, className, es }: { w: string; children?: ReactNode; className?: string; es?: boolean }) => (
  <a className={className ?? (es ? "es" : "wl")} href={hrefOf(w, es ? "es" : "en")} lang={es ? "es" : "en"} onClick={follow(() => go(hrefOf(w, es ? "es" : "en")))}>{children ?? w}</a>
);
/** Abre entera una frase en inglés, y no la palabra que quedó bajo el dedo. La que es larga va a «Texto», que no tiene enlace propio: es un botón. */
export function Whole({ text }: { text: string }) {
  const all = { className: "tap", "aria-label": `Abrir «${text}» completa`, title: "Abrir la frase completa", children: <Icon name="go" /> };
  return placeOf(text) === "text" ? <button type="button" {...all} onClick={() => openAny(text, true)} /> : <a {...all} href={hrefOf(text)} onClick={follow(() => openAny(text, true))} />;
}
/** «run out of» se busca entera; en «She runs a café.» interesa cada palabra. */
export const isExpression = (s: string) => !/[.?!…,]/.test(s) && s.split(" ").length <= 5;

/** En una nota en español, lo inglés citado va en blanco, como en toda la página. */
export const quoted = (s: string) => s.split(/(«[^»]+»)/).map((t, i) => (i % 2 ? <span key={i} lang="en" className="en">{t}</span> : t));

/** Entre una traducción y otra. Las de una frase son frases, y las comas ya las llevan dentro. */
export const between = (phrase: boolean) => (phrase ? " · " : ", ");

const WORDS = /(\p{L}+(?:['’-]\p{L}+)*)/u;
/** Cada palabra se puede tocar; quien escucha el clic es la página (`tapWord`), para no crear mil paradas de tabulador. */
const tappable = (s: string) => s.split(WORDS).map((t, i) => (i % 2 ? <span key={i} className="w">{t}</span> : t));
export function tapWord(e: MouseEvent) {
  const t = e.target as HTMLElement;
  if (t.className !== "w" || !getSelection()?.isCollapsed) return;
  const before = document.createRange();
  before.setStart(t.closest("[lang=en]") ?? t.parentElement!, 0);
  before.setEndBefore(t);
  go(hrefOf(asSought(t.textContent!.replace(/’/g, "'"), /(^|[.?!:"“«—-])\s*$/.test(before.toString()))));
}

/** Texto en inglés. `mark` resalta la palabra consultada y sus formas; debe traer un solo grupo. */
export const En = memo(function En({ text, mark, as: Tag = "span", className }: { text: string; mark?: RegExp; as?: "span" | "p"; className?: string }) {
  return (
    <Tag lang="en" className={className}>
      {mark ? text.split(mark).map((s, i) => (i % 2 ? <mark key={i}>{tappable(s)}</mark> : <Fragment key={i}>{tappable(s)}</Fragment>)) : tappable(text)}
    </Tag>
  );
});
export const markOf = (words: string[]) =>
  new RegExp(`(?<![\\p{L}'’-])(${[...new Set(words)].sort((a, b) => b.length - a.length).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/'/g, "['’]")).join("|")})(?![\\p{L}'’-])`, "iu");

/** Lo que la persona abrió en cada dirección. Al volver con Atrás sigue abierto, y el enlace que tocó, donde estaba. */
const opened = new Map<string, boolean>();
export const wasOpen = (id: string) => opened.get(location.search + id);
export const keepOpen = (id: string, open: boolean) => void opened.set(location.search + id, open);

/** Muestra los primeros `max`; el resto, a pedido. */
export function More<T>({ id, items, max, children }: { id: string; items: T[]; max: number; children: (item: T, i: number) => ReactNode }) {
  const [all, setAll] = useState(() => wasOpen(id) ?? false);
  const rest = items.length - max;
  const cut = rest > 1;
  return (
    <>
      {(cut && !all ? items.slice(0, max) : items).map(children)}
      {cut && (
        <li className="more">
          <button type="button" className="text" aria-expanded={all} onClick={() => { keepOpen(id, !all); setAll(!all); }}>{all ? "Ver menos" : `Ver ${rest} más`}</button>
        </li>
      )}
    </>
  );
}
