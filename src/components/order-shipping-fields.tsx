"use client";
import { useState } from "react";
import { serviceCarrier, shippingServices, shippingServiceLabels } from "@/lib/order-logistics";
import { priceToCents } from "@/lib/admin-schema";
import type { OrderDetail } from "@/lib/order-view";
import type { useFormFeedback } from "./form-feedback";

export function ZeroShippingFields({ feedback }: { feedback: ReturnType<typeof useFormFeedback> }) {
  return <div className="order-warning"><p>El importe cero no suma el envío al total. Confirmá el motivo antes de continuar.</p>
    <label>Motivo del costo cero<input name="zeroShippingReason" {...feedback.attributes("zeroShippingReason")} minLength={5} maxLength={200} required placeholder="Ej.: el cliente paga el envío al recibir" /></label>
    <label className="order-check"><input name="zeroShippingConfirmed" {...feedback.attributes("zeroShippingConfirmed")} type="checkbox" required /> Confirmo que registrar cero es correcto para este pedido.</label>
  </div>;
}
export function ShippingCostFields({ feedback }: { feedback: ReturnType<typeof useFormFeedback> }) {
  const [amount, setAmount] = useState("");
  const zero = amount.trim() !== "" && priceToCents(amount) === 0;
  return <>
    <label>Servicio de entrega<select name="shippingService" {...feedback.attributes("shippingService")} required defaultValue="">
      <option value="">Elegí el servicio</option>{shippingServices.map((service) => <option key={service} value={service}>{shippingServiceLabels[service]}</option>)}
    </select></label>
    <p>Correo Argentino también puede entregar dentro de la misma ciudad. Elegí reparto local solo si lo lleva un repartidor.</p>
    <label>Envío acordado (ARS)<input name="shipping" {...feedback.attributes("shipping")} required inputMode="decimal" placeholder="Ej.: 6500" value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
    {zero && <ZeroShippingFields feedback={feedback} />}
    <label className="order-check"><input type="checkbox" name="confirmed" {...feedback.attributes("confirmed")} required /> Confirmé el servicio y el importe con el cliente.</label>
  </>;
}

export function DispatchFields({ order, feedback }: { order: OrderDetail; feedback: ReturnType<typeof useFormFeedback> }) {
  const carrier = serviceCarrier(order.delivery?.shippingService);
  const postal = order.delivery?.shippingService === "CORREO_ARGENTINO" || order.delivery?.method !== "LOCAL";
  return <>
    <p>Registrá este paso cuando entregues el paquete al transportista. El pedido quedará en camino.</p>
    <label>Transportista o repartidor<input name="carrier" {...feedback.attributes("carrier")} required minLength={2} maxLength={80} defaultValue={carrier ?? ""} readOnly={!!carrier} placeholder="Nombre del transportista" /></label>
    <label>Código de seguimiento{postal ? "" : " (opcional)"}<input name="trackingCode" {...feedback.attributes("trackingCode")} required={postal} maxLength={100} /></label>
    <label className="order-check"><input type="checkbox" name="handedToCarrier" {...feedback.attributes("handedToCarrier")} required /> Entregué el paquete al transportista o repartidor.</label>
  </>;
}
