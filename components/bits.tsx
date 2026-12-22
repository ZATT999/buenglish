"use client";
import { Fragment, memo, useState, type MouseEvent, type ReactNode } from "react";
import { go, hrefOf } from "@/lib/nav";

export { Icon } from "./icons";

/** Enlace a otra palabra. Con Ctrl, rueda o clic largo se comporta como cualquier enlace. */
export function WordLink({ w, children, className }: { w: string; children?: ReactNode; className?: string }) {
  const open = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    go(w);
  };
  return <a className={className ?? "wl"} href={hrefOf(w)} lang="en" onClick={open}>{children ?? w}</a>;
}

const WORDS = /(\p{L}+(?:['’-]\p{L}+)*)/u;
/** Cada palabra se puede tocar; quien escucha el clic es la página (`tapWord`), para no crear mil paradas de tabulador. */
const tappable = (s: string) => s.split(WORDS).map((t, i) => (i % 2 ? <span key={i} className="w">{t}</span> : t));
export function tapWord(e: MouseEvent) {
  const t = e.target as HTMLElement;
  if (t.className !== "w" || !getSelection()?.isCollapsed) return;
  const w = t.textContent!.replace(/’/g, "'");
  go(/^I('|$)/.test(w) ? w : w.toLowerCase());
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

/** Muestra los primeros `max`; el resto, a pedido. */
export function More<T>({ items, max, children }: { items: T[]; max: number; children: (item: T, i: number) => ReactNode }) {
  const [all, setAll] = useState(false);
  const rest = items.length - max;
  const cut = rest > 1;
  return (
    <>
      {(cut && !all ? items.slice(0, max) : items).map(children)}
      {cut && (
        <li className="more">
          <button type="button" className="text" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Ver menos" : `Ver ${rest} más`}</button>
        </li>
      )}
    </>
  );
}
