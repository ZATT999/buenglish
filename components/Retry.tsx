"use client";
import { useEffect, useState } from "react";
import { Icon } from "./icons";

/** Lo que falló con la IA y cómo repetirlo. Si es la cuota del minuto, cuenta lo que falta. */
export function Retry({ error, until = 0, note = "", onRetry }: { error: string; until?: number; note?: string; onRetry: () => void }) {
  const [, tick] = useState(0);
  const left = Math.ceil((until - Date.now()) / 1000);
  const soon = left > 0 && left <= 120; // más que eso es la cuota del día: el aviso ya dice cuándo vuelve
  useEffect(() => {
    if (!soon) return;
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [soon]);
  return (
    <div>
      <p className="ui" role="alert">{soon ? error.replace(/ Intenta de nuevo en .*$/, "") : error}{note}</p>
      <button type="button" className="act" disabled={soon} onClick={onRetry}><Icon name="redo" />{soon ? `Reintentar en ${left} s` : "Reintentar"}</button>
    </div>
  );
}
