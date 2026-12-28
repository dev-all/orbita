"use client";
import { OrderCorreoTracking } from "./correo/correo-tracking";
import { downloadAdminCsv } from "@/lib/admin-csv";
import { AdminDrawer } from "./admin/admin-drawer";
import { Download, Search, ChevronRight } from "lucide-react";
import { shippingOrigins, shippingOriginName } from "@/lib/shipping";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { Plus, RefreshCw, Clock, Package, TriangleAlert, Receipt, X, LoaderCircle, Copy, Check } from "lucide-react";
import { createOrderAction, changeOrderAction, expireOrdersAction, refreshProductPackageAction } from "@/app/admin/pedidos/actions";
import { createOrderSchema, orderCommandSchema, orderLabels, orderStatuses, mayTransition, type OrderCommand } from "@/lib/order-policy";
import { orderDate, orderMoney, orderWhatsappMessage, type OrderSummary, type OrderDetail, type OrderVariantOption } from "@/lib/order-view";
import { priceToCents } from "@/lib/admin-schema";
import { useUnsavedForm, useUnsavedNavigation } from "./unsaved-changes";
import { useFormFeedback } from "./form-feedback";
import { Notification, type Notice } from "./notification";
import { ShipmentFields } from "./shipment-fields";
import { ShipmentQuote } from "./shipment-quote";
import { miCorreoPackageNotice } from "@/lib/shipping-package-policy";
import { serviceMethod, shippingServices, shippingServiceLabels, orderEventLabels } from "@/lib/order-logistics";
import { OrderCompletion } from "./order-completion";
import { ShippingCostFields, DispatchFields, ZeroShippingFields } from "./order-shipping-fields";

const subscribe = () => () => {};
const useReady = () => useSyncExternalStore(subscribe, () => true, () => false);
function Status({ state }: { state: OrderSummary["status"] }) {
  return <span className={`order-status order-status--${state.toLowerCase()}`}>{orderLabels[state]}</span>;
}

