import "server-only";
import { createHash, randomUUID } from "node:crypto";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { OrderError, reconcileMercadoPagoOrder } from "./order-service";
import { buildMercadoPagoOrder, MercadoPagoError, MercadoPagoWebhookError, mercadoPagoRequest, mercadoPagoSignatureIssue, mercadoPagoPayerEmail, readPaymentIntent, readPreviousPaymentIntents,
  webhookSchema, type MercadoPagoConfig, type PaymentIntent, type PaymentTransport } from "./mercadopago";
import { accessTokenSchema } from "./store-order-policy";
import { readRequestJson } from "./request-json";
import { isPaymentTestOrder, paymentTestOrdersEnabled } from "./payment-test-order";

function eligible(order: { id: string; status: string; reservationStatus: string; reservationExpiresAt: Date | null; shippingQuoted: boolean;
  currency: string; totalCents: number; customerEmail: string | null; isDemo: boolean; createdBy: string | null; deliveryAddress: unknown; payments: { status: string }[] }, now: Date, environment: "test" | "production") {
  const attention = (order.deliveryAddress as { mercadoPagoAttention?: { active?: boolean } } | null)?.mercadoPagoAttention;
  return !!order.createdBy && (environment === "test" ? paymentTestOrdersEnabled() && isPaymentTestOrder(order) : !order.isDemo) && order.status === "PENDING" && order.reservationStatus === "ACTIVE" &&
    !!order.reservationExpiresAt && order.reservationExpiresAt.getTime() > now.getTime() + 120000 && order.shippingQuoted &&
    order.currency === "ARS" && order.totalCents > 0 && !!mercadoPagoPayerEmail(order.customerEmail) && !attention?.active && !order.payments.some((payment) => ["APPROVED", "REFUNDED"].includes(payment.status));
}
export async function startMercadoPagoCheckout(db: PrismaClient, config: MercadoPagoConfig, token: string, siteUrl: string,
  transport: PaymentTransport = fetch, now: () => Date = () => new Date()) {
  if (!config.sellerId || (config.environment === "production" ? !config.applicationId : !paymentTestOrdersEnabled()))
    throw new MercadoPagoError("DISABLED", "El entorno de pago no está habilitado para esta solicitud.");
  if (!accessTokenSchema.safeParse(token).success) throw new OrderError("No encontramos la solicitud.");
  const canonical = new URL(siteUrl);
  if (canonical.protocol !== "https:" || canonical.username || canonical.password || canonical.pathname !== "/" || canonical.search || canonical.hash)
    throw new MercadoPagoError("DISABLED", "Falta habilitar la dirección de pago de la tienda.");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  // The intent is persisted before the network call. Retries reuse its exact body/key.
  const prepared = await db.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Order" WHERE "publicTokenHash" = ${tokenHash} FOR UPDATE`;
    const order = rows[0] ? await tx.order.findUnique({ where: { id: rows[0].id }, include: { payments: true, items: true } }) : null;
    const date = now();
    if (!order || !eligible(order, date, config.environment)) throw new OrderError("Revisá el modo del pedido, el envío confirmado y la vigencia antes de pagar.");
    const previous = readPaymentIntent(order.deliveryAddress);
    const same = previous && previous.amountCents === order.totalCents && previous.expiresAt === order.reservationExpiresAt!.toISOString() && previous.origin === canonical.origin &&
      (previous.applicationId ?? null) === config.applicationId && previous.sellerId === config.sellerId && (previous.environment ?? "production") === config.environment;
    if (same && (previous.providerId || date.getTime() - Date.parse(previous.createdAt) <= 30000)) return { order, intent: previous };
    const intent: PaymentIntent = { key: randomUUID(), createdAt: date.toISOString(), expiresAt: order.reservationExpiresAt!.toISOString(),
      amountCents: order.totalCents, origin: canonical.origin, environment: config.environment,
      ...(config.applicationId ? { applicationId: config.applicationId } : {}), sellerId: config.sellerId! };
    const previousIntents = readPreviousPaymentIntents(order.deliveryAddress);
    if (previous?.providerId && !previousIntents.some((item) => item.providerId === previous.providerId)) previousIntents.push(previous);
    if (previousIntents.length > 20) throw new OrderError("El pedido requiere revisión antes de preparar otro enlace.");
    await tx.order.update({ where: { id: order.id }, data: { deliveryAddress: { ...(order.deliveryAddress as Prisma.JsonObject),
      mercadoPagoCheckout: { ...intent }, mercadoPagoPreviousCheckouts: previousIntents.map((item) => ({ ...item })) }, version: { increment: 1 } } });
    await tx.orderEvent.create({ data: { orderId: order.id, action: "CHECKOUT_STARTED", actorId: "SYSTEM:MERCADOPAGO", fromStatus: order.status,
      toStatus: order.status, note: "El comprador solicitó preparar el enlace de pago del total confirmado." } });
    return { order, intent };
  }, { timeout: 10000, maxWait: 5000 });
  if (prepared.intent.checkoutUrl && prepared.intent.providerId) return prepared.intent.checkoutUrl;
  const providerOrder = await mercadoPagoRequest(config, "/v1/orders", buildMercadoPagoOrder(prepared.intent, prepared.order, token), prepared.intent.key, transport);
  if (!providerOrder.checkoutUrl || providerOrder.externalReference !== prepared.order.id || providerOrder.amountCents !== prepared.intent.amountCents || providerOrder.approved)
    throw new MercadoPagoError("RESPONSE", "No pudimos verificar el enlace de pago. Contactá a la tienda.");
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${prepared.order.id} FOR UPDATE`;
    const order = await tx.order.findUniqueOrThrow({ where: { id: prepared.order.id }, include: { payments: true } });
    const intent = readPaymentIntent(order.deliveryAddress);
    if (!intent || intent.key !== prepared.intent.key) throw new OrderError("La solicitud cambió. Actualizá la página antes de pagar.");
    if (intent.providerId && intent.providerId !== providerOrder.id) throw new OrderError("El enlace de pago requiere revisión.");
    if (!eligible(order, now(), config.environment) || order.totalCents !== prepared.intent.amountCents || order.reservationExpiresAt?.toISOString() !== intent.expiresAt)
      throw new OrderError("La solicitud cambió o su reserva está por vencer. Contactá a la tienda antes de pagar.");
    if (!intent.providerId) {
      await tx.order.update({ where: { id: order.id }, data: { deliveryAddress: { ...(order.deliveryAddress as Prisma.JsonObject),
        mercadoPagoCheckout: { ...intent, providerId: providerOrder.id, checkoutUrl: providerOrder.checkoutUrl! } }, version: { increment: 1 } } });
      await tx.orderEvent.create({ data: { orderId: order.id, action: "CHECKOUT_READY", actorId: "SYSTEM:MERCADOPAGO", fromStatus: order.status,
        toStatus: order.status, note: "Enlace de Mercado Pago preparado. El pedido queda pendiente de acreditación; no se registró un cobro." } });
    }
    return providerOrder.checkoutUrl!;
  }, { timeout: 10000, maxWait: 5000 });
}

export async function receiveMercadoPagoWebhook(request: Request, config: MercadoPagoConfig,
  reconcile: typeof reconcileMercadoPagoOrder, db: () => PrismaClient, transport: PaymentTransport = fetch) {
  const query = new URL(request.url).searchParams;
  const signatureIssue = mercadoPagoSignatureIssue(request.headers, query, config.webhookSecret);
  if (signatureIssue)
    throw new MercadoPagoWebhookError("AUTH", signatureIssue, "La notificación no está autorizada.");
  const parsed = webhookSchema.safeParse(await readRequestJson(request, 65536));
  if (!parsed.success || parsed.data.data.id !== query.get("data.id") || (query.has("type") && query.get("type") !== "order"))
    throw new MercadoPagoWebhookError("INPUT", "INVALID_PAYLOAD", "La notificación no corresponde a una orden válida.");
  const event = parsed.data;
  if ((config.applicationId && event.application_id !== config.applicationId) || (config.sellerId && event.user_id !== config.sellerId))
    throw new MercadoPagoWebhookError("AUTH", "IDENTITY_MISMATCH", "La notificación no corresponde a esta tienda.");
  if (config.environment === "test") {
    if (event.live_mode) throw new MercadoPagoWebhookError("INPUT", "ENVIRONMENT_MISMATCH", "El entorno de prueba no procesa pagos reales.");
    if (paymentTestOrdersEnabled()) {
      const client = db();
      const hintedId = /^TEST-[a-f0-9-]{36}$/.test(event.data.external_reference ?? "") ? event.data.external_reference : undefined;
      const order = await client.order.findFirst({ where: { isDemo: true, id: { startsWith: "TEST-" }, OR: [
        { deliveryAddress: { path: ["mercadoPagoCheckout", "providerId"], equals: event.data.id } }, ...(hintedId ? [{ id: hintedId }] : []),
      ] },
        select: { id: true, isDemo: true, deliveryAddress: true } });
      if (order && isPaymentTestOrder(order)) {
        const resource = await mercadoPagoRequest(config, `/v1/orders/${event.data.id}`, undefined, undefined, transport);
        if (resource.id !== event.data.id || resource.externalReference !== order.id || resource.sellerId !== event.user_id || resource.applicationId !== event.application_id)
          throw new MercadoPagoWebhookError("AUTH", "IDENTITY_MISMATCH", "La notificación no corresponde a esta prueba.");
        const outcome = await reconcile(client, resource, undefined, "test");
        return { received: true, test: true, applied: outcome === "PAID", duplicate: outcome === "duplicate" };
      }
    }
    return { received: true, test: true, applied: false };
  }
  if (!event.live_mode) return { received: true, ignored: true };
  const resource = await mercadoPagoRequest(config, `/v1/orders/${event.data.id}`, undefined, undefined, transport);
  if (resource.id !== event.data.id) throw new MercadoPagoError("RESPONSE", "La respuesta del pago no coincide con la notificación.");
  await reconcile(db(), resource);
  return { received: true };
}
