"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { Clock, ShoppingBag, LoaderCircle } from "lucide-react";
import type { Product } from "@/lib/types";
import { formatMoney, reviewCart } from "@/lib/commerce";
import { storeOrderSchema } from "@/lib/store-order-policy";
import { useCart } from "@/lib/cart-store";
import { cartSignature } from "@/lib/cart-policy";
import { useCartReview } from "./use-cart-review";
import { useUnsavedForm } from "./unsaved-changes";
import { useFormFeedback } from "./form-feedback";
import { ShippingInformation } from "./shipping-information";
import { shippingOrigins } from "@/lib/shipping";
const subscribe = () => () => {};
function newRequest() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return { requestKey: crypto.randomUUID(), accessToken: btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "") };
}
export function StoreCheckout({ products, reservationMinutes }: { products: Product[]; reservationMinutes: number }) {
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const cart = useCart(); const router = useRouter(); const guard = useUnsavedForm(); const feedback = useFormFeedback();
  const [identity] = useState(() => {
    if (typeof window !== "undefined") {
      try { const saved = JSON.parse(sessionStorage.getItem("orbita-pending-order") ?? "null");
        if (saved && storeOrderSchema.shape.requestKey.safeParse(saved.requestKey).success && storeOrderSchema.shape.accessToken.safeParse(saved.accessToken).success) return { requestKey: saved.requestKey as string, accessToken: saved.accessToken as string };
      } catch { /* A blocked or cleared session must not prevent creating a new request. */ }
    }
    return newRequest();
  });
  const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  const [recovery, setRecovery] = useState<"checking" | "ready" | "error">("checking");
  const [recoveryVersion, setRecoveryVersion] = useState(0);
  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      let pending = false; try { pending = !!sessionStorage.getItem("orbita-pending-order"); } catch { /* Continue with the in-memory identity. */ }
      if (!pending && recoveryVersion === 0) { setRecovery("ready"); return; }
      try {
        const response = await fetch("/api/checkout/orders/" + identity.accessToken, { cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]) });
        if (response.ok) {
          try {
            const saved = JSON.parse(sessionStorage.getItem("orbita-pending-order") ?? "null");
            if (saved?.cartSignature === cartSignature(useCart.getState().items)) useCart.getState().clear();
            sessionStorage.removeItem("orbita-pending-order");
          } catch { /* The private receipt still works. */ }
          useCart.getState().setOpen(false);
          router.replace("/pedido/" + identity.accessToken); return;
        }
        if (response.status !== 404) throw new Error();
        setRecovery("ready");
      } catch { if (!controller.signal.aborted) setRecovery("error"); }
    }, 0);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [ready, identity.accessToken, recoveryVersion, router]);
  const review = useCartReview(cart.items, products, ready);
  const lines = reviewCart(cart.items, review.products);
  const subtotal = lines.reduce((sum, line) => sum + (line.variant?.priceCents ?? 0) * line.item.quantity, 0);
  const invalid = lines.some((line) => line.issue || line.priceChanged || line.product?.isDemo !== false || line.variant?.sourcing !== "STOCK");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!ready || busy || recovery !== "ready" || invalid || review.checking || review.error) return;
    feedback.clear(); setError(""); const element = event.currentTarget; const form = new FormData(element);
    const parsed = storeOrderSchema.safeParse({ ...identity,
      customer: { name: form.get("name"), phone: form.get("phone"), email: form.get("email") },
      delivery: { method: form.get("method"), shippingOriginId: form.get("shippingOriginId"), postalCode: form.get("postalCode"), address: form.get("address"), city: form.get("city"), province: form.get("province") },
      expectedSubtotalCents: subtotal, items: cart.items.map(({ variantId, quantity }) => ({ variantId, quantity })) });
    if (!parsed.success) { feedback.report(element, parsed.error.issues, (path) => path[0] === "customer" || path[0] === "delivery" ? String(path[1]) : String(path[0])); return; }
    setBusy(true);
    try {
      const existing = await fetch("/api/checkout/orders/" + identity.accessToken, { cache: "no-store", signal: AbortSignal.timeout(12000) });
      if (existing.ok) { guard.reset(); cart.setOpen(false); router.replace("/pedido/" + identity.accessToken); return; }
      if (existing.status !== 404) throw new Error();
      try { sessionStorage.setItem("orbita-pending-order", JSON.stringify({ ...identity, cartSignature: cartSignature(cart.items) })); } catch { /* Retry still keeps the identity in memory. */ }
      const response = await fetch("/api/checkout/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(parsed.data), signal: AbortSignal.timeout(20000) });
      const result = await response.json();
      if (!response.ok) { setError(result.error ?? "No pudimos confirmar la solicitud."); if (response.status === 409) review.retry(); return; }
      guard.reset(); if (cartSignature(useCart.getState().items) === cartSignature(cart.items)) cart.clear(); cart.setOpen(false);
      try { sessionStorage.removeItem("orbita-pending-order"); } catch { /* The receipt remains available at its private address. */ }
      router.push(result.receiptUrl);
    } catch { setError("Se interrumpió la respuesta. Estamos comprobando si tu solicitud se guardó para evitar duplicados."); setRecovery("checking"); setRecoveryVersion((value) => value + 1); }
    finally { setBusy(false); }
  }
  return <main id="contenido" className="container checkout-page"><div className="section-title"><div><span className="eyebrow">TU PRÓXIMO ENCUENTRO</span><h1>Confirmá tu solicitud</h1><p>Reservamos tus productos y coordinamos la entrega con vos.</p></div><ShoppingBag size={30} aria-hidden="true" /></div>
    <div className="callout"><Clock size={22} aria-hidden="true" /><p>La reserva inicial dura {reservationMinutes >= 60 ? `${reservationMinutes / 60} horas` : `${reservationMinutes} minutos`}. El envío queda <strong>pendiente de cotizar</strong>; te contactaremos para confirmar su costo. En este paso no se cobra ni se solicitan datos de tarjeta.</p></div>
    {ready && recovery === "checking" && <p role="status">Comprobando si tenés una solicitud pendiente…</p>}
    {ready && recovery === "error" && <p role="alert">No pudimos comprobar tu solicitud anterior. <button className="text-button" type="button" onClick={() => { setRecovery("checking"); setRecoveryVersion((value) => value + 1); }}>Volver a comprobar</button> · <Link href={"/pedido/" + identity.accessToken}>Consultar su estado</Link></p>}
    {!ready ? <p role="status">Recuperando tu carrito…</p> : !cart.items.length ? <div className="empty-state"><h2>Tu carrito está esperando</h2><Link className="button" href="/#catalogo">Elegir productos</Link></div> : <div className="checkout-grid">
      <form className="checkout-form" method="post" noValidate onSubmit={submit} onChangeCapture={guard.markDirty} aria-busy={busy}>
        <h2>¿Dónde lo recibirás?</h2>{feedback.summary}<fieldset disabled={busy || recovery !== "ready"} className="checkout-fields">
          <label>Nombre y apellido<input name="name" {...feedback.attributes("name")} autoComplete="name" maxLength={120} /></label>
          <label>Teléfono con código de país<input name="phone" {...feedback.attributes("phone")} type="tel" autoComplete="tel" maxLength={25} /></label>
          <label>Email (opcional)<input name="email" {...feedback.attributes("email")} type="email" autoComplete="email" maxLength={254} /></label>
          <label>Despachar desde<select name="shippingOriginId" defaultValue="san-miguel" required>{shippingOrigins.map((origin) => <option key={origin.id} value={origin.id}>{origin.name} · {origin.postalLabel}</option>)}</select></label>
          <label>Entrega<select name="method"><option value="NATIONAL">Envío nacional</option><option value="LOCAL">Reparto local</option></select></label>
          <label>Dirección y número<input name="address" {...feedback.attributes("address")} autoComplete="street-address" maxLength={250} /></label>
          <label>Localidad<input name="city" {...feedback.attributes("city")} autoComplete="address-level2" maxLength={100} /></label>
          <label>Provincia<input name="province" {...feedback.attributes("province")} autoComplete="address-level1" maxLength={100} /></label>
          <label>Código postal<input name="postalCode" {...feedback.attributes("postalCode")} autoComplete="postal-code" maxLength={8} /></label>
        </fieldset>
        {error && <div className="form-error-summary" role="alert"><p>{error}</p><Link href={`/pedido/${identity.accessToken}`} target="_blank" rel="noopener noreferrer">Comprobar si mi solicitud se creó</Link></div>}
        <button className="button full" disabled={busy || recovery !== "ready" || invalid || review.checking || !!review.error}>{busy && <LoaderCircle className="admin-save-spinner" size={18} aria-hidden="true" />}{busy ? "Reservando productos…" : "Crear solicitud y reservar productos"}</button>
        <p className="summary-hint">El envío está a tu cargo. Te informamos su importe antes de coordinar el pago. Conservá el enlace privado que recibirás al confirmar.</p>
        <ShippingInformation compact />
      </form>
      <aside className="order-summary"><h2>Tu selección</h2>{lines.filter(() => !review.checking || review.products.length > 0).map((line) => <div className="summary-line" key={line.item.variantId}><span>{line.product?.name ?? "Artículo no disponible"}<small>{line.variant?.color} · {line.variant?.label} · {line.item.quantity} unidades</small>
        {(line.issue || line.priceChanged || line.product?.isDemo !== false || line.variant?.sourcing !== "STOCK") && <small className="cart-line-warning">{line.issue ?? (line.product?.isDemo !== false ? "Este artículo necesita revisión del equipo antes de solicitarlo." : line.variant?.sourcing !== "STOCK" ? "Consultá disponibilidad antes de solicitar este artículo." : "Aceptá el precio actualizado desde el carrito.")}</small>}</span>
        <strong>{line.variant ? formatMoney(line.variant.priceCents * line.item.quantity) : "—"}</strong></div>)}
        {review.checking && <p role="status">Comprobando disponibilidad…</p>}{review.error && <p role="alert">{review.error}<button type="button" className="text-button" onClick={review.retry}>Reintentar</button></p>}
        <div className="quote-total"><span>Productos</span><strong>{review.checking ? "Comprobando…" : invalid ? "A revisar" : formatMoney(subtotal)}</strong></div><p>Envío: a cotizar</p>
        <button type="button" className="text-button" onClick={() => cart.setOpen(true)}>Revisar o ajustar mi carrito</button>
      </aside>
    </div>}
  </main>;
}
