import { MapPin, PackageCheck, Truck } from "lucide-react";
import { shippingOrigins } from "@/lib/shipping";

export function ShippingInformation({ compact = false }: { compact?: boolean }) {
  const Heading = compact ? "h3" : "h2";
  return <section className={`shipping-information${compact ? " shipping-information--compact" : ""}`} aria-label="Envíos y entregas">
    <div className="shipping-information-heading"><Truck size={22} aria-hidden="true" /><div>
      <Heading>Tu pedido, hasta donde estés</Heading>
      <p>Envíos por Correo Argentino, a cargo del comprador.</p>
    </div></div>
    <p>Indicá dónde querés recibir tu compra. Nuestro equipo define el punto de despacho y te confirma la modalidad, el costo y el plazo de entrega antes de coordinar el pago.</p>
    <details className="shipping-origins" open={!compact}>
      <summary>Desde dónde despachamos</summary>
      <ul>{shippingOrigins.map((origin) => <li key={origin.id}>
        <MapPin size={18} aria-hidden="true" /><div><strong>{origin.name} <span>{origin.postalLabel}</span></strong><p>{origin.location}</p></div>
      </li>)}</ul>
    </details>
    {!compact && <ol className="shipping-steps">
      <li><strong>Indicá tu destino</strong><span>Completá tu código postal y los datos de entrega.</span></li>
      <li><strong>Organizamos el despacho</strong><span>Revisamos tu pedido y definimos el origen y la modalidad de entrega.</span></li>
      <li><strong>Confirmá el envío</strong><span>Revisá el costo total informado por nuestro equipo antes del pago.</span></li>
      <li><strong>Seguí tu pedido</strong><span>Recibí el código de seguimiento cuando se despache.</span></li>
    </ol>}
    <div className="shipping-information-note"><PackageCheck size={18} aria-hidden="true" /><p>El plazo de preparación y el de transporte se informan por separado. Estos son puntos de despacho de Correo Argentino; no son locales de atención ni puntos de retiro de Órbita.</p></div>
  </section>;
}
