"use client";
export default function E({ reset }: { reset: () => void }) {
  return <div className="panel empty"><h2>Esta página no cargó</h2><p>Tus datos están a salvo. Intenta de nuevo; si sigue igual, revisa la conexión con la base de datos.</p><button className="btn pri" onClick={reset}>Intentar de nuevo</button></div>;
}
