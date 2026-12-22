"use client";
import "../text/text.css";
import "./reading.css";
import { useState } from "react";
import { accessCode } from "@/lib/device";
import { go, usePlace } from "@/lib/nav";
import { levelOf, menuHref, modeOf, useReading, type Asked, type Mode } from "@/lib/reading";
import { Icon } from "../icons";
import { Retry } from "../Retry";
import { Coming } from "../Uses";
import { Study } from "./Study";

/** El texto del tema que se pidió: el guardado, el que ya está escrito o uno nuevo. */
export function ReadingView() {
  const place = usePlace();
  if (!place?.w) return null;
  const asked = { topic: place.w, level: levelOf(place.level), n: place.n ?? 0 };
  return <Text key={JSON.stringify(asked)} asked={asked} mode={modeOf(place.mode)} />;
}

function Text({ asked, mode }: { asked: Asked; mode: Mode }) {
  const { reading, error, locked, until, retry } = useReading(asked);
  if (reading) return <Study asked={asked} reading={reading} mode={mode} />;
  return (
    <section className="reading-head">
      <h1 className="big">{error ? `Sobre «${asked.topic}»` : `Escribiendo sobre «${asked.topic}»…`}</h1>
      {!error ? <Coming /> : (
        <>
          {locked ? <Code error={error} retry={retry} /> : <Retry error={error} until={until} onRetry={retry} />}
          <button type="button" className="act" onClick={() => go(menuHref(mode))}><Icon name="back" />Otro tema</button>
        </>
      )}
    </section>
  );
}
/** Solo si la página está protegida con un código. */
function Code({ error, retry }: { error: string; retry: () => void }) {
  const [code, setCode] = useState("");
  return (
    <form className="code" onSubmit={(e) => { e.preventDefault(); if (code.trim()) { accessCode.set(code.trim()); retry(); } }}>
      <p className="ui" role="status">{error}</p>
      <input value={code} onChange={(e) => setCode(e.target.value)} type="password" autoComplete="current-password" aria-label="Código de acceso" placeholder="Código de acceso" />
      <button className="act"><Icon name="lock" />Seguir</button>
    </form>
  );
}