export function OrdersWorkspace({ orders, detail, stats, refunds, options, allowDemo, showDemo, state, search, nextCursor, automation, urgent, from, until, filterError, deliveredReport, paymentReview, paymentReviewCount, initialCreating = false, group = "", currentCursor = "" }: {
  orders: OrderSummary[]; detail: OrderDetail | null; stats: Record<string, number>; refunds: number;
  options: OrderVariantOption[]; allowDemo: boolean; showDemo: boolean; state: string; search: string; nextCursor: string | null;
  urgent: boolean; automation: { healthy: boolean; lastSuccessAt: string | null; panelLastSuccessAt: string | null; due: number; near: number };
  from: string; until: string; filterError: string | null;
  deliveredReport: { count: number; totalCents: number; subtotalCents: number; shippingCents: number } | null;
  paymentReview: boolean; paymentReviewCount: number; initialCreating?: boolean; group?: string; currentCursor?: string;
}) {
  const router = useRouter();
  const protection = useUnsavedNavigation();
  const [creating, setCreating] = useState(initialCreating);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [syncError, setSyncError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const dismiss = useCallback(() => setNotice(null), []);
  const poll = useCallback(async () => {
    if (document.visibilityState !== "visible" || protection.hasChanges) return;
    try { const result = await expireOrdersAction(); setSyncError(!result.ok); if (result.ok) router.refresh(); }
    catch { setSyncError(true); }
  }, [router, protection.hasChanges]);
  useEffect(() => {
    const initial = window.setTimeout(() => void poll(), 0);
    const interval = window.setInterval(() => void poll(), 60000);
    const visible = () => void poll(); document.addEventListener("visibilitychange", visible);
    return () => { window.clearTimeout(initial); window.clearInterval(interval); document.removeEventListener("visibilitychange", visible); };
  }, [poll]);
  const href = (changes: Record<string, string>) => {
    const params = new URLSearchParams({ ...(currentCursor ? { cursor: currentCursor } : {}), ...(group ? { grupo: group } : {}), ...(paymentReview ? { pagos: "revision" } : {}), ...(urgent ? { urgente: "1" } : {}), ...(showDemo ? { demo: "1" } : {}), ...(state ? { estado: state } : {}), ...(search ? { q: search } : {}), ...(from ? { desde: from } : {}), ...(until ? { hasta: until } : {}), ...changes });
    return `/admin/pedidos?${params}`;
  };
  return <section>
    <div className={automation.due > 0 ? "order-warning" : automation.healthy ? "reservation-health" : automation.near > 0 ? "order-warning" : "reservation-health reservation-health--inactive"} role="status"><strong>{automation.due > 0 ? "Hay reservas vencidas pendientes de liberar" : automation.healthy ? "Liberación automática al día" : "Liberación con el panel cerrado: pendiente de verificar"}</strong><span>{automation.lastSuccessAt ? ` · Última ejecución automática: ${orderDate(automation.lastSuccessAt)}` : " · Sin ejecución automática registrada"}</span>{automation.due > 0 && <span> · {automation.due} pendientes de liberar</span>}
      {automation.panelLastSuccessAt && <small>Última revisión desde el panel: {orderDate(automation.panelLastSuccessAt)}. Esta revisión funciona mientras el panel está abierto.</small>}</div>
    <p><Link className="text-button" href={urgent ? "/admin/pedidos" : "/admin/pedidos?urgente=1"}>{urgent ? "Ver todos los pedidos" : `Reservas próximas a vencer o vencidas (${automation.near + automation.due})`}</Link></p>
    {notice && <Notification notice={notice} onDismiss={dismiss} />}
    {(paymentReviewCount > 0 || paymentReview) && <p className="order-warning"><Link href={href({ pagos: paymentReview ? "" : "revision", estado: "", urgente: "" })}>{paymentReview ? "Salir de la revisión de pagos" : `Pagos para revisar (${paymentReviewCount})`}</Link> · Comprobá las incidencias en Mercado Pago antes de preparar o devolver una compra.</p>}
    <div className="order-stats">
      {[{ label: "Por confirmar", value: (stats.PENDING ?? 0) + (stats.AWAITING_SHIPPING ?? 0), Icon: Clock }, { label: "Para preparar", value: (stats.PAID ?? 0) + (stats.PREPARING ?? 0), Icon: Package },
        { label: "En camino", value: stats.SHIPPED ?? 0, Icon: Package }, { label: "Entregados", value: stats.DELIVERED ?? 0, Icon: Check },
        { label: "Requieren revisión", value: stats.REVIEW ?? 0, Icon: TriangleAlert }, { label: "Devoluciones pendientes", value: refunds, Icon: Receipt }].map(({ label, value, Icon }) =>
        <div key={label}><Icon size={20} aria-hidden="true" /><strong>{value}</strong><span>{label}</span></div>)}
    </div>
    <nav className="order-view-tabs" aria-label="Vistas de pedidos">{[{ label: "Todos", value: "" }, { label: "En camino", value: "SHIPPED" }, { label: "Entregados", value: "DELIVERED" }].map((tab) => <Link key={tab.value} href={href({ estado: tab.value, urgente: "", grupo: "", cursor: "" })} aria-current={state === tab.value ? "page" : undefined}>{tab.label}</Link>)}</nav>
    {filterError && <p className="order-warning" role="alert">{filterError}</p>}
    {deliveredReport && !filterError && <section className="delivered-report" aria-label="Resultados de entregados"><strong>{deliveredReport.count} pedidos entregados · {orderMoney(deliveredReport.totalCents)}</strong>
      <p>Productos: {orderMoney(deliveredReport.subtotalCents)} · Envíos: {orderMoney(deliveredReport.shippingCents)}. Importes de todos los pedidos que coinciden con los filtros.</p><small>Las fechas filtran el día de entrega. Los contadores superiores muestran todos los pedidos.</small></section>}
    <div className="orders-toolbar"><p>El envío se registra con el importe acordado. Los pagos y devoluciones se verifican en Mercado Pago antes de registrarlos aquí.</p>
      <button type="button" className="text-button" disabled={refreshing || protection.hasChanges} onClick={async () => {
        setRefreshing(true); await poll(); setRefreshing(false);
      }}><RefreshCw size={16} aria-hidden="true" className={refreshing ? "admin-save-spinner" : ""} /> Actualizar reservas</button></div>
    {syncError && <p role="alert" className="order-warning">No se pudo actualizar la liberación de reservas. Revisá la conexión y volvé a actualizar antes de continuar.</p>}
    {showDemo && <p className="order-warning">Vista de pedidos de prueba. Las tres muestras originales no tienen reservas gestionadas y se conservan solo para consulta.</p>}
    <div className="adm-list-top"><span className="adm-result-count">{orders.length} pedidos en esta página</span><div className="adm-inline-actions"><button type="button" className="adm-secondary-button" disabled={!orders.length} onClick={() => {
      downloadAdminCsv([["Pedido","Cliente","Estado","Total ARS","Fecha"],...orders.map((order) => [order.number,order.customerName,orderLabels[order.status],(order.totalCents/100).toFixed(2),orderDate(order.createdAt)])], "orbita-pedidos-pagina.csv");
    }}><Download size={16}/> Exportar esta página</button><button type="button" className="button" onClick={() => protection.navigate(() => { setCreating(true); dismiss(); })}><Plus size={17}/> Nuevo pedido</button></div></div>
    <form key={[state,search,from,until,String(showDemo),group].join("|")} action="/admin/pedidos" method="get" className="adm-order-filters">{group && <input type="hidden" name="grupo" value={group}/>}{urgent && <input type="hidden" name="urgente" value="1"/>}{paymentReview && <input type="hidden" name="pagos" value="revision"/>}
      <div className="adm-filter-bar"><label className="adm-search-field"><Search size={17}/><input name="q" aria-label="Buscar número, cliente o teléfono" defaultValue={search} maxLength={80} placeholder="Pedido, cliente o teléfono"/></label><select name="estado" aria-label="Estado de pedidos" defaultValue={state}><option value="">Todos los estados</option>{orderStatuses.map((status) => <option key={status} value={status}>{orderLabels[status]}</option>)}</select><button type="submit" className="button">Aplicar filtros</button><Link className="text-button" href="/admin/pedidos">Limpiar</Link></div>
      <details className="adm-more-filters" open={!!from || !!until || showDemo}><summary>Fechas y pedidos de prueba</summary><div><label>Desde<input type="date" name="desde" defaultValue={from}/></label><label>Hasta<input type="date" name="hasta" defaultValue={until}/></label><label className="order-demo-toggle"><input type="checkbox" name="demo" value="1" defaultChecked={showDemo}/> Ver pedidos de prueba</label><small>{state === "DELIVERED" ? "Por fecha de entrega" : "Por fecha de creación"} · Hora de Argentina</small></div></details>
    </form>
    <section className="adm-card adm-list-card"><div className="adm-table-scroll"><table className="adm-table adm-orders-table"><caption className="sr-only">Lista de pedidos</caption><thead><tr><th>Pedido / Cliente</th><th>Estado</th><th className="adm-hide-mobile">Canal</th><th className="adm-hide-mobile">Fecha</th><th className="adm-align-right">Importe</th><th><span className="sr-only">Detalle</span></th></tr></thead><tbody>{orders.map((order) => <tr key={order.id}><td><Link className="adm-order-link" href={href({ pedido: order.id })}>{order.number}</Link><small>{order.customerName}</small>{!order.shippingQuoted && <small>Envío a cotizar</small>}</td><td><Status state={order.status}/>{order.refundPending && <small className="order-refund-badge">Devolución pendiente</small>}{order.deliveredAt && <small>Entregado {orderDate(order.deliveredAt)}</small>}</td><td className="adm-hide-mobile">{order.channel === "WEB" ? "Tienda online" : order.channel === "WHATSAPP" ? "WhatsApp" : order.channel}</td><td className="adm-hide-mobile">{orderDate(order.createdAt)}</td><td className="adm-align-right adm-money">{orderMoney(order.totalCents)}</td><td><Link href={href({ pedido: order.id })} className="adm-icon-button" aria-label={"Ver pedido " + order.number}><ChevronRight size={18}/></Link></td></tr>)}</tbody></table></div>
      {!orders.length && <div className="adm-empty"><Package size={32}/><h2>No hay pedidos con estos filtros.</h2><p>Probá otra búsqueda o creá una nueva venta.</p></div>}
      <footer className="adm-list-footer"><span>{orders.length} pedidos · Importes en ARS</span><div><Link href={href({ cursor: "", pedido: "" })}>Primera página</Link>{nextCursor && <Link href={href({ cursor: nextCursor, pedido: "" })}>Siguientes 50 →</Link>}</div></footer>
    </section>
    {(creating || detail) && <AdminDrawer title={creating ? "Nuevo pedido" : detail!.number} eyebrow={creating ? "VENTA POR WHATSAPP" : "DETALLE DEL PEDIDO"} onClose={() => { setCreating(false); router.push(href({ pedido: "", nuevo: "" }), { scroll: false }); }}>
      {creating ? <NewOrder options={options} allowDemo={allowDemo} notify={setNotice} onCancel={() => setCreating(false)} onCreated={(id, demo) => {
        setCreating(false); setNotice({ tone: "success", title: "Pedido creado", description: "Stock reservado. Revisá el vencimiento antes de solicitar el pago." });
        router.push('/admin/pedidos?pedido=' + encodeURIComponent(id) + (demo ? '&demo=1' : '')); router.refresh();
      }}/> : detail && <OrderInformation key={detail.id + '-' + detail.version} order={detail} notify={setNotice}/>}
      {notice && <Notification notice={notice} onDismiss={dismiss}/>}
    </AdminDrawer>}
  </section>;
}

function NewOrder({ options, allowDemo, notify, onCreated, onCancel }: {
  options: OrderVariantOption[]; allowDemo: boolean; notify: (notice: Notice | null) => void;
  onCreated: (id: string, demo: boolean) => void; onCancel: () => void;
}) {
  const ready = useReady();
  const guard = useUnsavedForm();
  const feedback = useFormFeedback();
  const [requestKey] = useState(() => crypto.randomUUID());
  const [demo, setDemo] = useState(false);
  const [search, setSearch] = useState("");
  const [lines, setLines] = useState<{ variantId: string; quantity: number }[]>([]);
  const [shipping, setShipping] = useState("");
  const [busy, setBusy] = useState(false);
  const available = options.filter((option) => option.isDemo === demo);
  const matches = available.filter((option) => `${option.name} ${option.sku} ${option.color} ${option.label}`.toLowerCase().includes(search.toLowerCase())).slice(0, 30);
  const subtotal = lines.reduce((sum, line) => sum + (available.find((option) => option.id === line.variantId)?.priceCents ?? 0) * line.quantity, 0);
  const shippingCents = shipping ? priceToCents(shipping) : NaN;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!ready || busy) return;
    feedback.clear(); const element = event.currentTarget;
    const form = new FormData(element);
    const service = shippingServices.find((value) => value === form.get("shippingService"));
    const parsed = createOrderSchema.safeParse({ requestKey, isDemo: demo,
      customer: { name: form.get("name"), phone: form.get("phone"), email: form.get("email") },
      delivery: { method: service ? serviceMethod(service) : undefined, shippingService: service, shippingOriginId: form.get("shippingOriginId"), postalCode: form.get("postalCode"), address: form.get("address"), city: form.get("city"), province: form.get("province"), shippingConfirmed: form.has("shippingConfirmed") },
      shippingCents, zeroShippingConfirmed: form.has("zeroShippingConfirmed"), zeroShippingReason: String(form.get("zeroShippingReason") ?? ""), expectedSubtotalCents: subtotal, reservationMinutes: Number(form.get("reservationMinutes")), notes: form.get("notes"), items: lines });
    if (!parsed.success) { feedback.report(element, parsed.error.issues, (path) => path[0] === "customer" || path[0] === "delivery" ? path[1] === "method" ? "shippingService" : String(path[1]) : path[0] === "shippingCents" ? "shipping" : path[0] === "items" ? "productSearch" : String(path[0])); notify({ tone: "error", title: "Revisá el pedido", description: "Completá o corregí los campos señalados en el formulario." }); return; }
    setBusy(true); notify(null);
    try {
      const result = await createOrderAction(parsed.data);
      if (result.ok && result.id) { guard.reset(); onCreated(result.id, demo); }
      else notify({ tone: "error", title: "No se confirmó el pedido", description: result.message });
    } catch { notify({ tone: "error", title: "Revisá la conexión", description: "No pudimos confirmar la creación. Conservamos la solicitud para evitar duplicados al reintentar." }); }
    finally { setBusy(false); }
  }
  return <form method="post" className="admin-product-form order-create" noValidate onChangeCapture={guard.markDirty} onSubmit={submit} aria-busy={busy}>
    <span className="eyebrow">VENTA POR WHATSAPP</span><h2>Armá el pedido.</h2>{feedback.summary}
    <p className="admin-form-hint">Los precios se vuelven a verificar al guardar. Solo se reserva stock propio; no se envía ningún mensaje al cliente.</p>
    <fieldset disabled={busy}><legend>Cliente y entrega</legend>
      <div className="admin-fields"><label>Nombre y apellido<input name="name" {...feedback.attributes("name")} required minLength={3} maxLength={120} autoComplete="name" /></label>
        <label>Teléfono con código de país<input name="phone" {...feedback.attributes("phone")} type="tel" required minLength={10} maxLength={25} autoComplete="tel" placeholder="Código de país, área y número" /></label>
        <label>Email (opcional)<input name="email" {...feedback.attributes("email")} type="email" maxLength={254} autoComplete="email" /></label>
        <label>Despachar desde<select name="shippingOriginId" defaultValue="san-miguel">{shippingOrigins.map((origin) => <option key={origin.id} value={origin.id}>{origin.name} · {origin.postalLabel}</option>)}</select></label>
      <label>Servicio de entrega<select name="shippingService" {...feedback.attributes("shippingService")} defaultValue="" required><option value="">Elegí el servicio</option>{shippingServices.map((service) => <option key={service} value={service}>{shippingServiceLabels[service]}</option>)}</select></label>
        <label>Dirección y número<input name="address" {...feedback.attributes("address")} required minLength={5} maxLength={250} autoComplete="street-address" /></label>
        <label>Localidad<input name="city" {...feedback.attributes("city")} required minLength={2} maxLength={100} /></label>
        <label>Provincia<input name="province" {...feedback.attributes("province")} required minLength={2} maxLength={100} /></label>
        <label>Código postal<input name="postalCode" {...feedback.attributes("postalCode")} required maxLength={8} autoComplete="postal-code" /></label></div>
    </fieldset>
    <fieldset disabled={busy}><legend>Productos</legend>
      {allowDemo && <label className="order-check"><input type="checkbox" checked={demo} onChange={(event) => { setDemo(event.target.checked); setLines([]); }} /> Pedido de prueba en desarrollo</label>}
      <label>Buscar producto, color o SKU<input name="productSearch" {...feedback.attributes("productSearch")} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar en el catálogo publicado" /></label>
      {!available.length && <p className="order-warning">No hay artículos publicados con stock propio disponibles para este pedido. Revisá el catálogo y las existencias.</p>}
      <div className="order-product-picker">{matches.map((option) => <button type="button" key={option.id} disabled={option.available < 1 || lines.some((line) => line.variantId === option.id)} onClick={() => { guard.markDirty(); setLines((all) => [...all, { variantId: option.id, quantity: 1 }]); }}>
        <span><strong>{option.name}</strong><small>{option.color} · {option.label} · {option.sku}</small></span><span>{orderMoney(option.priceCents)}<small>{option.available} disponibles</small></span><Plus size={17} aria-hidden="true" />
      </button>)}</div>
      {lines.map((line) => { const option = available.find((candidate) => candidate.id === line.variantId); return <div className="order-selected-line" key={line.variantId}>
        <span><strong>{option?.name ?? "Artículo ya no disponible"}</strong><small>{option?.sku}</small></span>
        <label>Cantidad<input type="number" min={1} max={Math.min(100, option?.available ?? 0)} required value={line.quantity} onChange={(event) => setLines((all) => all.map((item) => item.variantId === line.variantId ? { ...item, quantity: Number(event.target.value) } : item))} /></label>
        <b>{orderMoney((option?.priceCents ?? 0) * line.quantity)}</b><button type="button" className="text-button" aria-label={`Quitar ${option?.name}`} onClick={() => { guard.markDirty(); setLines((all) => all.filter((item) => item.variantId !== line.variantId)); }}><X size={18} /></button>
      </div>; })}
    </fieldset>
    <fieldset disabled={busy}><legend>Importes y reserva</legend><div className="admin-fields">
      <label>Envío acordado (ARS)<input name="shipping" {...feedback.attributes("shipping")} value={shipping} onChange={(event) => setShipping(event.target.value)} inputMode="decimal" pattern="[0-9]+([.,][0-9]{1,2})?" required placeholder="Ingresá 0 solo si el envío es sin cargo" /></label>
      <label>Reserva de stock<select name="reservationMinutes" {...feedback.attributes("reservationMinutes")} defaultValue="120"><option value="30">30 minutos</option><option value="120">2 horas</option><option value="360">6 horas</option><option value="1440">24 horas</option></select></label></div>
      {shipping.trim() !== "" && shippingCents === 0 && <ZeroShippingFields feedback={feedback} />}
      <label className="order-check"><input type="checkbox" name="shippingConfirmed" {...feedback.attributes("shippingConfirmed")} required /> Confirmé el costo y la modalidad de entrega con el cliente.</label>
      <label>Notas internas<textarea name="notes" {...feedback.attributes("notes")} rows={3} maxLength={1000} /></label>
      <div className="order-totals"><p><span>Productos</span><strong>{orderMoney(subtotal)}</strong></p><p><span>Envío</span><strong>{Number.isFinite(shippingCents) ? orderMoney(shippingCents) : "A completar"}</strong></p>
        <p><span>Total ARS</span><strong>{Number.isFinite(shippingCents) ? orderMoney(subtotal + shippingCents) : "A completar"}</strong></p></div>
    </fieldset>
    <div className="admin-form-actions"><button className="button" disabled={!ready || busy || !lines.length || lines.some((line) => !available.some((option) => option.id === line.variantId))}>{busy && <LoaderCircle size={18} className="admin-save-spinner" aria-hidden="true" />}{busy ? "Reservando…" : "Crear pedido y reservar stock"}</button>
      <button type="button" className="text-button" disabled={busy} onClick={() => guard.navigate(onCancel)}>Cancelar</button></div>
  </form>;
}

