import Link from "next/link";
import { adminAccess } from "@/lib/admin-access";
import { paymentTestOrdersEnabled } from "@/lib/payment-test-order";
import { onlinePaymentsEnabled } from "@/lib/mercadopago-config";
import { initialReservationMinutes } from "@/lib/reservation-config";
import { StoreCheckout } from "@/components/store-checkout";
export const metadata = { title: "Compra de prueba", robots: { index: false, follow: false } };
export default async function PaymentTestCheckout() {
  const access = await adminAccess();
  if (access.status !== "allowed") return <main className="container information-page"><h1>Compra de prueba</h1><p>Ingresá con una cuenta administrativa autorizada.</p><Link className="button" href="/admin/ingresar">Ingresar</Link></main>;
  if (!paymentTestOrdersEnabled() || !onlinePaymentsEnabled("test") || process.env.CATALOG_SOURCE !== "database")
    return <main className="container information-page"><h1>Compra de prueba no habilitada</h1><p>El responsable de la tienda debe habilitar este recorrido en el entorno de prueba.</p></main>;
  return <StoreCheckout products={[]} reservationMinutes={initialReservationMinutes()} paymentTest />;
}
