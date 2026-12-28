import Link from "next/link";
export function AdminAccessMessage() {
  return <main id="contenido" className="adm-access-message"><span className="adm-eyebrow">ESPACIO DE ADMINISTRACIÓN</span><h1>Tu negocio, en buenas manos.</h1><p>Ingresá con una cuenta autorizada para gestionar la tienda.</p><Link className="button" href="/admin/ingresar">Acceso administrativo</Link></main>;
}
