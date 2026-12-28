"use client";
import { useState, useTransition } from "react";
import { Route, RefreshCw } from "lucide-react";
import { correoOrderTrackingAction } from "@/app/admin/configuracion/correo/actions";
import type { CorreoTracking } from "@/lib/correo/contracts";

export function CorreoTrackingResult({ shipments, simulation = false }: { shipments: CorreoTracking[]; simulation?: boolean }) {
  return <section className="correo-tracking-result" aria-label="Eventos de Correo">
    {simulation && <p className="correo-example-note">Seguimiento de ejemplo sin conexión. No corresponde a un envío real.</p>}
    {shipments.map((shipment,index) => <div key={shipment.trackingNumber + index}><h3>{shipment.trackingNumber}</h3>{!shipment.events.length ? <p>Correo todavía no informa movimientos para este identificador.</p> : <ol>{shipment.events.map((event,i) => <li key={i}><span className="correo-event-dot"/><div><strong>{event.event}</strong><p>{event.branch}{event.status ? ` · ${event.status}` : ""}</p><small>{event.date}</small></div></li>)}</ol>}</div>)}
    <p className="correo-help">Fechas y eventos informados por Correo. La consulta no cambia el estado del pedido ni confirma automáticamente la entrega.</p>
  </section>;
}
export function OrderCorreoTracking({ orderId, version }: { orderId: string; version: number }) {
  const [shipments,setShipments] = useState<CorreoTracking[] | null>(null);
  const [message,setMessage] = useState(""); const [busy,start] = useTransition();
  return <section className="correo-order-tracking"><h3><Route size={17}/> Seguimiento de Correo</h3><button type="button" className="text-button" disabled={busy} onClick={() => start(async () => {
    setMessage("");
    try { const result = await correoOrderTrackingAction({ orderId,version }); if (result.ok) setShipments(result.data); else { setShipments(null); setMessage(result.message); } }
    catch { setShipments(null); setMessage("No pudimos consultar el seguimiento. Intentá nuevamente más tarde."); }
  })}><RefreshCw size={15} aria-hidden="true"/> {busy ? "Consultando…" : "Consultar movimientos"}</button><div aria-live="polite">{message && <p>{message}</p>}{shipments && <CorreoTrackingResult shipments={shipments}/>}</div></section>;
}
