import "server-only";
import { createHash, randomUUID } from "node:crypto";
import type { Prisma, PrismaClient, OrderStatus } from "@/generated/prisma/client";
import { mayTransition, reservationExpired, type CreateOrder, type OrderCommand } from "./order-policy";
import { initialReservationMinutes, paymentReservationMinutes } from "./reservation-config";
import { readShipmentPreparation, type ShipmentPreparation } from "./shipment-preparation";
import { serviceCarrier } from "./order-logistics";
import { miCorreoPackageNotice } from "./shipping-package-policy";
import { readPaymentIntent, readPreviousPaymentIntents, type MercadoPagoOrder } from "./mercadopago";
import { captureProductPackage, currentProductPackage, packageProductSelect, resolveProductPackage, sameParcel } from "./product-package";
import { isPaymentTestOrder, paymentTestMarker, paymentTestOrdersEnabled } from "./payment-test-order";

type Tx = Prisma.TransactionClient;
export class OrderError extends Error {}
const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const include = { items: true, payments: true } as const;
type ManagedOrder = Prisma.OrderGetPayload<{ include: typeof include }>;

async function checkedPreparation(tx: Tx, order: ManagedOrder, preparation: ShipmentPreparation) {
  const parcelSource = preparation.parcelSource ?? "MANUAL";
  if (parcelSource !== "MANUAL") {
    let suggestion = parcelSource === "ORDER_SNAPSHOT" ? resolveProductPackage(order.deliveryAddress, order.items) : null;
    if (parcelSource === "CURRENT_CATALOG" && order.items.length === 1 && order.items[0].quantity === 1) {
      const variant = await tx.variant.findUnique({ where: { id: order.items[0].variantId }, select: { product: { select: packageProductSelect } } });
      suggestion = currentProductPackage([{ ...order.items[0], variant }]);
    }
    if (!suggestion || suggestion.source !== parcelSource || preparation.parcels.length !== 1 || !sameParcel(preparation.parcels[0], suggestion.parcel))
      throw new OrderError("El paquete del producto cambió o no corresponde a una sola unidad. Actualizá sus datos o elegí ajustar las medidas manualmente.");
  }
  return { ...preparation, parcelSource };
}

async function lockInventoryProducts(tx: Tx, variantIds: string[]) {
  const variants = await tx.variant.findMany({ where: { id: { in: variantIds } }, select: { productId: true } });
  // Match the catalogue editor's product -> variant locking order. Inventory changes
  // also invalidate open editors so an old stock value cannot undo a sale.
  for (const productId of [...new Set(variants.map((variant) => variant.productId))].sort()) {
    await tx.$executeRaw`UPDATE "Product" SET "updatedAt" = GREATEST(CURRENT_TIMESTAMP, "updatedAt" + INTERVAL '1 millisecond') WHERE id = ${productId}`;
  }
}

async function lockOrder(tx: Tx, id: string, skipLocked = false) {
  const rows = skipLocked
    ? await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Order" WHERE id = ${id} FOR UPDATE SKIP LOCKED`
    : await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Order" WHERE id = ${id} FOR UPDATE`;
  if (!rows.length) return null;
  return tx.order.findUnique({ where: { id }, include });
}

async function release(tx: Tx, order: ManagedOrder) {
  if (isPaymentTestOrder(order)) return;
  await lockInventoryProducts(tx, order.items.map((item) => item.variantId));
  for (const item of [...order.items].sort((a, b) => a.variantId.localeCompare(b.variantId))) {
    const changed = await tx.variant.updateMany({ where: { id: item.variantId, reserved: { gte: item.quantity } },
      data: { reserved: { decrement: item.quantity } } });
    if (changed.count !== 1) throw new OrderError("La reserva no coincide con el inventario. Revisá el pedido antes de continuar.");
  }
}

