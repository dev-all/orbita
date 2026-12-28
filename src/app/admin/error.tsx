"use client";
import Link from "next/link";
export default function AdminError({ reset }: { reset: () => void }) {
  return <main id="contenido" className="adm-access-message"><h1>No pudimos cargar esta sección.</h1><p>Revisá la conexión y volvé a intentarlo. Los cambios guardados se conservan.</p><button type="button" className="button" onClick={reset}>Volver a intentar</button><Link className="text-button" href="/admin">Ir al panel de control</Link></main>;
}
