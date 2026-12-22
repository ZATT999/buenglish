"use client";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useBox } from "@/lib/box";
import { placeOf } from "@/lib/language";
import { go, hrefOf, tidy } from "@/lib/nav";
import { openAny } from "@/lib/open";
import type { Shelf } from "@/lib/library";
import { level as chosen, readingHref, type Mode } from "@/lib/reading";
import type { Suggestion } from "@/lib/types";
import { useGet } from "@/lib/use-get";
import { Icon } from "./icons";

const WHAT = "Escribe en inglés o en español", TOPIC = "Un tema: fútbol, el espacio…";
/** Lo que ya hay escrito para leer. */
export const SHELF = "/api/reading?list=1";
export const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
/** Para comparar lo que se va escribiendo con lo sugerido: «como e» ya es el comienzo de «¿Cómo estás?». */
const bare = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f¿¡]/g, "").toLowerCase();

/** La caja para todo: decide sola si lo escrito se busca o se explica. Con `mode` se está practicando, y lo escrito es el tema del texto. */
export function Box({ home, mode }: { home: boolean; mode?: Mode }) {
  const field = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [asked, ask] = useState("");
  const [list, setList] = useState<Suggestion[]>([]);

  useBox({
    fill(t) {
      setText(t);
      const f = field.current!;
      f.focus();
      requestAnimationFrame(() => f.setSelectionRange(t.length, t.length));
    },
    send() {
      if (typed) send();
      return typed !== "";
    },
  });

  const typed = tidy(text);
  const long = !mode && placeOf(text) === "text", short = typed.length <= 40 && !long;
  useEffect(() => {
    const t = setTimeout(() => ask(short ? typed : ""), 130);
    return () => clearTimeout(t);
  }, [typed, short]);
  // Cerrada la lista no hay petición: lo que llegue tarde ya no abre nada
  const { data } = useGet<Suggestion[]>(open && asked && !mode ? `/api/suggest?s=${encodeURIComponent(asked)}` : undefined);
  const { data: shelf } = useGet<Shelf>(mode ? SHELF : undefined);
  useEffect(() => void (data && setList(data)), [data]);
  // Mientras llega la respuesta de lo último escrito, se depura la lista anterior en vez de vaciarla
  const fresh = data && asked === typed;
  const topics = () => [...new Set((shelf ?? []).flatMap((r) => [r.theme, r.topic]))].filter((t) => ` ${bare(t)}`.includes(` ${bare(typed)}`)).map((t): Suggestion => ({ w: cap(t), es: true }));
  const options = open && short && typed ? (mode ? topics() : list.filter((o) => fresh || bare(o.w).startsWith(bare(typed)))).slice(0, 7) : [];
  const shown = options.length > 0;

  const close = () => { setOpen(false); setActive(-1); };
  const send = (o?: Suggestion) => {
    const raw = text.trim();
    if (!o && !typed) return field.current?.focus();
    close();
    setText("");
    if (mode) go(readingHref({ topic: o?.w ?? typed.slice(0, 80), level: chosen.get(), n: 0 }, mode));
    else if (o) go(hrefOf(o.w, o.es ? "es" : "en"));
    else openAny(raw);
  };
  const keys = (e: KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    const step = shown ? (e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0) : 0;
    if (step) {
      e.preventDefault();
      // -1 es el texto escrito: se entra y se sale de la lista con las flechas
      const n = options.length + 1;
      setActive(((active + 1 + step + n) % n) - 1);
    } else if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send(options[active]);
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      close();
    }
  };

  useEffect(() => {
    const slash = (e: globalThis.KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || document.querySelector("dialog[open]")) return;
      e.preventDefault();
      field.current?.focus();
    };
    addEventListener("keydown", slash);
    return () => removeEventListener("keydown", slash);
  }, []);
  // En la portada se puede escribir de una vez; en celular no, porque abriría el teclado encima
  useEffect(() => {
    if (home && matchMedia("(pointer: fine)").matches) field.current?.focus({ preventScroll: true });
  }, [home, mode]);

  return (
    <form className="box" role="search" onSubmit={(e) => { e.preventDefault(); send(); }} onClick={(e) => e.target === e.currentTarget && field.current?.focus()}>
      <textarea
        ref={field} value={text} rows={1} lang={mode ? "es" : "en"} enterKeyHint="search" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={5000}
        placeholder={mode ? (home ? TOPIC : "Otro tema") : home ? WHAT : "Otra, en inglés o en español"} aria-label={mode ? "Tema del texto" : WHAT}
        role="combobox" aria-autocomplete="list" aria-expanded={shown} aria-controls="opciones" aria-activedescendant={shown && active >= 0 ? `opcion-${active}` : undefined}
        onChange={(e) => { setText(e.target.value); setOpen(true); setActive(-1); }} onKeyDown={keys} onBlur={close}
      />
      {text && <button type="button" className="tap" aria-label="Borrar" onClick={() => { setText(""); close(); field.current?.focus(); }}><Icon name="close" /></button>}
      <button type="submit" className="tap" aria-label={mode ? "Abrir un texto de ese tema" : long ? "Explicar el texto" : "Buscar"}><Icon name={mode || long ? "go" : "search"} /></button>
      <ul id="opciones" role="listbox" aria-label="Sugerencias" hidden={!shown}>
        {options.map((o, i) => (
          <li key={o.w + (o.es ? "-es" : "")} id={`opcion-${i}`} role="option" lang={o.es ? "es" : "en"} className={o.es && "es"} aria-selected={i === active} onPointerDown={(e) => e.preventDefault()} onClick={() => send(o)}>{o.w}</li>
        ))}
      </ul>
    </form>
  );
}
