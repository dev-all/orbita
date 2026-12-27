import Link from "next/link";
import { notFound } from "next/navigation";

export const metadata = { title: "Prueba de pago", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
export default function PaymentTestReturn() {
  if (process.env.MERCADOPAGO_ENV !== "test") notFound();
  return <main id="contenido" className="container information-page">
    <span className="eyebrow">ENTORNO DE PRUEBA</span>
    <h1>Regresaste a Órbita.</h1>
    <p>El regreso desde Mercado Pago no confirma que el pago haya sido aprobado.</p>
    <p>Volvé a la ventana de pruebas para verificar el resultado. Esta operación no genera un pedido ni reserva productos en la tienda.</p>
    <Link href="/" className="button">Volver a la tienda</Link>
  </main>;
}
