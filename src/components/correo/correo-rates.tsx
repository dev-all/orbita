"use client";
import { useSyncExternalStore } from "react";
import { Clock3, Package, Truck } from "lucide-react";
import type { ShippingQuote, CorreoDimensions } from "@/lib/correo/contracts";
import { orderDate, orderMoney } from "@/lib/order-view";

const subscribeClock = (callback: () => void) => { const timer = window.setInterval(callback,1000); return () => window.clearInterval(timer); };
const seconds = () => Math.floor(Date.now()/1000);
export function CorreoRates({ quote, simulation = false, deliveryType = "D", logicalPackage }: {
  quote: ShippingQuote; simulation?: boolean; deliveryType?: "D" | "S"; logicalPackage?: CorreoDimensions;
}) {
  const clock = useSyncExternalStore(subscribeClock, seconds, () => 0);
  const expired = clock * 1000 >= Date.parse(quote.validTo);
  return <section className="correo-rates" aria-label="Resultado de cotización">
    {simulation ? <p className="correo-example-note">Ejemplo sin conexión: importes y resultados ilustrativos. No se aplican a pedidos ni representan tarifas de Correo.</p>
      : quote.environment === "qa" && <p className="correo-example-note">Ambiente de prueba de Correo. Estos importes no son tarifas comerciales.</p>}
    {logicalPackage && <p className="correo-package-result"><Package size={17}/><span>Paquete lógico: {logicalPackage.weight} g · {logicalPackage.height} × {logicalPackage.width} × {logicalPackage.length} cm. Revisá que coincida con el embalaje final.</span></p>}
    {expired ? <p className="order-warning" role="status">La cotización venció. Consultá nuevamente antes de acordar el envío.</p> : <>
      <ul>{quote.rates.map((rate, index) => <li key={`${rate.productType}-${index}`}><span className="correo-service-icon"><Truck size={19}/></span><div><strong>{rate.service}</strong><small>{deliveryType === "D" ? "A domicilio" : "A sucursal"}{rate.deliveryTimeMin != null && rate.deliveryTimeMax != null ? ` · Plazo informado: ${rate.deliveryTimeMin} a ${rate.deliveryTimeMax} días` : ""}</small></div><b>{orderMoney(rate.priceCents)}</b></li>)}</ul>
      <p className="correo-validity"><Clock3 size={14}/> Vigente hasta {orderDate(quote.validTo)}.</p>
    </>}
    <p className="correo-help">El origen de la tarifa depende de la sucursal asociada a la cuenta MiCorreo. Confirmá la habilitación de cada punto de despacho con Correo.</p>
  </section>;
}