const actionLabels: Record<OrderCommand["action"], string> = {
  PAYMENT_REVIEWED: "Registrar revisión de pago",
  PACK: "Preparar envío",
  REOPEN: "Retomar solicitud",
  QUOTE: "Confirmar envío",
  PAY: "Registrar pago verificado", PREPARE: "Iniciar preparación", SHIP: "Registrar despacho", DELIVER: "Confirmar entrega",
  CANCEL: "Cancelar pedido", REASSIGN: "Asignar stock y confirmar", REFUND: "Registrar devolución verificada",
};
function OrderInformation({ order, notify }: { order: OrderDetail; notify: (notice: Notice | null) => void }) {
  const [packageRefreshing, setPackageRefreshing] = useState(false);
  const [action, setAction] = useState<OrderCommand["action"] | null>(null);
  const [commandKey, setCommandKey] = useState("");
  const [busy, setBusy] = useState(false);
  const ready = useReady();
  const guard = useUnsavedForm();
  const feedback = useFormFeedback();
  const router = useRouter();
  const actions = (Object.keys(actionLabels) as OrderCommand["action"][]).filter((candidate) => candidate !== "PACK" && mayTransition(order.status, candidate) &&
    (!order.paymentTest || ["QUOTE", "CANCEL", "PAYMENT_REVIEWED"].includes(candidate)) &&
    (candidate !== "PAYMENT_REVIEWED" || order.delivery?.mercadoPagoAttention?.active === true) &&
    (candidate !== "REASSIGN" || order.reservationStatus === "RELEASED") &&
    (candidate !== "REFUND" || order.refundPending) && (candidate !== "REOPEN" || !order.payments.length) && (candidate !== "PAY" || order.shippingQuoted));
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!ready || busy || packageRefreshing || !action) return;
    feedback.clear(); const element = event.currentTarget; const form = new FormData(element);
    const common = { orderId: order.id, version: order.version, requestKey: commandKey, action };
    const preparation = {
      parcelSource: form.get("parcelSource") ?? "MANUAL",
      shippingOriginId: form.get("shippingOriginId"), postalCode: form.get("postalCode"), postalCodeReviewed: form.has("postalCodeReviewed"),
      parcels: Array.from({ length: Math.min(10, Number(form.get("parcelCount"))) }, (_, index) => Object.fromEntries(
        ["weightGrams", "heightCm", "widthCm", "lengthCm"].map((key) => [key, Number(form.get(`parcel-${index}-${key}`))]))),
      notes: form.get("packingNotes"), measurementsConfirmed: form.has("measurementsConfirmed"),
    };
    const service = shippingServices.find((value) => value === form.get("shippingService"));
    const data = action === "PAY" || action === "REFUND" ? { ...common, reference: form.get("reference"), amountCents: priceToCents(String(form.get("amount"))), verified: form.has("verified") }
      : action === "QUOTE" ? { ...common, preparation, shippingService: service, shippingCents: priceToCents(String(form.get("shipping"))), method: service ? serviceMethod(service) : undefined, shippingOriginId: form.get("shippingOriginId"), postalCode: form.get("postalCode"), postalCodeReviewed: form.has("postalCodeReviewed"), confirmed: form.has("confirmed"), zeroShippingConfirmed: form.has("zeroShippingConfirmed"), zeroShippingReason: String(form.get("zeroShippingReason") ?? "") }
      : action === "PACK" ? { ...common, preparation }
      : action === "REOPEN" ? { ...common, confirmed: form.has("confirmed") }
      : action === "CANCEL" ? { ...common, note: form.get("note") }
      : action === "PAYMENT_REVIEWED" ? { ...common, note: form.get("note"), verified: form.has("verified") }
      : action === "SHIP" ? { ...common, carrier: form.get("carrier"), trackingCode: form.get("trackingCode"), handedToCarrier: form.has("handedToCarrier") }
      : action === "DELIVER" ? { ...common, receivedBy: String(form.get("receivedBy") ?? ""), note: String(form.get("note") ?? ""), buyerReceiptConfirmed: form.has("buyerReceiptConfirmed") } : common;
    const parsed = orderCommandSchema.safeParse(data);
    if (!parsed.success) { feedback.report(element, parsed.error.issues, (path) => path[0] === "preparation"
      ? path[1] === "parcels" ? `parcel-${String(path[2])}-${String(path[3])}` : path[1] === "notes" ? "packingNotes" : String(path[1])
      : path[0] === "method" ? "shippingService" : path[0] === "amountCents" ? "amount" : path[0] === "shippingCents" ? "shipping" : String(path[0])); notify({ tone: "error", title: "Revisá la operación", description: "Completá o corregí los campos señalados en el formulario." }); return; }
    setBusy(true); notify(null);
    try {
      const result = await changeOrderAction(parsed.data);
      notify({ tone: result.ok ? "success" : "error", title: result.ok ? "Pedido actualizado" : "No se confirmó el cambio", description: result.message });
      if (result.ok) { guard.reset(); setAction(null); router.refresh(); }
    } catch { notify({ tone: "error", title: "Revisá la conexión", description: "Actualizá el historial antes de repetir una operación. La solicitud conserva su identificador para evitar duplicados." }); }
    finally { setBusy(false); }
  }
  return <article className="order-detail">
    <header><div><span className="eyebrow">{order.isDemo ? "PEDIDO DE PRUEBA" : order.channel === "WEB" ? "PEDIDO DE TIENDA" : "PEDIDO POR WHATSAPP"}</span><h2>{order.number}</h2><p>{orderDate(order.createdAt)}</p></div><Status state={order.status} /></header>
    <OrderCompletion order={order} />
    {order.paymentTest && <p className="order-warning"><strong>Compra de prueba.</strong> El pago se verifica con Mercado Pago en modo prueba. No modifica stock real ni representa una venta. No se preparan despachos reales desde esta ficha.</p>}
    {order.delivery?.mercadoPagoAttention?.active && <p className="order-warning" role="alert"><strong>Pago para revisar.</strong> {order.delivery.mercadoPagoAttention.message}</p>}
    {order.reservationStatus === "ACTIVE" && order.reservationExpiresAt && <div className="order-reservation"><Clock size={19} aria-hidden="true" /><span>{order.paymentTest ? "Prueba vigente hasta" : "Unidades reservadas hasta"} <strong>{orderDate(order.reservationExpiresAt)}</strong></span></div>}
    {!order.shippingQuoted && <p className="order-warning">El cliente creó la solicitud desde la tienda. Cotizá el envío y confirmá su importe con el cliente antes de registrar un pago.</p>}
    {!order.shippingQuoted && (order.delivery?.postalCodePending || !order.delivery?.postalCode) && <p className="order-warning">Código postal pendiente. Consultalo con el domicilio completo y registralo al confirmar el envío.</p>}
    {order.status === "REVIEW" && <p className="order-warning">{order.paymentTest ? "El pago de prueba requiere revisión. Podés cancelar este ensayo sin modificar stock ni devolver dinero real." : "El pago está registrado, pero el pedido no tiene stock asignado. Comprobá disponibilidad para confirmarlo o cancelalo y gestioná la devolución."}</p>}
    {order.refundPending && <p className="order-warning">Hay una devolución de dinero pendiente. Realizala en Mercado Pago y registrá aquí la referencia cuando esté verificada.</p>}
    <div className="order-info-grid"><section><h3>Cliente</h3><strong>{order.customerName}</strong><p>{order.customerPhone}</p>{order.customerEmail && <p>{order.customerEmail}</p>}</section>
      <section><h3>Entrega{order.shippingQuoted ? "" : " a confirmar"}</h3>{order.delivery?.shippingService && <p><strong>{shippingServices.includes(order.delivery.shippingService as typeof shippingServices[number]) ? shippingServiceLabels[order.delivery.shippingService as typeof shippingServices[number]] : order.delivery.shippingService}</strong></p>}<p>{order.delivery?.address ?? "Sin dirección registrada"}</p><p>{order.delivery?.city} · {order.delivery?.province}</p><p>Código postal: {order.delivery?.postalCodePending || !order.delivery?.postalCode ? "Pendiente de revisión" : order.delivery.postalCode}</p>{order.delivery?.recipientDni && <p>DNI del destinatario: {order.delivery.recipientDni}</p>}<p>Despacho desde: {order.shippingQuoted ? shippingOriginName(order.delivery?.shippingOriginId) : "A definir al confirmar el envío"}</p><p>{order.delivery?.addressReview === "CUSTOMER_CONFIRMED" ? "Dirección sugerida seleccionada por el comprador." : order.delivery?.addressReview === "CUSTOMER_ENTERED" ? "Dirección ingresada por el comprador." : "Dirección pendiente de revisión del equipo."}</p>
        {order.carrier && <p><strong>{order.carrier}</strong> · {order.trackingCode ?? "Reparto local sin código"}</p>}</section></div>
    {!order.paymentTest && /^\d{10,15}$/.test(order.customerPhone.replace(/\D/g, "")) && <p><a className="button" href={"https://wa.me/" + order.customerPhone.replace(/\D/g, "") + "?text=" + encodeURIComponent(orderWhatsappMessage(order))} target="_blank" rel="noopener noreferrer">Contactar por WhatsApp</a></p>}
    {order.trackingCode && order.carrier?.toLocaleLowerCase("es").includes("correo") && <OrderCorreoTracking orderId={order.id} version={order.version}/>}
    <section className="order-lines"><h3>Detalle del pedido</h3>{order.items.map((item) => <div key={item.id}><span><strong>{item.productName}</strong><small>{item.variantLabel} · {item.color} · {item.sku}</small><small>{item.quantity} × {orderMoney(item.unitPriceCents)} · {order.status === "DELIVERED" ? "Plazo informado" : "Preparación"}: {item.leadDays} días hábiles</small></span><b>{orderMoney(item.quantity * item.unitPriceCents)}</b></div>)}</section>
    <div className="order-totals"><p><span>Productos</span><strong>{orderMoney(order.subtotalCents)}</strong></p><p><span>Envío acordado</span><strong>{order.shippingQuoted ? orderMoney(order.shippingCents) : "A cotizar"}</strong></p><p><span>{order.shippingQuoted ? "Total ARS" : "Subtotal de productos"}</span><strong>{orderMoney(order.totalCents)}</strong></p></div>
    {order.notes && <section className="order-internal-note"><h3>Notas internas</h3><p>{order.notes}</p></section>}
    <button type="button" className="text-button order-copy" onClick={async () => {
      try { await navigator.clipboard.writeText([`Pedido ${order.number}`, ...order.items.map((item) => `${item.quantity} × ${item.productName} · ${item.color}: ${orderMoney(item.quantity * item.unitPriceCents)}`), order.shippingQuoted ? `Envío: ${orderMoney(order.shippingCents)}` : "Envío a cotizar", `${order.shippingQuoted ? "Total" : "Subtotal de productos"}: ${orderMoney(order.totalCents)}`, order.reservationExpiresAt && order.reservationStatus === "ACTIVE" ? `Reserva hasta ${orderDate(order.reservationExpiresAt)}` : ""].filter(Boolean).join("\n"));
        notify({ tone: "success", title: "Resumen copiado", description: "Podés pegarlo en tu conversación con el cliente. No se envió ningún mensaje." });
      } catch { notify({ tone: "error", title: "No se pudo copiar", description: "Revisá el permiso de portapapeles del navegador." }); }
    }}><Copy size={16} aria-hidden="true" /> Copiar resumen para el cliente</button>
    {order.shipmentPreparation && <section className="shipment-summary"><h3>Envío preparado</h3>
      <p>{shippingOriginName(order.shipmentPreparation.shippingOriginId)} → CP {order.shipmentPreparation.postalCode}</p>
      <ul>{order.shipmentPreparation.parcels.map((parcel, index) => <li key={index}>Bulto {index + 1}: {parcel.weightGrams} g · {parcel.heightCm} × {parcel.widthCm} × {parcel.lengthCm} cm (alto × ancho × largo)</li>)}</ul>
      {order.shipmentPreparation.notes && <p>{order.shipmentPreparation.notes}</p>}
      <small>Preparación guardada el {orderDate(order.shipmentPreparation.preparedAt)} · {order.shipmentPreparation.parcelSource && order.shipmentPreparation.parcelSource !== "MANUAL" ? "Paquete del producto" : "Medidas del equipo"}.</small>
      {miCorreoPackageNotice(order.shipmentPreparation.parcels) && <p className="order-warning">{miCorreoPackageNotice(order.shipmentPreparation.parcels)}</p>}
      {order.managed && order.status === "AWAITING_SHIPPING" && !action && <ShipmentQuote orderId={order.id} version={order.version} />}
    </section>}
    {!order.shipmentPreparation && order.packageSuggestion && order.status === "AWAITING_SHIPPING" && <section className="shipment-summary">
      <h3>Bulto completado desde el producto</h3>
      <p>{order.packageSuggestion.parcel.weightGrams} g · {order.packageSuggestion.parcel.heightCm} × {order.packageSuggestion.parcel.widthCm} × {order.packageSuggestion.parcel.lengthCm} cm (alto × ancho × largo).</p>
      <p>Una unidad · {order.packageSuggestion.sku}. En Confirmar envío ya encontrarás estos datos cargados.</p>
      {miCorreoPackageNotice([order.packageSuggestion.parcel]) && <p className="order-warning">{miCorreoPackageNotice([order.packageSuggestion.parcel])}</p>}
    </section>}
    {(order.status !== "DELIVERED" || order.delivery?.mercadoPagoAttention?.active) && <section className="order-operations"><h3>Próxima acción</h3>
      {!order.managed ? <p>Esta muestra es de solo lectura. Creá un pedido de prueba nuevo para comprobar reservas y estados.</p> : <>
        {!action && <div className="order-action-buttons">{actions.map((candidate) => <button key={candidate} type="button" className={candidate === "CANCEL" ? "order-danger-button" : "button"} onClick={() => { feedback.clear(); setCommandKey(crypto.randomUUID()); setAction(candidate); }}>{actionLabels[candidate]}</button>)}
          {!actions.length && <p>El pedido completó este circuito. Los cambios posteriores al despacho requieren gestionar una devolución.</p>}</div>}
        {action && <form method="post" className="order-command-form" noValidate onChangeCapture={guard.markDirty} onSubmit={submit} aria-busy={busy}><h4>{actionLabels[action]}</h4>{feedback.summary}<fieldset disabled={busy}>
          {action === "PACK" && <ShipmentFields order={order} feedback={feedback} markDirty={guard.markDirty} refreshPackage={refreshProductPackageAction} onRefreshingChange={setPackageRefreshing} />}
          {(action === "PAY" || action === "REFUND") && <><p>Importe total del pedido: <strong>{orderMoney(order.totalCents)}</strong>. Este registro no opera sobre Mercado Pago.</p>
            <label>Referencia de la operación<input name="reference" {...feedback.attributes("reference")} required minLength={6} maxLength={80} autoComplete="off" /></label>
            <label>Importe {action === "PAY" ? "acreditado" : "devuelto"} (ARS)<input name="amount" {...feedback.attributes("amount")} required inputMode="decimal" pattern="[0-9]+([.,][0-9]{1,2})?" /></label>
            <label className="order-check"><input name="verified" {...feedback.attributes("verified")} type="checkbox" required /> Verifiqué la operación y su importe en Mercado Pago.</label></>}
          {action === "QUOTE" && <><p>Revisá el paquete y elegí el servicio. Al confirmar, guardaremos todo junto y renovaremos la reserva para coordinar el pago.</p>
            <ShipmentFields order={order} feedback={feedback} markDirty={guard.markDirty} refreshPackage={refreshProductPackageAction} onRefreshingChange={setPackageRefreshing} confirming />
            <ShippingCostFields feedback={feedback} /></>}
          {action === "REOPEN" && <><p>Se comprobarán precios y stock antes de reservar nuevamente. Si cambió un precio, será necesario crear una nueva solicitud con el cliente.</p><label className="order-check"><input type="checkbox" name="confirmed" {...feedback.attributes("confirmed")} required /> El cliente confirmó que quiere retomar la solicitud.</label></>}
          {action === "CANCEL" && <><p>Se liberarán las reservas o se restituirá el stock que aún no fue despachado. Si hubo pago, quedará una devolución pendiente.</p><label>Motivo de cancelación<textarea name="note" {...feedback.attributes("note")} required minLength={5} maxLength={500} rows={3} /></label></>}
          {action === "PAYMENT_REVIEWED" && <><p>Resolvé primero la incidencia en Mercado Pago. Este registro deja constancia y no ejecuta devoluciones ni modifica stock.</p>
            <label>Resultado y referencia de la revisión<textarea name="note" {...feedback.attributes("note")} required minLength={5} maxLength={500} rows={3} /></label>
            <label className="order-check"><input type="checkbox" name="verified" {...feedback.attributes("verified")} required /> Verifiqué y resolví la incidencia en Mercado Pago.</label></>}
          {action === "SHIP" && <DispatchFields order={order} feedback={feedback} />}
          {action === "REASSIGN" && <p>Se comprobará el stock disponible y se descontarán las unidades para atender este pago tardío. Si falta algún artículo, la operación completa se rechazará.</p>}
          {action === "PREPARE" && <p>Confirmá que el pedido entra en preparación. El pago y la salida de stock ya quedaron registrados.</p>}
          {action === "DELIVER" && <><p>Usá este paso cuando el comprador haya recibido su pedido. Dejarlo en Correo Argentino corresponde a Registrar despacho.</p>
            <label>Quién recibió (opcional)<input name="receivedBy" {...feedback.attributes("receivedBy")} maxLength={120} /></label>
            <label>Constancia o detalle de entrega (opcional)<textarea name="note" {...feedback.attributes("note")} maxLength={500} rows={2} /></label>
            <label className="order-check"><input name="buyerReceiptConfirmed" {...feedback.attributes("buyerReceiptConfirmed")} type="checkbox" required /> Verifiqué que el comprador o su destinatario recibió el pedido.</label></>}
          <div className="admin-form-actions"><button className="button" disabled={!ready || busy || packageRefreshing}>{busy ? <LoaderCircle size={17} className="admin-save-spinner" aria-hidden="true" /> : <Check size={17} aria-hidden="true" />}{busy ? "Guardando…" : "Confirmar operación"}</button><button type="button" className="text-button" disabled={busy || packageRefreshing} onClick={() => guard.navigate(() => setAction(null))}>Volver</button></div>
        </fieldset></form>}
      </>}
    </section>}
    {!!order.payments.length && <section className="order-payments"><h3>Pagos registrados</h3>{order.payments.map((payment) => <p key={payment.reference}><strong>{payment.status === "REFUNDED" ? "Devuelto" : payment.status === "APPROVED" ? order.paymentTest ? "Aprobado de prueba" : "Acreditado" : "Pendiente"}</strong> · {orderMoney(payment.amountCents)}<small>{payment.reference} · {payment.provider === "MERCADOPAGO_MANUAL" ? "Verificación manual" : payment.provider === "MERCADOPAGO_ORDERS" ? "Mercado Pago · Verificación automática" : payment.provider === "MERCADOPAGO_TEST" ? "Mercado Pago · Simulación" : payment.provider}</small></p>)}</section>}
    <section className="order-timeline"><h3>Historial</h3>{order.events.length ? <ol>{order.events.map((event) => <li key={event.id}><div><strong>{orderEventLabels[event.action] ?? orderLabels[event.toStatus]}</strong><time dateTime={event.createdAt}>{orderDate(event.createdAt)}</time></div><p>{event.note}</p><small>{event.system ? "Sistema" : "Administración"}</small></li>)}</ol> : <p>Este pedido no tiene eventos operativos registrados.</p>}</section>
  </article>;
}
