"use client";
import type { ReactNode } from "react";
import { keepOpen, wasOpen } from "./bits";
import { Icon } from "./icons";

/** Un renglón que se abre en su sitio: todo lo largo de la página se resume así. `side` va en la segunda columna. */
export function Fold({ title, side, open, id, name, className = "", onToggle, children }: {
  title: ReactNode; side?: ReactNode; open?: boolean; /** Para recordar si quedó abierto al volver con Atrás */ id?: string; /** Con el mismo nombre, solo queda abierto uno */ name?: string; className?: string; onToggle?: (open: boolean) => void; children: ReactNode;
}) {
  return (
    <details className={`fold ${className}`} open={id === undefined ? open : (wasOpen(id) ?? open)} name={name} onToggle={(e) => { if (id !== undefined) keepOpen(id, e.currentTarget.open); onToggle?.(e.currentTarget.open); }}>
      <summary>
        {side ? <span className="cols"><span>{title}</span><span className="side">{side}</span></span> : <span>{title}</span>}
        <Icon name="down" />
      </summary>
      <div className="inside">{children}</div>
    </details>
  );
}
