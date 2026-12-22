"use client";
/** Volumen de la grabación en cada instante, 0..1, con la misma escala que el nivel del micrófono. */
export function levelsOf(x: Float32Array): number[] {
  const n = count(), size = Math.max(1, Math.floor(x.length / n));
  return Array.from({ length: n }, (_, i) => {
    const part = x.subarray(i * size, (i + 1) * size), db = 10 * Math.log10(part.reduce((s, v) => s + v * v, 0) / size + 1e-9);
    return Math.max(0, Math.min(1, (db + 50) / 40));
  });
}
const count = () => (innerWidth < 704 ? 38 : 68);

/** La voz como estrellas: cada punto es un instante y su tamaño, la fuerza. En vivo se llena de izquierda a derecha y luego avanza. */
export function Wave({ levels, live }: { levels: number[]; live?: boolean }) {
  const n = count(), shown = live ? levels.slice(-n) : levels;
  return (
    <svg className="wave" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <circle key={i} cx={`${(i / (n - 1)) * 100}%`} cy="50%" r={0.75 + 3.5 * (shown[i] ?? 0) ** 2} opacity={shown[i] === undefined ? 0.35 : 1} />
      ))}
    </svg>
  );
}