async function commit(tx: Tx, order: ManagedOrder, reacquire = false, productsLocked = false) {
  if (isPaymentTestOrder(order)) return;
  if (!productsLocked) await lockInventoryProducts(tx, order.items.map((item) => item.variantId));
  for (const item of [...order.items].sort((a, b) => a.variantId.localeCompare(b.variantId))) {
    const changed = reacquire
      ? await tx.$executeRaw`UPDATE "Variant" SET stock = stock - ${item.quantity}
          WHERE id = ${item.variantId} AND stock - reserved >= ${item.quantity} AND sourcing = 'STOCK'`
      : await tx.$executeRaw`UPDATE "Variant" SET stock = stock - ${item.quantity}, reserved = reserved - ${item.quantity}
          WHERE id = ${item.variantId} AND stock >= ${item.quantity} AND reserved >= ${item.quantity}`;
    if (changed !== 1) throw new OrderError("No hay stock propio suficiente para confirmar todos los artículos.");
    await tx.stockMovement.create({ data: { variantId: item.variantId, quantity: -item.quantity,
      reason: "ORDER_SALE", reference: `sale:${order.id}:${item.variantId}` } });
  }
}

async function restore(tx: Tx, order: ManagedOrder) {
  if (isPaymentTestOrder(order)) return;
  await lockInventoryProducts(tx, order.items.map((item) => item.variantId));
  for (const item of [...order.items].sort((a, b) => a.variantId.localeCompare(b.variantId))) {
    await tx.variant.update({ where: { id: item.variantId }, data: { stock: { increment: item.quantity } } });
    await tx.stockMovement.create({ data: { variantId: item.variantId, quantity: item.quantity,
      reason: "ORDER_CANCEL_RESTORE", reference: `restore:${order.id}:${item.variantId}` } });
  }
}

export async function expireReservations(db: PrismaClient, limit = 25, now = new Date(), variantIds?: string[]) {
  const due = await db.order.findMany({ where: { status: { in: ["PENDING", "AWAITING_SHIPPING"] }, reservationStatus: "ACTIVE", reservationExpiresAt: { lte: now },
    ...(variantIds ? { items: { some: { variantId: { in: variantIds } } } } : {}) },
    select: { id: true }, orderBy: { reservationExpiresAt: "asc" }, take: Math.min(Math.max(limit, 1), 100) });
  let expired = 0;
  for (const candidate of due) {
    const changed = await db.$transaction(async (tx) => {
      const order = await lockOrder(tx, candidate.id, true);
      if (!order || !["PENDING", "AWAITING_SHIPPING"].includes(order.status) || order.reservationStatus !== "ACTIVE" || !reservationExpired(order.reservationExpiresAt, now)) return false;
      await release(tx, order);
      await tx.order.update({ where: { id: order.id }, data: { status: "EXPIRED", reservationStatus: "RELEASED", version: { increment: 1 } } });
      await tx.orderEvent.create({ data: { orderId: order.id, action: "RESERVATION_EXPIRED", actorId: "SYSTEM:EXPIRY",
        fromStatus: order.status, toStatus: "EXPIRED", note: isPaymentTestOrder(order) ? "Venció la prueba. No se modificó inventario real." : "Venció la reserva. Las unidades volvieron a estar disponibles." } });
      return true;
    }, { maxWait: 10000, timeout: 15000 });
    if (changed) expired++;
  }
  return expired;
}

