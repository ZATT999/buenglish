"use client";
import { useEffect, useRef, useState } from "react";
import { accent as preferred } from "./device.ts";
import { voice } from "./voice.ts";

/** Lleva hasta la vista el renglón que toca. */
export function bring(id: string, block: ScrollLogicalPosition = "nearest") {
  document.getElementById(id)?.scrollIntoView({ block, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

/** Lee las frases una tras otra y dice por cuál va. La clave es la de su botón de escuchar: mientras suena, ese botón también detiene. */
export function useReader(items: { i: number; en: string }[], slow: boolean) {
  const [now, setNow] = useState<number>();
  const accent = preferred.use();
  const run = useRef(0), at = useRef(0);

  const quit = () => { run.current++; setNow(undefined); };
  const read = async (from = 0) => {
    const mine = ++run.current, list = items.slice(from);
    setNow(list[0]?.i);
    await voice.read(list.map(({ en }) => ({ key: `${accent}${slow ? "-lento" : ""}:${en}`, text: en })), {
      accent, slow,
      onPart(n) {
        at.current = from + n;
        setNow(list[n].i);
        bring(`frase-${list[n].i}`);
      },
    });
    if (mine === run.current) quit();
  };
  // Cambiar la velocidad mientras lee: sigue desde la misma frase
  const pace = useRef(slow);
  useEffect(() => {
    if (pace.current === slow) return;
    pace.current = slow;
    if (now !== undefined) void read(at.current);
  });
  useEffect(() => () => { run.current++; voice.stop(); }, []);
  return { now, read: () => void read(), quit, stop: () => { quit(); voice.stop(); } };
}
