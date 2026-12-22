"use client";
/** Última red: si algo falla sin que nadie lo ataje, al menos se dice en español y con salida. */
export default function Failure() {
  return (
    <main className="page miss">
      <h1 className="big">Algo falló en la página</h1>
      <p className="ui">Lo que tenías guardado sigue ahí.</p>
      <div className="acts"><button type="button" className="act" onClick={() => location.reload()}>Cargar de nuevo</button></div>
    </main>
  );
}