type ManagedOrderInput = Omit<CreateOrder, "delivery"> & { delivery: Omit<CreateOrder["delivery"], "method"> & { method?: CreateOrder["delivery"]["method"]; postalCodePending?: boolean } };
export async function createManagedOrder(db: PrismaClient, input: ManagedOrderInput, actorId: string, now = new Date(), source?: { channel: "WEB"; tokenHash: string; paymentTest?: true }) {
  if (!actorId) throw new OrderError("Falta la identidad del administrador.");
  if (!source && !input.delivery.method) throw new OrderError("Definí la modalidad de entrega del pedido.");
  const paymentTest = source?.paymentTest === true;
  if (paymentTest && (!input.isDemo || !paymentTestOrdersEnabled() || actorId.startsWith("SYSTEM:")))
    throw new OrderError("La compra de prueba requiere una sesión administrativa y el modo de prueba habilitado.");
  if (input.isDemo && !paymentTest && process.env.APP_ENV !== "development") throw new OrderError("Los pedidos de prueba solo se habilitan en desarrollo.");
  const data = { ...input, items: [...input.items].sort((a, b) => a.variantId.localeCompare(b.variantId)) };
  const requestHash = hash(source ? { actorId, data, source } : { actorId, data });
  if (!paymentTest) await expireReservations(db, 25, now, data.items.map((item) => item.variantId));
  const existing = await db.order.findUnique({ where: { requestKey: data.requestKey } });
  if (existing) {
    if (existing.requestHash !== requestHash) throw new OrderError("Esta solicitud ya creó otro pedido. Recargá el panel para revisarlo.");
    return existing.id;
  }
  try {
    return await db.$transaction(async (tx) => {
      if (!paymentTest) await lockInventoryProducts(tx, data.items.map((item) => item.variantId));
      const variants = await tx.variant.findMany({ where: { id: { in: data.items.map((item) => item.variantId) } }, include: { product: true } });
      if (variants.length !== data.items.length) throw new OrderError("Uno de los artículos ya no existe.");
      let subtotalCents = 0;
      const lines = [];
      for (const item of data.items) {
        const variant = variants.find((candidate) => candidate.id === item.variantId)!;
        if (!variant.active || !variant.product.active || variant.product.isDemo !== (paymentTest ? false : data.isDemo) || variant.priceCents <= 0)
          throw new OrderError("Revisá los productos: deben estar publicados, con precio y pertenecer al modo seleccionado.");
        if (variant.sourcing !== "STOCK") throw new OrderError("Este módulo reserva únicamente stock propio. Los artículos bajo pedido requieren confirmar abastecimiento.");
        subtotalCents += variant.priceCents * item.quantity;
        const changed = paymentTest ? (variant.stock - variant.reserved >= item.quantity ? 1 : 0) : await tx.$executeRaw`UPDATE "Variant" SET reserved = reserved + ${item.quantity}
          WHERE id = ${variant.id} AND active = true AND sourcing = 'STOCK' AND "priceCents" = ${variant.priceCents}
          AND stock - reserved >= ${item.quantity}`;
        if (changed !== 1) throw new OrderError(`No hay disponibilidad suficiente o cambió el artículo ${variant.sku}. Recargá antes de continuar.`);
        lines.push({ productName: variant.product.name, sku: variant.sku, color: variant.color, variantLabel: variant.label,
          quantity: item.quantity, unitPriceCents: variant.priceCents, leadDays: variant.leadDays,
          sourcing: variant.sourcing, variantId: variant.id });
      }
      const totalCents = subtotalCents + data.shippingCents;
      if (subtotalCents !== data.expectedSubtotalCents) throw new OrderError("Los precios cambiaron. Revisá el importe actualizado antes de crear el pedido.");
      if (!Number.isSafeInteger(totalCents) || totalCents > 999999999) throw new OrderError("El importe supera el máximo permitido para un pedido.");
      const customerData = { name: data.customer.name, email: data.customer.email, phone: data.customer.phone, isDemo: data.isDemo };
      const customer = paymentTest ? await tx.customer.create({ data: { name: data.customer.name, isDemo: true } }) : data.customer.email
        ? await tx.customer.upsert({ where: { email: data.customer.email }, update: {}, create: customerData })
        : await tx.customer.create({ data: customerData });
      const id = paymentTest ? `TEST-${randomUUID()}` : randomUUID();
      const productPackageSnapshot = captureProductPackage(data.items.map((item) => {
        const variant = variants.find((candidate) => candidate.id === item.variantId)!;
        return { ...item, sku: variant.sku, productName: variant.product.name, variant };
      }), now);
      const order = await tx.order.create({ data: {
        id, number: `${paymentTest ? "PRUEBA" : "ORB"}-${now.toISOString().slice(0, 10).replaceAll("-", "")}-${randomUUID().slice(0, 8).toUpperCase()}`,
        channel: source ? "WEB" : "WHATSAPP", currency: "ARS", status: source ? "AWAITING_SHIPPING" : "PENDING", isDemo: data.isDemo,
        shippingQuoted: !source, publicTokenHash: source?.tokenHash,
        customerId: customer.id, customerName: data.customer.name, customerPhone: data.customer.phone,
        customerEmail: data.customer.email, deliveryAddress: {
          ...data.delivery, ...(source ? { shippingConfirmed: false, postalCodeReviewed: false } : {}),
          ...(!source && data.shippingCents === 0 ? { zeroShippingReason: data.zeroShippingReason ?? "" } : {}),
          ...(data.customer.dni ? { recipientDni: data.customer.dni } : {}),
          ...(productPackageSnapshot ? { productPackageSnapshot } : {}),
          ...(paymentTest ? { paymentTest: paymentTestMarker } : {}),
        },
        subtotalCents, shippingCents: data.shippingCents, totalCents,
        reservationStatus: "ACTIVE", reservationExpiresAt: new Date(now.getTime() + data.reservationMinutes * 60000),
        requestKey: data.requestKey, requestHash, createdBy: actorId, notes: data.notes,
        items: { create: lines },
        events: { create: { action: "ORDER_CREATED", actorId, toStatus: source ? "AWAITING_SHIPPING" : "PENDING", note: paymentTest ? "Compra de prueba creada por administración con productos del catálogo. No se reservaron ni descontaron existencias reales. Confirmá el envío y su importe para probar el pago." : source ? `Pedido de tienda creado. Envío pendiente de cotizar; reserva por ${data.reservationMinutes} minutos.` : `Pedido de WhatsApp creado. Stock reservado por ${data.reservationMinutes} minutos.` } },
      } });
      return order.id;
    }, { maxWait: 10000, timeout: 20000 });
  } catch (error) {
    // A concurrent retry can lose the unique-key race; its stock updates rolled back.
    const duplicate = await db.order.findUnique({ where: { requestKey: data.requestKey } }).catch(() => null);
    if (duplicate?.requestHash === requestHash) return duplicate.id;
    throw error;
  }
}

