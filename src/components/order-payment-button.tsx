"use client";
import { useEffect, useRef, useState } from "react";
import { LoaderCircle, CreditCard } from "lucide-react";

export function OrderPaymentButton({ token }: { token: string }) {
  const [busy, setBusy] = useState(false); const active = useRef(false); const [error, setError] = useState("");
  const mounted = useRef(true); const pending = useRef<AbortController | null>(null);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; pending.current?.abort(); }; }, []);
  async function pay() {
    if (active.current) return;
    active.current = true; setBusy(true); setError("");
    const controller = new AbortController(); pending.current = controller;
    try {
      const response = await fetch(`/api/checkout/orders/${token}/payment`, { method: "POST", cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(25000)]) });
      const result = await response.json();
      if (!response.ok || typeof result.checkoutUrl !== "string") throw new Error(typeof result.error === "string" ? result.error : "No pudimos preparar el pago. Intentá nuevamente.");
      const url = new URL(result.checkoutUrl);
      if (url.protocol !== "https:" || url.hostname !== "www.mercadopago.com.ar" || url.port || url.username || url.password || url.pathname !== "/checkout/v1/redirect") throw new Error("No pudimos verificar el enlace de pago. Contactá a la tienda.");
      if (mounted.current) window.location.assign(url.toString());
    } catch (cause) {
      if (mounted.current) setError(cause instanceof Error && cause.name !== "TimeoutError" && cause.name !== "TypeError" ? cause.message : "No pudimos conectar con el pago. Volvé a intentarlo; conservamos la solicitud para evitar duplicados.");
    } finally { active.current = false; if (mounted.current) setBusy(false); }
  }
  return <section className="receipt-payment"><p>El envío y el total ya están confirmados. Podés completar el pago con Mercado Pago.</p>
    <button className="button" type="button" disabled={busy} onClick={pay} aria-busy={busy}>{busy ? <LoaderCircle size={18} className="admin-save-spinner" aria-hidden="true" /> : <CreditCard size={18} aria-hidden="true" />}{busy ? "Preparando tu pago…" : "Pagar con Mercado Pago"}</button>
    {error && <p role="alert" className="order-warning">{error}</p>}
    <small>Si ya pagaste, el estado se actualizará cuando recibamos la confirmación.</small>
  </section>;
}
