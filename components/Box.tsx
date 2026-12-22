"use client";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useFill } from "@/lib/box";
import { go, tidy } from "@/lib/nav";
import { openText } from "@/lib/text-store";
import { useGet } from "@/lib/use-get";
import { Icon } from "./icons";

const WHAT = "Una palabra, una frase o un texto";
/** Hasta cuatro palabras sin puntuación puede ser una expresión del diccionario; lo demás es un texto para explicar. */
const isText = (s: string) => /\n|[.?!…]$|[.?!,;:…] /.test(s) || s.split(" ").length > 4;

/** La caja para todo: decide sola si lo escrito se busca o se explica. */
export function Box({ home }: { home: boolean }) {
  const field = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [asked, ask] = useState("");
  const [list, setList] = useState<string[]>([]);

  useFill((t) => {
    setText(t);
    const f = field.current!;
    f.focus();
    requestAnimationFrame(() => f.setSelectionRange(t.length, t.length));
  });

  const typed = tidy(text);
  const short = typed.length <= 40 && !isText(text.trim());
  useEffect(() => {
    const t = setTimeout(() => ask(short ? typed : ""), 130);
    return () => clearTimeout(t);
  }, [typed, short]);
  // Cerrada la lista no hay petición: lo que llegue tarde ya no abre nada
  const { data } = useGet<string[]>(open && asked ? `/api/suggest?s=${encodeURIComponent(asked)}` : undefined);
  useEffect(() => void (data && setList(data)), [data]);
  // Mientras llega la respuesta de lo último escrito, se depura la lista anterior en vez de vaciarla
  const fresh = data && asked === typed;
  const options = open && short && typed ? list.filter((w) => fresh || w.startsWith(typed.toLowerCase())).slice(0, 7) : [];
  const shown = options.length > 0;

  const close = () => { setOpen(false); setActive(-1); };
  const send = (word?: string) => {
    const raw = text.trim();
    if (!word && !typed) return field.current?.focus();
    close();
    setText("");
    if (word || !isText(raw)) go(word ?? typed);
    else openText(raw);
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
  }, [home]);

  return (
    <form className="box" role="search" onSubmit={(e) => { e.preventDefault(); send(); }} onClick={(e) => e.target === e.currentTarget && field.current?.focus()}>
      <textarea
        ref={field} value={text} rows={1} lang="en" enterKeyHint="search" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={5000}
        placeholder={home ? WHAT : "Otra palabra, frase o texto"} aria-label={WHAT}
        role="combobox" aria-autocomplete="list" aria-expanded={shown} aria-controls="opciones" aria-activedescendant={shown && active >= 0 ? `opcion-${active}` : undefined}
        onChange={(e) => { setText(e.target.value); setOpen(true); setActive(-1); }} onKeyDown={keys} onBlur={close}
      />
      {text && <button type="button" className="tap" aria-label="Borrar" onClick={() => { setText(""); close(); field.current?.focus(); }}><Icon name="close" /></button>}
      <button type="submit" className="tap" aria-label={short ? "Buscar" : "Explicar"}><Icon name={short ? "search" : "go"} /></button>
      <ul id="opciones" role="listbox" aria-label="Sugerencias" hidden={!shown}>
        {options.map((w, i) => (
          <li key={w} id={`opcion-${i}`} role="option" lang="en" aria-selected={i === active} onPointerDown={(e) => e.preventDefault()} onClick={() => send(w)}>{w}</li>
        ))}
      </ul>
    </form>
  );
}