export async function changeManagedOrder(db: PrismaClient, command: OrderCommand, actorId: string, now = new Date()) {
  if (!actorId) throw new OrderError("Falta la identidad del administrador.");
  const requestHash = hash({ actorId, command });
  return db.$transaction(async (tx) => {
    const order = await lockOrder(tx, command.orderId);
    if (!order) throw new OrderError("El pedido no existe.");
    const previous = await tx.orderEvent.findUnique({ where: { requestKey: command.requestKey } });
    if (previous) {
      if (previous.orderId !== order.id || previous.requestHash !== requestHash) throw new OrderError("La solicitud ya se utilizó. Recargá el pedido.");
      return order.status;
    }
    if (!order.createdBy || order.reservationStatus === "NONE") throw new OrderError("Este pedido histórico no tiene una reserva gestionada. Creá una nueva solicitud para reservar unidades.");
    if (order.version !== command.version) throw new OrderError("El pedido cambió. Recargá para ver su estado actual.");
    if (!mayTransition(order.status, command.action)) throw new OrderError("La acción no corresponde al estado actual del pedido.");
    const paymentTest = isPaymentTestOrder(order);
    if (paymentTest && !["QUOTE", "PACK", "CANCEL", "PAYMENT_REVIEWED"].includes(command.action))
      throw new OrderError("Este pedido prueba el envío y el pago simulado. La acreditación se verifica con Mercado Pago; no se preparan entregas ni operaciones de dinero reales.");
    const paymentAttention = (order.deliveryAddress as { mercadoPagoAttention?: { active?: boolean } } | null)?.mercadoPagoAttention;
    if (paymentAttention?.active && ["PAY", "PREPARE", "SHIP", "REASSIGN"].includes(command.action))
      throw new OrderError("Revisá y resolvé la incidencia de pago antes de continuar con esta operación.");
    let status: OrderStatus = order.status;
    let reservationStatus = order.reservationStatus;
    let note = "";
    const changes: Prisma.OrderUpdateInput = {};
    const approved = order.payments.find((payment) => payment.status === "APPROVED");
    if (command.action === "PAYMENT_REVIEWED") {
      const delivery = (order.deliveryAddress ?? {}) as Prisma.JsonObject;
      const attention = delivery.mercadoPagoAttention as Prisma.JsonObject | undefined;
      if (attention?.active !== true) throw new OrderError("El pedido no tiene una revisión de pago pendiente.");
      changes.deliveryAddress = { ...delivery, mercadoPagoAttention: { ...attention, active: false, resolvedAt: now.toISOString(), resolution: command.note } };
      note = `Revisión de pago resuelta manualmente por administración: ${command.note}`;
    } else if (command.action === "PACK") {
      if (order.reservationStatus !== "ACTIVE" || reservationExpired(order.reservationExpiresAt, now))
        throw new OrderError("La reserva venció. Retomá la solicitud antes de preparar el envío.");
      const { parcelSource } = await checkedPreparation(tx, order, command.preparation);
      changes.deliveryAddress = { ...(order.deliveryAddress as Prisma.JsonObject),
        postalCode: command.preparation.postalCode, postalCodePending: false, postalCodeReviewed: true,
        shipmentPreparation: { ...command.preparation, parcelSource, preparedAt: now.toISOString() } };
      note = `Preparación del envío registrada: ${command.preparation.parcels.length} bulto(s), peso total ${command.preparation.parcels.reduce((sum, parcel) => sum + parcel.weightGrams, 0)} g. ${parcelSource === "MANUAL" ? "Medidas ingresadas por el equipo." : "Paquete reutilizado del producto."} No se contrató transporte ni se modificó el importe.`;
    } else if (command.action === "REOPEN") {
      if (order.payments.length || reservationStatus !== "RELEASED") throw new OrderError("Este pedido tiene pagos o reservas que requieren revisión.");
      await lockInventoryProducts(tx, order.items.map((item) => item.variantId));
      for (const item of [...order.items].sort((a, b) => a.variantId.localeCompare(b.variantId))) {
        const variant = await tx.variant.findUnique({ where: { id: item.variantId }, include: { product: true } });
        if (!variant?.active || !variant.product.active || variant.product.isDemo !== order.isDemo || variant.priceCents !== item.unitPriceCents || variant.priceCents <= 0)
          throw new OrderError("Cambió un producto o su precio. Creá una nueva solicitud con la selección actualizada y acordala con el cliente.");
        const reserved = await tx.$executeRaw`UPDATE "Variant" SET reserved = reserved + ${item.quantity} WHERE id = ${item.variantId} AND sourcing = 'STOCK' AND stock - reserved >= ${item.quantity}`;
        if (reserved !== 1) throw new OrderError("No hay disponibilidad suficiente para retomar todos los artículos.");
      }
      reservationStatus = "ACTIVE"; status = order.shippingQuoted ? "PENDING" : "AWAITING_SHIPPING";
      const minutes = order.shippingQuoted ? paymentReservationMinutes() : initialReservationMinutes();
      changes.reservationExpiresAt = new Date(now.getTime() + minutes * 60000);
      note = `Solicitud retomada con confirmación del cliente. Precios y stock comprobados; reserva por ${minutes} minutos.`;
    } else if (command.action === "QUOTE") {
      if (order.reservationStatus !== "ACTIVE" || reservationExpired(order.reservationExpiresAt, now)) throw new OrderError("La reserva venció. Revisá el pedido antes de cotizar el envío.");
      const saved = readShipmentPreparation(order.deliveryAddress);
      const automatic = resolveProductPackage(order.deliveryAddress, order.items);
      const supplied = command.preparation ?? (saved ? { ...saved, shippingOriginId: command.shippingOriginId, postalCode: command.postalCode } : automatic ? {
        parcelSource: automatic.source, parcels: [automatic.parcel], notes: "", measurementsConfirmed: true as const,
        shippingOriginId: command.shippingOriginId, postalCode: command.postalCode, postalCodeReviewed: true as const,
      } : null);
      if (!supplied) throw new OrderError("Completá los datos del bulto al confirmar el envío.");
      if (!command.preparation && !saved && automatic && miCorreoPackageNotice([automatic.parcel]))
        throw new OrderError("Revisá y confirmá las medidas del paquete antes de confirmar el envío.");
      if (supplied.shippingOriginId !== command.shippingOriginId || supplied.postalCode !== command.postalCode)
        throw new OrderError("El origen y el código postal deben coincidir con los del paquete.");
      // Saved parcels are historical measurements, not a claim about today's catalogue.
      const matchesSaved = saved && supplied.parcelSource === saved.parcelSource && supplied.parcels.length === saved.parcels.length &&
        supplied.parcels.every((parcel, index) => sameParcel(parcel, saved.parcels[index]));
      const preparation = matchesSaved ? supplied : await checkedPreparation(tx, order, supplied);
      if (order.subtotalCents + command.shippingCents > 999999999) throw new OrderError("Revisá el importe del envío.");
      changes.shippingCents = command.shippingCents; changes.totalCents = order.subtotalCents + command.shippingCents;
      changes.shippingQuoted = true;
      changes.deliveryAddress = { ...(order.deliveryAddress as Prisma.JsonObject), method: command.method,
        ...(command.shippingService ? { shippingService: command.shippingService } : {}),
        zeroShippingReason: command.shippingCents === 0 ? command.zeroShippingReason ?? "" : null,
        shippingOriginId: command.shippingOriginId, postalCode: command.postalCode, postalCodePending: false, postalCodeReviewed: true, shippingConfirmed: true,
        shipmentPreparation: { ...preparation, preparedAt: now.toISOString() } };
      const minutes = paymentReservationMinutes();
      changes.reservationExpiresAt = new Date(now.getTime() + minutes * 60000);
      status = "PENDING"; note = `Paquete, modalidad y costo de envío confirmados con el cliente. ${preparation.parcels.length} bulto(s). Reserva renovada por ${minutes} minutos.${command.shippingCents === 0 ? " Costo cero confirmado expresamente; motivo guardado en el envío." : ""}`;
    } else if (command.action === "PAY") {
      const checkout = readPaymentIntent(order.deliveryAddress);
      if (checkout?.providerId && Date.parse(checkout.expiresAt) > now.getTime())
        throw new OrderError("Este pedido tiene un enlace de pago online vigente. Verificá su estado en Mercado Pago antes de registrar una operación manual.");
      if (!order.shippingQuoted) throw new OrderError("Confirmá el envío antes de registrar un pago.");
      if (approved || order.payments.some((payment) => payment.status === "REFUNDED")) throw new OrderError("Este pedido ya tiene un pago registrado.");
      if (command.amountCents !== order.totalCents) throw new OrderError("El importe acreditado debe coincidir exactamente con el total del pedido.");
      await tx.payment.create({ data: { orderId: order.id, provider: "MERCADOPAGO_MANUAL", externalId: `mp:${command.reference}`,
        status: "APPROVED", amountCents: command.amountCents } });
      if (order.status === "PENDING" && reservationStatus === "ACTIVE" && !reservationExpired(order.reservationExpiresAt, now)) {
        await commit(tx, order); status = "PAID"; reservationStatus = "COMMITTED";
        note = "Acreditación verificada manualmente en Mercado Pago. Se confirmó la salida de stock.";
      } else {
        if (reservationStatus === "ACTIVE") await release(tx, order);
        reservationStatus = "RELEASED"; status = "REVIEW";
        note = "Pago registrado fuera de una reserva vigente. Revisar disponibilidad o gestionar devolución en Mercado Pago.";
      }
    } else if (command.action === "REASSIGN") {
      if (!approved || reservationStatus !== "RELEASED") throw new OrderError("Falta un pago acreditado para resolver la revisión.");
      await commit(tx, order, true); status = "PAID"; reservationStatus = "COMMITTED";
      note = "Se comprobó stock disponible y se asignaron las unidades al pedido pagado.";
    } else if (command.action === "CANCEL") {
      if (reservationStatus === "ACTIVE") await release(tx, order);
      if (reservationStatus === "COMMITTED") await restore(tx, order);
      reservationStatus = "RELEASED"; status = "CANCELLED";
      changes.refundPending = !paymentTest && !!approved;
      note = paymentTest ? `${command.note} · Pedido de prueba cancelado, sin cambios en stock ni devolución de dinero real.` : `${command.note}${approved ? " · Stock restituido si correspondía. Devolución de dinero pendiente en Mercado Pago." : " · Reserva liberada."}`;
    } else if (command.action === "REFUND") {
      if (!approved || !order.refundPending || command.amountCents !== order.totalCents) throw new OrderError("Revisá el pago, el importe y la devolución pendiente.");
      await tx.payment.update({ where: { id: approved.id }, data: { status: "REFUNDED" } });
      changes.refundPending = false; changes.refundReference = command.reference;
      note = "Devolución total verificada y registrada manualmente. Este registro no ejecutó una transferencia.";
    } else if (command.action === "PREPARE") {
      status = "PREPARING"; note = "Comenzó la preparación del pedido.";
    } else if (command.action === "SHIP") {
      const address = order.deliveryAddress as { method?: string; shippingService?: string } | null;
      if ((address?.method === "NATIONAL" || address?.shippingService === "CORREO_ARGENTINO") && !command.trackingCode) throw new OrderError("Completá el código de seguimiento del transportista.");
      status = "SHIPPED"; changes.carrier = serviceCarrier(address?.shippingService) ?? command.carrier; changes.trackingCode = command.trackingCode || null;
      changes.shippedAt = now; note = "Pedido entregado al transportista o repartidor.";
    } else if (command.action === "DELIVER") {
      status = "DELIVERED"; changes.deliveredAt = now;
      changes.deliveryAddress = { ...(order.deliveryAddress as Prisma.JsonObject), deliveryConfirmation: {
        receivedBy: command.receivedBy, note: command.note, source: "ADMIN_MANUAL", confirmedAt: now.toISOString(),
      } };
      note = "Recepción por el comprador confirmada manualmente por administración.";
    }
    await tx.order.update({ where: { id: order.id }, data: { ...changes, status, reservationStatus, version: { increment: 1 } } });
    await tx.orderEvent.create({ data: { orderId: order.id, actorId, action: command.action,
      fromStatus: order.status, toStatus: status, note, requestKey: command.requestKey, requestHash } });
    return status;
  }, { maxWait: 10000, timeout: 20000 });
}

