"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { Clock, LoaderCircle, ChevronDown } from "lucide-react";
import type { Product } from "@/lib/types";
import { formatMoney, reviewCart } from "@/lib/commerce";
import { storeOrderSchema, checkoutCustomerSchema, type StoreOrder } from "@/lib/store-order-policy";
import { useCart } from "@/lib/cart-store";
import { cartSignature } from "@/lib/cart-policy";
import { useCartReview } from "./use-cart-review";
import { useUnsavedForm } from "./unsaved-changes";
import { useFormFeedback } from "./form-feedback";
import { ShippingInformation } from "./shipping-information";
import { DeliveryAddressFields } from "./delivery-address-fields";
import { checkoutSteps, checkoutFormValues, checkoutStepIssues, checkoutIssueStep, checkoutFieldName } from "@/lib/checkout-flow";
const subscribe = () => () => {};
function newRequest() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return { requestKey: crypto.randomUUID(), accessToken: btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "") };
}
export function StoreCheckout({ products, reservationMinutes, paymentTest = false }: { products: Product[]; reservationMinutes: number; paymentTest?: boolean }) {
  const pendingOrderKey = paymentTest ? "orbita-pending-test-order" : "orbita-pending-order";
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const cart = useCart(); const router = useRouter(); const guard = useUnsavedForm(); const feedback = useFormFeedback();
  const [identity] = useState(() => {
    if (typeof window !== "undefined") {
      try { const saved = JSON.parse(sessionStorage.getItem(pendingOrderKey) ?? "null");
        if (saved && storeOrderSchema.shape.requestKey.safeParse(saved.requestKey).success && storeOrderSchema.shape.accessToken.safeParse(saved.accessToken).success) return { requestKey: saved.requestKey as string, accessToken: saved.accessToken as string };
      } catch { /* A blocked or cleared session must not prevent creating a new request. */ }
    }
    return newRequest();
  });
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [furthest, setFurthest] = useState(0);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [confirmation, setConfirmation] = useState<Pick<StoreOrder, "customer" | "delivery"> | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const progressRef = useRef<HTMLElement>(null);
  const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  const [recovery, setRecovery] = useState<"checking" | "ready" | "error">("checking");
  const [recoveryVersion, setRecoveryVersion] = useState(0);
  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      let pending = false; try { pending = !!sessionStorage.getItem(pendingOrderKey); } catch { /* Continue with the in-memory identity. */ }
      if (!pending && recoveryVersion === 0) { setRecovery("ready"); return; }
      try {
        const response = await fetch("/api/checkout/orders/" + identity.accessToken, { cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]) });
        if (response.ok) {
          try {
            const saved = JSON.parse(sessionStorage.getItem(pendingOrderKey) ?? "null");
            if (saved?.cartSignature === cartSignature(useCart.getState().items)) useCart.getState().clear();
            sessionStorage.removeItem(pendingOrderKey);
          } catch { /* The private receipt still works. */ }
          useCart.getState().setOpen(false);
          router.replace("/pedido/" + identity.accessToken); return;
        }
        if (response.status !== 404) throw new Error();
        setRecovery("ready");
      } catch { if (!controller.signal.aborted) setRecovery("error"); }
    }, 0);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [ready, identity.accessToken, recoveryVersion, router, pendingOrderKey]);
  const review = useCartReview(cart.items, products, ready);
  const lines = reviewCart(cart.items, review.products);
  const subtotal = lines.reduce((sum, line) => sum + (line.variant?.priceCents ?? 0) * line.item.quantity, 0);
  const invalid = lines.some((line) => line.issue || line.priceChanged || line.product?.isDemo !== false || line.variant?.sourcing !== "STOCK");
  function validatePersonalField(name: "name" | "phone" | "email" | "dni", value: string) {
    const result = checkoutCustomerSchema.shape[name].safeParse(value);
    feedback.validateField(name, result.success ? [] : result.error.issues);
  }
  function moveTo(target: 0 | 1 | 2) {
    if (busy || recovery !== "ready") return;
    const element = formRef.current;
    if (!element) return;
    feedback.clear(); setError("");
    if (target > step) {
      const values = checkoutFormValues(new FormData(element));
      const issues = [...checkoutStepIssues(0, values), ...(target === 2 ? checkoutStepIssues(1, values) : [])];
      if (issues.length) { setStep(checkoutIssueStep(issues)); feedback.report(element, issues, checkoutFieldName); return; }
      if (target === 2) {
        if (invalid || review.checking || review.error) return;
        const parsed = storeOrderSchema.safeParse({ ...identity, ...values, expectedSubtotalCents: subtotal, items: cart.items.map(({ variantId, quantity }) => ({ variantId, quantity })) });
        if (!parsed.success) { setStep(checkoutIssueStep(parsed.error.issues)); feedback.report(element, parsed.error.issues, checkoutFieldName); return; }
        setConfirmation({ customer: parsed.data.customer, delivery: parsed.data.delivery }); setSummaryOpen(true);
      }
      setFurthest((previous) => Math.max(previous, target));
    }
    setStep(target);
    requestAnimationFrame(() => { progressRef.current?.focus({ preventScroll: true }); progressRef.current?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); });
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step < 2) { moveTo(step === 0 ? 1 : 2); return; }
    if (!ready || busy || recovery !== "ready" || invalid || review.checking || review.error) return;
    feedback.clear(); setError(""); const element = event.currentTarget;
    const parsed = storeOrderSchema.safeParse({ ...identity, ...checkoutFormValues(new FormData(element)),
      expectedSubtotalCents: subtotal, items: cart.items.map(({ variantId, quantity }) => ({ variantId, quantity })) });
    if (!parsed.success) { setStep(checkoutIssueStep(parsed.error.issues)); feedback.report(element, parsed.error.issues, checkoutFieldName); return; }
    setBusy(true);
    try {
      const existing = await fetch("/api/checkout/orders/" + identity.accessToken, { cache: "no-store", signal: AbortSignal.timeout(12000) });
      if (existing.ok) { guard.reset(); cart.setOpen(false); router.replace("/pedido/" + identity.accessToken); return; }
      if (existing.status !== 404) throw new Error();
      try { sessionStorage.setItem(pendingOrderKey, JSON.stringify({ ...identity, cartSignature: cartSignature(cart.items) })); } catch { /* Retry still keeps the identity in memory. */ }
      const response = await fetch(paymentTest ? "/admin/api/test-orders" : "/api/checkout/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(parsed.data), signal: AbortSignal.timeout(20000) });
      const result = await response.json();
      if (!response.ok) { setError(result.error ?? "No pudimos confirmar la solicitud."); if (response.status === 409) review.retry(); return; }
      guard.reset(); if (cartSignature(useCart.getState().items) === cartSignature(cart.items)) cart.clear(); cart.setOpen(false);
      try { sessionStorage.removeItem(pendingOrderKey); } catch { /* The receipt remains available at its private address. */ }
      router.push(result.receiptUrl);
    } catch { setError("Se interrumpió la respuesta. Estamos comprobando si tu solicitud se guardó para evitar duplicados."); setRecovery("checking"); setRecoveryVersion((value) => value + 1); }
    finally { setBusy(false); }
  }
  return <main id="contenido" className="container checkout-page"><div className="checkout-heading"><h1>Confirmá tu solicitud</h1><p>Completá tus datos y contanos dónde querés recibir tu compra.</p></div>
    {paymentTest && <div className="callout" role="status"><strong>Compra de prueba</strong><p>Usás el catálogo de la tienda, sin reservar ni descontar stock real. El pedido aparecerá en Administración → Pedidos → Ver pedidos de prueba. Confirmá allí el envío y su importe para continuar con el pago simulado.</p></div>}
    {ready && recovery === "checking" && <p role="status">Comprobando si tenés una solicitud pendiente…</p>}
    {ready && recovery === "error" && <p role="alert">No pudimos comprobar tu solicitud anterior. <button className="text-button" type="button" onClick={() => { setRecovery("checking"); setRecoveryVersion((value) => value + 1); }}>Volver a comprobar</button> · <Link href={"/pedido/" + identity.accessToken}>Consultar su estado</Link></p>}
    {!ready ? <p role="status">Recuperando tu carrito…</p> : !cart.items.length ? <div className="empty-state"><h2>Tu compra está esperando</h2><Link className="button" href="/#catalogo">Elegir productos</Link></div> : <div className="checkout-grid">
      <form ref={formRef} className="checkout-form" method="post" noValidate onSubmit={submit} onChangeCapture={guard.markDirty} aria-busy={busy}>
        <nav ref={progressRef} tabIndex={-1} className="checkout-progress" aria-label="Pasos de tu compra"><ol>{checkoutSteps.map((label, index) => <li key={label} className={index === step ? "is-current" : index < step ? "is-complete" : ""}>
          <button type="button" aria-current={index === step ? "step" : undefined} disabled={busy || recovery !== "ready" || index > furthest} onClick={() => moveTo(index as 0 | 1 | 2)}><span>{index + 1}</span>{label}</button>
        </li>)}</ol></nav>
        <p className="checkout-step-count" role="status">Paso {step + 1} de {checkoutSteps.length}</p>
        {feedback.summary}
        {!review.checking && (invalid || review.error) && <div className="form-error-summary" role="alert"><p>{review.error ?? "Hay productos de tu compra que necesitan revisión antes de continuar."}</p><button type="button" className="text-button" onClick={() => { setSummaryOpen(true); cart.setOpen(true); }}>Revisar mi compra</button></div>}
        <fieldset hidden={step !== 0} disabled={busy || recovery !== "ready"} className="checkout-fields checkout-fieldset">
          <legend>Datos personales</legend>
          <label>Nombre y apellido<input name="name" {...feedback.attributes("name")} autoComplete="name" required maxLength={120} placeholder="Ej.: María José Pérez" onBlur={(event) => validatePersonalField("name", event.target.value)} onChange={(event) => { if (feedback.errors.name) validatePersonalField("name", event.target.value); }} />{feedback.errors.name && <span className="checkout-field-error">{feedback.errors.name}</span>}</label>
          <label>DNI<input name="dni" {...feedback.attributes("dni")} inputMode="numeric" pattern="[0-9]{7,8}" minLength={7} maxLength={8} required placeholder="Ej.: 30123456" onBlur={(event) => validatePersonalField("dni", event.target.value)} onChange={(event) => { if (feedback.errors.dni) validatePersonalField("dni", event.target.value); }} /><small>Sin puntos ni espacios. Lo usamos para gestionar la entrega.</small>{feedback.errors.dni && <span className="checkout-field-error">{feedback.errors.dni}</span>}</label>
          <label>Teléfono con código de país<input name="phone" {...feedback.attributes("phone")} type="tel" autoComplete="tel" required maxLength={25} placeholder="Ej.: +54 9 11 1234 5678" onBlur={(event) => validatePersonalField("phone", event.target.value)} onChange={(event) => { if (feedback.errors.phone) validatePersonalField("phone", event.target.value); }} /><small>Incluí el código de país y de área.</small>{feedback.errors.phone && <span className="checkout-field-error">{feedback.errors.phone}</span>}</label>
          <label>Email<input name="email" {...feedback.attributes("email")} type="email" autoComplete="email" required maxLength={254} placeholder="Ej.: nombre@gmail.com" onBlur={(event) => validatePersonalField("email", event.target.value)} onChange={(event) => { if (feedback.errors.email) validatePersonalField("email", event.target.value); }} />{feedback.errors.email && <span className="checkout-field-error">{feedback.errors.email}</span>}</label>
        </fieldset>
        <fieldset hidden={step !== 1} disabled={busy || recovery !== "ready"} className="checkout-fields checkout-fieldset">
          <legend>Domicilio de entrega</legend>
          <p className="address-hint">Completá dónde querés recibir tu compra. Nuestro equipo organizará el despacho y te confirmará la modalidad y el costo antes del pago.</p>
          <DeliveryAddressFields feedback={feedback} />
        </fieldset>
        {step === 2 && confirmation && <section className="checkout-confirmation" aria-label="Revisión de la solicitud">
          <div className="checkout-review-card"><header><h3>Tus datos</h3><button type="button" className="text-button" disabled={busy} onClick={() => moveTo(0)}>Editar datos</button></header>
            <p>{confirmation.customer.name}</p><p>DNI {confirmation.customer.dni}</p><p>+{confirmation.customer.phone}</p><p>{confirmation.customer.email}</p></div>
          <div className="checkout-review-card"><header><h3>Entrega</h3><button type="button" className="text-button" disabled={busy} onClick={() => moveTo(1)}>Editar entrega</button></header>
            <p>{confirmation.delivery.address}</p><p>{confirmation.delivery.city} · {confirmation.delivery.province}</p><p>{confirmation.delivery.postalCodePending ? "Código postal pendiente de revisión por nuestro equipo." : `CP ${confirmation.delivery.postalCode}`}</p>
            <p>Modalidad y punto de despacho pendientes de confirmar por nuestro equipo.</p>
            <p>{confirmation.delivery.addressReview === "CUSTOMER_CONFIRMED" ? "Dirección sugerida seleccionada por vos." : confirmation.delivery.addressReview === "CUSTOMER_ENTERED" ? "Dirección ingresada por vos." : "Dirección para revisión del equipo."}</p>
            <strong>Envío a tu cargo · Importe pendiente de cotizar</strong></div>
          <div className="checkout-review-card checkout-payment-note"><h3>Pago por Mercado Pago</h3><p>Una vez confirmado el costo de envío, coordinamos el pago con vos. Al enviar esta solicitud no se realiza ningún cobro.</p></div>
        </section>}
        {error && <div className="form-error-summary" role="alert"><p>{error}</p><Link href={`/pedido/${identity.accessToken}`} target="_blank" rel="noopener noreferrer">Comprobar si mi solicitud se creó</Link></div>}
        <div className="checkout-step-actions">
          {step > 0 && <button type="button" className="text-button" disabled={busy || recovery !== "ready"} onClick={() => moveTo(step === 2 ? 1 : 0)}>Atrás</button>}
          <button className="button full" type="submit" disabled={busy || recovery !== "ready" || (step > 0 && (invalid || review.checking || !!review.error))}>{busy && <LoaderCircle className="admin-save-spinner" size={18} aria-hidden="true" />}{busy ? "Reservando productos…" : step === 0 ? "Continuar con la entrega" : step === 1 ? "Revisar mi solicitud" : "Confirmar solicitud y reservar"}</button>
        </div>
        {step === 2 && <p className="summary-hint">El envío está a tu cargo. Conservá el enlace privado que recibirás al confirmar para consultar tu solicitud.</p>}
        {step === 1 && <ShippingInformation compact />}
        {step === 2 && <p className="checkout-reservation-note"><Clock size={16} aria-hidden="true" /><span>Al confirmar, tus productos quedan reservados por {reservationMinutes >= 60 ? `${reservationMinutes / 60} horas` : `${reservationMinutes} minutos`} mientras coordinamos la entrega.</span></p>}
      </form>
      <aside className="order-summary checkout-purchase-summary">
        <button type="button" className="checkout-summary-toggle" aria-expanded={summaryOpen} aria-controls="checkout-products-summary" onClick={() => setSummaryOpen((value) => !value)}><span>Mi compra · {cart.items.reduce((sum, item) => sum + item.quantity, 0)} artículos<small>Subtotal {review.checking ? "en revisión" : invalid || review.error ? "a revisar" : formatMoney(subtotal)}</small></span><ChevronDown size={18} aria-hidden="true" /></button>
        <div id="checkout-products-summary" className={`checkout-summary-content${summaryOpen ? " is-open" : ""}`}><h2>Tu selección</h2>{lines.filter(() => !review.checking || review.products.length > 0).map((line) => <div className="summary-line" key={line.item.variantId}><span>{line.product?.name ?? "Artículo no disponible"}<small>{line.variant?.color} · {line.variant?.label} · {line.item.quantity} unidades</small>
        {(line.issue || line.priceChanged || line.product?.isDemo !== false || line.variant?.sourcing !== "STOCK") && <small className="cart-line-warning">{line.issue ?? (line.product?.isDemo !== false ? "Este artículo necesita revisión del equipo antes de solicitarlo." : line.variant?.sourcing !== "STOCK" ? "Consultá disponibilidad antes de solicitar este artículo." : "Aceptá el precio actualizado desde el carrito.")}</small>}</span>
        <strong>{line.variant ? formatMoney(line.variant.priceCents * line.item.quantity) : "—"}</strong></div>)}
        {review.checking && <p role="status">Comprobando disponibilidad…</p>}{review.error && <p role="alert">{review.error}<button type="button" className="text-button" onClick={review.retry}>Reintentar</button></p>}
        <div className="quote-total"><span>Productos</span><strong>{review.checking ? "Comprobando…" : invalid ? "A revisar" : formatMoney(subtotal)}</strong></div><p>Envío: a cotizar</p>
        <button type="button" className="text-button" onClick={() => cart.setOpen(true)}>Editar los productos de mi compra</button>
      </div></aside>
    </div>}
  </main>;
}
