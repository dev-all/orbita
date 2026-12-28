"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { quoteShipmentAction } from "@/app/admin/pedidos/actions";
import type { ShippingQuote } from "@/lib/micorreo";
import { CorreoRates } from "./correo/correo-rates";
export function ShipmentQuote({ orderId, version }: { orderId: string; version: number }) {
  const [quote, setQuote] = useState<ShippingQuote | null>(null);
  const [message,setMessage] = useState(""); const [busy,start] = useTransition();
  return <div className="shipment-quote" aria-busy={busy}>
    <button type="button" className="text-button" disabled={busy} onClick={() => start(async () => {
      setQuote(null); setMessage("");
      try { const result = await quoteShipmentAction({ orderId,version }); if (result.ok) setQuote(result.quote); else setMessage(result.message); }
      catch { setMessage("No pudimos consultar el envío. Revisá la conexión o cotizalo manualmente."); }
    })}>{busy ? "Consultando…" : "Consultar tarifa de Correo"}</button>
    <div aria-live="polite">{message && <p>{message}</p>}{quote && <><CorreoRates quote={quote}/><p className="correo-help">Revisá la vigencia y acordá el costo con el cliente antes de registrarlo en Confirmar envío.</p></>}</div>
    <Link className="correo-settings-link" href="/admin/configuracion/correo">Ver integración de Correo →</Link>
  </div>;
}
