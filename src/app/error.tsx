"use client";
export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main id="contenido" className="container empty-state">
      <h1>No pudimos cargar esta sección.</h1>
      <p>
        Volvé a intentarlo en unos momentos. Tu carrito sigue guardado.
      </p>
      <button className="button" onClick={retry}>
        Intentar de nuevo
      </button>
    </main>
  );
}
