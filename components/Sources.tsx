const LICENSE: Record<string, string> = { Wiktionary: "CC BY-SA 4.0", Wikcionario: "CC BY-SA 4.0", Tatoeba: "CC BY 2.0 FR", "FrequencyWords (OpenSubtitles)": "CC BY-SA 4.0" };

/** De dónde salió lo que se ve, con su licencia. */
export const Sources = ({ of }: { of: { name: string; url: string }[] }) => of.length > 0 && (
  <footer className="foot">
    Fuentes: {of.map((s, i) => <span key={s.url}>{i > 0 && ", "}<a href={s.url} target="_blank" rel="noreferrer">{s.name}</a>{LICENSE[s.name] && ` (${LICENSE[s.name]})`}</span>)}.
  </footer>
);
