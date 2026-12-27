"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { StoreReceipt } from "@/lib/store-order-service";
import { orderDate, orderMoney } from "@/lib/order-view";
import { orderLabels } from "@/lib/order-policy";
import { OrderPaymentButton } from "./order-payment-button";
export function StoreOrderReceipt({ initial, token }: { initial: StoreReceipt; token: string }) {
  const [order, setOrder] = useState(initial); const [offline, setOffline] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const poll = async () => { if (document.visibilityState !== "visible") return;
      try { const response = await fetch(`/api/checkout/orders/${token}`, { cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]) });
        if (!response.ok) throw new Error(); const result = await response.json(); setOrder(result.order); setOffline(false);
      } catch { if (!controller.signal.aborted) setOffline(true); } };
    void poll(); const interval = window.setInterval(() => void poll(), 30000);
    const visible = () => void poll(); window.addEventListener("focus", visible); document.addEventListener("visibilitychange", visible);
    return () => { controller.abort(); window.clearInterval(interval); window.removeEventListener("focus", visible); document.removeEventListener("visibilitychange", visible); };
  }, [token]);
  return <main id="contenido" className="container receipt-page"><span className="eyebrow">TU SOLICITUD</span><h1>{order.number}</h1>
    {order.paymentTest && <div className="callout"><strong>Pedido de prueba</strong><p>Este recorrido simula el pago sin cobrar dinero ni modificar el stock de la tienda. No cuenta como una venta real.</p><Link href="/admin/pedidos?demo=1">Ver pedidos de prueba en administración</Link></div>}
    <p className="receipt-state" role="status">{order.paymentTest && order.status === "PAID" ? "Pago de prueba aprobado" : orderLabels[order.status]}</p>
    {order.paymentTest && order.status === "PENDING" && order.testPaymentResult && <p role="status">{order.testPaymentResult === "rejected" ? "El intento de pago de prueba fue rechazado. Podés volver a intentarlo con otra tarjeta de prueba." : "El pago de prueba sigue pendiente de confirmación de Mercado Pago."}</p>}
    {offline && <p role="alert">No pudimos actualizar el estado. Se muestra la última información recibida.</p>}
    {order.status === "AWAITING_SHIPPING" && <div className="callout"><p>Recibimos tu selección. El equipo de la tienda coordinará con vos la entrega y su costo antes del pago.</p></div>}
    {order.reservationStatus === "ACTIVE" && order.reservationExpiresAt && <p>{order.paymentTest ? "Prueba vigente hasta el" : "Productos reservados hasta el"} <strong>{orderDate(order.reservationExpiresAt)}</strong>.</p>}
    {order.status === "EXPIRED" && <p>{order.paymentTest ? "La prueba venció sin modificar existencias reales. Podés iniciar otra desde administración." : "La reserva venció y las unidades volvieron a estar disponibles. Contactá a la tienda para revisar una nueva solicitud."}</p>}
    <div className="order-lines">{order.items.map((item, index) => <div key={index}><span><strong>{item.productName}</strong><small>{item.color} · {item.variantLabel} · {item.quantity} unidades</small></span><b>{orderMoney(item.quantity * item.unitPriceCents)}</b></div>)}</div>
    <div className="order-totals"><p><span>Productos</span><strong>{orderMoney(order.subtotalCents)}</strong></p><p><span>Envío</span><strong>{order.shippingQuoted ? orderMoney(order.shippingCents) : "A cotizar"}</strong></p>
      <p><span>{order.shippingQuoted ? "Total acordado" : "Subtotal de productos"}</span><strong>{orderMoney(order.shippingQuoted ? order.totalCents : order.subtotalCents)}</strong></p></div>
    {order.carrier && <p>Entrega: {order.carrier}{order.trackingCode ? ` · Seguimiento: ${order.trackingCode}` : ""}</p>}
    {order.canPayOnline && <OrderPaymentButton token={token} paymentTest={order.paymentTest} />}
    <p className="summary-hint">Conservá este enlace privado para consultar tu compra y las actualizaciones de su estado.</p><Link className="button" href="/#catalogo">Volver a la tienda</Link>
  </main>;
}
