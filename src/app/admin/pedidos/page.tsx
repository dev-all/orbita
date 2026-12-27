import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import type { Prisma } from "@/generated/prisma/client";
import { adminAccess } from "@/lib/admin-access";
import { getDb } from "@/lib/db";
import { readShipmentPreparation } from "@/lib/shipment-preparation";
import { packageProductSelect, resolveProductPackage } from "@/lib/product-package";
import { orderStatuses } from "@/lib/order-policy";
import { orderDateRange, reservationHealth } from "@/lib/order-report";
import type { OrderDetail, OrderSummary } from "@/lib/order-view";
import { OrdersWorkspace } from "@/components/orders-workspace";
import { isPaymentTestOrder, paymentTestOrdersEnabled } from "@/lib/payment-test-order";

export const metadata = { title: "Pedidos" };
export default async function OrdersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const access = await adminAccess();
  if (access.status !== "allowed" || process.env.CATALOG_SOURCE !== "database") return <main id="contenido" className="container information-page">
    <h1>Acceso a pedidos</h1><p>Ingresá con una cuenta autorizada para consultar y gestionar los pedidos de la tienda.</p>
    <Link className="button" href="/admin/ingresar">Acceso administrativo</Link>
  </main>;
  const query = await searchParams;
  const text = (key: string, max = 100) => typeof query[key] === "string" ? query[key].slice(0, max) : "";
  const state = orderStatuses.find((status) => status === text("estado"));
  const search = text("q", 80).trim();
  const demo = text("demo") === "1";
  const cursor = text("cursor");
  const urgent = text("urgente") === "1";
  const paymentReview = text("pagos") === "revision";
  const from = text("desde", 32); const until = text("hasta", 32);
  const dateFilter = orderDateRange(from, until, state);
  const now = new Date(); const soon = new Date(now.getTime() + 120 * 60000);
  const db = getDb();
  const where: Prisma.OrderWhereInput = { isDemo: demo,
    ...(paymentReview ? { deliveryAddress: { path: ["mercadoPagoAttention", "active"], equals: true } } : {}),
    ...(dateFilter.error ? { id: { in: [] } } : from || until ? { [dateFilter.field]: dateFilter.range } : {}),
    ...(urgent ? { reservationStatus: "ACTIVE", reservationExpiresAt: { lte: soon } } : {}), ...(state ? { status: state } : {}), ...(search ? { OR: [
    { number: { contains: search, mode: "insensitive" } }, { customerName: { contains: search, mode: "insensitive" } },
    { customerPhone: { contains: search } },
  ] } : {}) };
  const [records, grouped, refunds, variants, health, due, near, delivered, paymentReviewCount] = await Promise.all([
    db.order.findMany({ where, orderBy: [...(state === "DELIVERED" ? [{ deliveredAt: { sort: "desc" as const, nulls: "last" as const } }] : []), { createdAt: "desc" }, { id: "desc" }], take: 51, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}) }),
    db.order.groupBy({ by: ["status"], where: { isDemo: demo }, _count: true }),
    db.order.count({ where: { isDemo: demo, refundPending: true } }),
    db.variant.findMany({ where: { active: true, sourcing: "STOCK", priceCents: { gt: 0 }, product: { active: true } }, include: { product: true }, orderBy: { sku: "asc" }, take: 500 }),
    db.operationHealth.findMany({ where: { id: { in: ["reservations:worker", "reservations:cron", "reservations:panel"] } } }),
    db.order.count({ where: { isDemo: demo, reservationStatus: "ACTIVE", reservationExpiresAt: { lte: now } } }),
    db.order.count({ where: { isDemo: demo, reservationStatus: "ACTIVE", reservationExpiresAt: { gt: now, lte: soon } } }),
    state === "DELIVERED" ? db.order.aggregate({ where, _count: true, _sum: { totalCents: true, subtotalCents: true, shippingCents: true } }) : null,
    db.order.count({ where: { isDemo: demo, deliveryAddress: { path: ["mercadoPagoAttention", "active"], equals: true } } }),
  ]);
  const orders: OrderSummary[] = records.slice(0, 50).map((order) => ({
    id: order.id, number: order.number, status: order.status, customerName: order.customerName ?? "Cliente sin nombre registrado",
    totalCents: order.totalCents, createdAt: order.createdAt.toISOString(), reservationExpiresAt: order.reservationExpiresAt?.toISOString() ?? null,
    shippedAt: order.shippedAt?.toISOString() ?? null, deliveredAt: order.deliveredAt?.toISOString() ?? null,
    reservationStatus: order.reservationStatus, refundPending: order.refundPending, isDemo: order.isDemo,
    version: order.version, managed: !!order.createdBy,
    shippingQuoted: order.shippingQuoted, channel: order.channel,
  }));
  const selectedId = text("pedido") || orders[0]?.id;
  const selected = selectedId ? await db.order.findFirst({ where: { id: selectedId, isDemo: demo },
    include: { customer: true, items: { orderBy: { sku: "asc" }, include: { variant: { select: { product: { select: packageProductSelect } } } } }, payments: true, events: { orderBy: { createdAt: "desc" }, take: 100 } } }) : null;
  const detail: OrderDetail | null = selected ? {
    paymentTest: isPaymentTestOrder(selected),
    id: selected.id, number: selected.number, status: selected.status, customerName: selected.customerName ?? selected.customer.name,
    customerPhone: selected.customerPhone ?? selected.customer.phone ?? "Sin teléfono", customerEmail: selected.customerEmail,
    totalCents: selected.totalCents, subtotalCents: selected.subtotalCents, shippingCents: selected.shippingCents,
    createdAt: selected.createdAt.toISOString(), reservationExpiresAt: selected.reservationExpiresAt?.toISOString() ?? null,
    shippedAt: selected.shippedAt?.toISOString() ?? null, deliveredAt: selected.deliveredAt?.toISOString() ?? null,
    reservationStatus: selected.reservationStatus, refundPending: selected.refundPending, isDemo: selected.isDemo,
    version: selected.version, managed: !!selected.createdBy, notes: selected.notes, carrier: selected.carrier, trackingCode: selected.trackingCode,
    shippingQuoted: selected.shippingQuoted, channel: selected.channel,
    delivery: selected.deliveryAddress as OrderDetail["delivery"],
    shipmentPreparation: readShipmentPreparation(selected.deliveryAddress),
    packageSuggestion: resolveProductPackage(selected.deliveryAddress, selected.items),
    items: selected.items.map(({ id, productName, sku, color, variantLabel, quantity, unitPriceCents, leadDays }) => ({ id, productName, sku, color, variantLabel, quantity, unitPriceCents, leadDays })),
    payments: selected.payments.map((payment) => ({ provider: payment.provider, reference: payment.externalId, status: payment.status, amountCents: payment.amountCents })),
    events: selected.events.map((event) => ({ id: event.id, action: event.action, toStatus: event.toStatus, note: event.note, createdAt: event.createdAt.toISOString(), system: event.actorId.startsWith("SYSTEM:") })),
  } : null;
  const stats = Object.fromEntries(grouped.map((group) => [group.status, group._count]));
  return <main id="contenido" className="container admin-page orders-page">
    {paymentTestOrdersEnabled() && <p><Link className="button" href="/admin/compra-de-prueba">Probar una compra completa</Link></p>}
    <div className="section-title"><div><span className="eyebrow">VENTAS Y OPERACIÓN</span><h1>Cada pedido, bajo control.</h1>
      <p>Tienda online y WhatsApp · Stock propio · Pagos registrados por el equipo</p></div><UserButton /></div>
    <OrdersWorkspace orders={orders} detail={detail} stats={stats} refunds={refunds} urgent={urgent}
      paymentReview={paymentReview} paymentReviewCount={paymentReviewCount}
      from={from} until={until} filterError={dateFilter.error || null}
      deliveredReport={delivered ? { count: delivered._count, totalCents: delivered._sum.totalCents ?? 0, subtotalCents: delivered._sum.subtotalCents ?? 0, shippingCents: delivered._sum.shippingCents ?? 0 } : null}
      automation={{ ...reservationHealth(health, now), due, near }}
      options={variants.map((variant) => ({ id: variant.id, sku: variant.sku, name: variant.product.name, color: variant.color,
        label: variant.label, priceCents: variant.priceCents, available: Math.max(0, variant.stock - variant.reserved), isDemo: variant.product.isDemo }))}
      allowDemo={false} showDemo={demo} state={state ?? ""} search={search}
      nextCursor={records.length > 50 ? orders[49].id : null} />
  </main>;
}
