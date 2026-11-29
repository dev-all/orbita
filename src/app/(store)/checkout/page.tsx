import { isDemo } from "@/lib/catalog";
import { StoreCheckout } from "@/components/store-checkout";
import { initialReservationMinutes } from "@/lib/reservation-config";
export const metadata = { title: "Revisar compra" };
export default async function CheckoutPage() {
  if (isDemo() || process.env.PUBLIC_CHECKOUT_ENABLED !== "true" || (process.env.NODE_ENV === "production" && process.env.CHECKOUT_TRUST_PROXY !== "true"))
    return (
      <main id="contenido" className="container information-page">
        <h1>Las solicitudes online están pausadas</h1>
        <p>
          Volvé a intentarlo más tarde o contactá al equipo de la tienda.
        </p>
      </main>
    );
  return <StoreCheckout products={[]} reservationMinutes={initialReservationMinutes()} />;
}