/** Only an authenticated API response may enter this reconciliation boundary. */
export async function reconcileMercadoPagoOrder(db: PrismaClient, resource: MercadoPagoOrder, suppliedDate?: Date, environment: "test" | "production" = "production") {
  if (resource.id.startsWith("ORDTST") !== (environment === "test")) return "ignored";
  return db.$transaction(async (tx) => {
    const order = await lockOrder(tx, resource.externalReference);
    const now = suppliedDate ?? new Date();
    if (!order || !order.createdBy) return "ignored";
    const paymentTest = isPaymentTestOrder(order);
    if (environment === "test" ? !paymentTest : order.isDemo) return "ignored";
    const delivery = (order.deliveryAddress ?? {}) as Prisma.JsonObject;
    const intents = [readPaymentIntent(delivery), ...readPreviousPaymentIntents(delivery)];
    const intent = intents.find((candidate) => candidate?.providerId === resource.id);
    if (!intent || (intent.environment ?? "production") !== environment ||
      (environment === "test" && (!intent.sellerId || intent.sellerId !== resource.sellerId || (intent.applicationId && intent.applicationId !== resource.applicationId)))) return "ignored";
    const externalId = `mp-order:${resource.id}`;
    const recorded = order.payments.find((payment) => payment.externalId === externalId);
    async function attention(message: string) {
      const fingerprint = hash({ id: resource.id, status: resource.status, detail: resource.statusDetail, amount: resource.amountCents });
      const previous = delivery.mercadoPagoAttention as Prisma.JsonObject | undefined;
      if (previous?.fingerprint === fingerprint) return "review";
      const detail = `${message} Orden de Mercado Pago: ${resource.id}.`;
      await tx.order.update({ where: { id: order!.id }, data: { deliveryAddress: { ...delivery,
        mercadoPagoAttention: { active: true, fingerprint, message: detail, recordedAt: now.toISOString() } }, version: { increment: 1 } } });
      await tx.orderEvent.create({ data: { orderId: order!.id, action: "PAYMENT_ATTENTION", actorId: "SYSTEM:MERCADOPAGO",
        fromStatus: order!.status, toStatus: order!.status, note: detail } });
      return "review";
    }
    if (!resource.approved) {
      if ((recorded || order.payments.some((payment) => payment.status === "APPROVED")) && /refund|chargeback|charged_back/.test(`${resource.status} ${resource.statusDetail}`))
        return attention("Mercado Pago informa una devolución o un contracargo. Revisá el movimiento y su resolución; el inventario no se modificó.");
      if (paymentTest && !recorded) {
        const fingerprint = hash({ id: resource.id, status: resource.status, detail: resource.statusDetail });
        const previous = delivery.paymentTestResult as Prisma.JsonObject | undefined;
        if (previous?.fingerprint !== fingerprint) {
          const state = ["failed", "canceled", "cancelled", "expired"].includes(resource.status) ? "rejected" : "pending";
          await tx.order.update({ where: { id: order.id }, data: { deliveryAddress: { ...delivery, paymentTestResult: { state, fingerprint } }, version: { increment: 1 } } });
          await tx.orderEvent.create({ data: { orderId: order.id, action: "TEST_PAYMENT_STATUS", actorId: "SYSTEM:MERCADOPAGO", fromStatus: order.status, toStatus: order.status,
            note: state === "rejected" ? "Mercado Pago rechazó el intento de pago de prueba. No se registró una venta ni se modificó stock." : "Mercado Pago informa un pago de prueba todavía pendiente. No se considera acreditado." } });
        }
      }
      return "pending";
    }
    if (recorded) return "duplicate";
    if (resource.currency !== order.currency || resource.amountCents !== intent.amountCents || resource.paidCents !== intent.amountCents || resource.amountCents !== order.totalCents)
      return attention("La acreditación informada no coincide con el total acordado. Revisá el pago antes de preparar el pedido.");
    const approved = order.payments.find((payment) => payment.status === "APPROVED");
    if (approved?.provider === "MERCADOPAGO_MANUAL" && resource.paymentReferences.some((reference) => approved.externalId === `mp:${reference}`))
      return "duplicate";
    await tx.payment.create({ data: { orderId: order.id, provider: paymentTest ? "MERCADOPAGO_TEST" : "MERCADOPAGO_ORDERS", externalId, status: "APPROVED", amountCents: resource.paidCents } });
    if (approved || order.payments.some((payment) => payment.status === "REFUNDED"))
      return attention("Hay otra acreditación para un pedido con un pago ya registrado. Revisá ambas operaciones en Mercado Pago; no se volvió a descontar stock.");
    let status: OrderStatus = "REVIEW";
    let reservationStatus = order.reservationStatus;
    let note = "Pago acreditado en Mercado Pago. Revisá la vigencia de la reserva, la disponibilidad o cualquier incidencia previa antes de preparar el pedido.";
    if (order.shippingQuoted && order.status === "PENDING" && reservationStatus === "ACTIVE" && !reservationExpired(order.reservationExpiresAt, now) &&
      (delivery.mercadoPagoAttention as Prisma.JsonObject | undefined)?.active !== true && intent.expiresAt === order.reservationExpiresAt?.toISOString()) {
      if (!paymentTest) await lockInventoryProducts(tx, order.items.map((item) => item.variantId));
      const variants = paymentTest ? [] : await tx.variant.findMany({ where: { id: { in: order.items.map((item) => item.variantId) } }, select: { id: true, stock: true, reserved: true, sourcing: true } });
      const sufficient = paymentTest || order.items.every((item) => variants.some((variant) => variant.id === item.variantId && variant.sourcing === "STOCK" && variant.stock >= item.quantity && variant.reserved >= item.quantity));
      if (sufficient) {
        await commit(tx, order, false, true); status = "PAID"; reservationStatus = "COMMITTED";
        note = paymentTest ? "Pago de prueba aprobado y verificado con Mercado Pago. No se cobró dinero ni se modificaron existencias reales." : "Pago acreditado y verificado automáticamente con Mercado Pago. Se confirmó una única salida de stock.";
      } else {
        note = "Pago acreditado registrado. El inventario no coincide con la reserva; revisá existencias antes de preparar o cancelar. No se descontaron unidades.";
        await tx.order.update({ where: { id: order.id }, data: { deliveryAddress: { ...delivery, mercadoPagoAttention: {
          active: true, fingerprint: hash({ id: resource.id, issue: "INVENTORY" }), message: note, recordedAt: now.toISOString(),
        } } } });
      }
    } else {
      if (reservationStatus === "ACTIVE") await release(tx, order);
      reservationStatus = "RELEASED";
    }
    await tx.order.update({ where: { id: order.id }, data: { status, reservationStatus, version: { increment: 1 } } });
    await tx.orderEvent.create({ data: { orderId: order.id, action: "PAY", actorId: "SYSTEM:MERCADOPAGO", fromStatus: order.status, toStatus: status,
      note, requestKey: `mp-order:${resource.id}:credited`, requestHash: hash({ id: resource.id, amount: resource.paidCents }) } });
    return status;
  }, { maxWait: 5000, timeout: 10000 });
}
