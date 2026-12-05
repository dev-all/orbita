"use client";
import { useEffect, useState, useTransition } from "react";
import { quoteShipmentAction } from "@/app/admin/pedidos/actions";
import { orderDate, orderMoney } from "@/lib/order-view";
import type { ShippingQuote } from "@/lib/micorreo";

export function ShipmentQuote({ orderId, version }: { orderId: string; version: number }) {
  const [quote, setQuote] = useState<ShippingQuote | null>(null);
  const [message, setMessage] = useState("");
  const [busy, startTransition] = useTransition();
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    if (!quote) return;
    const timer = window.setInterval(() => setExpired(new Date(quote.validTo).getTime() <= Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [quote]);
  function consult() {
    if (busy) return;
    setQuote(null); setMessage(""); setExpired(false);
    startTransition(async () => {
      try {
        const result = await quoteShipmentAction({ orderId, version });
        if (result.ok) { setQuote(result.quote); setExpired(new Date(result.quote.validTo).getTime() <= Date.now()); }
        else setMessage(result.message);
      } catch { setMessage("No pudimos consultar el envío. Revisá la conexión o cotizalo manualmente."); }
    });
  }
  return <div className="shipment-quote" aria-busy={busy}>
    <button type="button" className="text-button" disabled={busy} onClick={consult}>{busy ? "Consultando…" : "Consultar tarifa de Correo"}</button>
    <div role="status" aria-live="polite">
      {message && <p>{message}</p>}
      {quote && <>{quote.environment === "qa" && <p className="order-warning">Prueba de integración. Estos importes no son tarifas comerciales.</p>}
        {expired ? <p>La cotización venció. Consultá nuevamente antes de acordar el envío.</p> : <>
          <ul>{quote.rates.map((rate, index) => <li key={`${rate.productType}-${index}`}>{rate.service} · A domicilio · <strong>{orderMoney(rate.priceCents)}</strong></li>)}</ul>
          <p>Vigente hasta {orderDate(quote.validTo)}. Acordá el importe con el cliente y registralo en Confirmar envío.</p>
        </>}
      </>}
    </div>
  </div>;
}
