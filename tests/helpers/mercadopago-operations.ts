import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import type { PrismaClient } from "../../src/generated/prisma/client";
import { reconcileMercadoPagoOrder, changeManagedOrder } from "../../src/lib/order-service";
import { startMercadoPagoCheckout, receiveMercadoPagoWebhook } from "../../src/lib/mercadopago-service";
import { orderCommandSchema } from "../../src/lib/order-policy";
import { storeOrderReceipt } from "../../src/lib/store-order-service";
import { MercadoPagoError, type MercadoPagoConfig, type MercadoPagoOrder } from "../../src/lib/mercadopago";

type MemoryOrder = { id: string; number: string; status: string; reservationStatus: string; reservationExpiresAt: Date; shippingQuoted: boolean;
  currency: string; customerEmail: string; totalCents: number; subtotalCents: number; shippingCents: number; version: number; createdBy: string; isDemo: boolean;
  deliveryAddress: Record<string, unknown>; payments: { id: string; externalId: string; provider: string; status: string; amountCents: number }[];
  items: { variantId: string; productName: string; unitPriceCents: number; quantity: number; sourcing: string }[] };
const now = new Date("2026-12-15T12:00:00.000Z"); const id = "ORD0123456789ABCDEFGHIJ";
const config: MercadoPagoConfig = { environment: "production", accessToken: "UNIT-FAKE", webhookSecret: "UNIT-FAKE-SECRET", sellerId: "456", applicationId: "123" };
const token = "a".repeat(43);
function fixture(): MemoryOrder {
  return { id: "memory-order", number: "ORB-MEMORY", status: "PENDING", reservationStatus: "ACTIVE", reservationExpiresAt: new Date(now.getTime() + 7200000), shippingQuoted: true,
    currency: "ARS", customerEmail: "buyer@example.com", totalCents: 11000, subtotalCents: 10000, shippingCents: 1000, version: 0, createdBy: "SYSTEM:WEB_CHECKOUT", isDemo: false,
    deliveryAddress: { recipientDni: "30123456" }, payments: [], items: [{ variantId: "variant-one", productName: "Artículo", unitPriceCents: 10000, quantity: 1, sourcing: "STOCK" }] };
}
// Serializable in-memory transaction fake. No Prisma client/adapter is instantiated.
function memory(initial = fixture(), stock = 5, reserved = 1, failEvent = false) {
  let state = { order: structuredClone(initial), stock, reserved, movements: [] as unknown[], events: [] as Record<string, unknown>[] };
  let tail = Promise.resolve();
  const db = { $transaction: async (work: (tx: unknown) => Promise<unknown>) => {
    const previous = tail; let unlock!: () => void;
    tail = new Promise<void>((resolve) => { unlock = resolve; }); await previous;
    const draft = structuredClone(state);
    const update = ({ data }: { data: Record<string, unknown> }) => {
      const version = draft.order.version;
      Object.assign(draft.order, data); if (data.version) draft.order.version = version + 1;
      return structuredClone(draft.order);
    };
    const tx = {
      $queryRaw: async () => [{ id: initial.id }],
      $executeRaw: async (strings: TemplateStringsArray, ...values: unknown[]) => {
        if (strings.join("").includes('UPDATE "Product"')) return 1;
        const quantity = values[0] as number;
        if (draft.stock < quantity || draft.reserved < quantity) return 0;
        draft.stock -= quantity; draft.reserved -= quantity; return 1;
      },
      order: { findUnique: async () => structuredClone(draft.order), findUniqueOrThrow: async () => structuredClone(draft.order), update },
      orderEvent: { findUnique: async ({ where }: { where: { requestKey: string } }) => draft.events.find((event) => event.requestKey === where.requestKey) ?? null,
        create: async ({ data }: { data: Record<string, unknown> }) => { if (failEvent && data.action === "PAY") throw new Error("Synthetic transaction failure"); draft.events.push(data); } },
      payment: { create: async ({ data }: { data: MemoryOrder["payments"][number] }) => {
        assert.equal(draft.order.payments.some((payment) => payment.externalId === data.externalId), false);
        draft.order.payments.push({ ...data, id: `payment-${draft.order.payments.length}` });
      } },
      variant: { findMany: async () => [{ id: "variant-one", productId: "product-one", stock: draft.stock, reserved: draft.reserved, sourcing: "STOCK" }], updateMany: async ({ data }: { data: { reserved: { decrement: number } } }) => {
        if (draft.reserved < data.reserved.decrement) return { count: 0 };
        draft.reserved -= data.reserved.decrement; return { count: 1 };
      } },
      stockMovement: { create: async ({ data }: { data: unknown }) => { draft.movements.push(data); } },
    };
    try { const result = await work(tx); state = draft; return result; } finally { unlock(); }
  } } as unknown as PrismaClient;
  return { db, get: () => structuredClone(state) };
}
function resource(): MercadoPagoOrder { return { id, externalReference: "memory-order", amountCents: 11000, paidCents: 11000,
  sellerId: "456", applicationId: "123", currency: "ARS", status: "processed", statusDetail: "accredited", approved: true,
  checkoutUrl: `https://www.mercadopago.com.ar/checkout/v1/redirect?order_id=${id}`, paymentReferences: [] }; }
function withIntent(order = fixture()) {
  order.deliveryAddress.mercadoPagoCheckout = { key: "11111111-1111-4111-8111-111111111111", createdAt: now.toISOString(), expiresAt: order.reservationExpiresAt.toISOString(), amountCents: 11000,
    origin: "https://shop-orbita.vercel.app", providerId: id, checkoutUrl: resource().checkoutUrl };
  return order;
}
function signedRequest(live = false, dataId = id) {
  const ts = "1797336000000"; const signature = createHmac("sha256", config.webhookSecret).update(`id:${id};request-id:request-1;ts:${ts};`).digest("hex");
  return new Request(`https://shop-orbita.vercel.app/api/webhooks/mercadopago?data.id=${id}&type=order`, { method: "POST",
    headers: { "Content-Type": "application/json", "x-request-id": "request-1", "x-signature": `ts=${ts},v1=${signature}` },
    body: JSON.stringify({ type: "order", action: "order.processed", live_mode: live, application_id: "123", user_id: "456", data: { id: dataId } }) });
}
async function main() {
  process.env.MERCADOPAGO_TEST_ORDERS_ENABLED = "false";
  const active = memory(withIntent());
  await Promise.all([reconcileMercadoPagoOrder(active.db, resource(), now), reconcileMercadoPagoOrder(active.db, resource(), now)]);
  assert.equal(active.get().order.status, "PAID"); assert.equal(active.get().order.payments.length, 1);
  assert.equal(active.get().stock, 4); assert.equal(active.get().reserved, 0); assert.equal(active.get().movements.length, 1);
  assert.equal(active.get().order.deliveryAddress.recipientDni, "30123456");
  const interrupted = memory(withIntent(), 5, 1, true);
  await assert.rejects(reconcileMercadoPagoOrder(interrupted.db, resource(), now));
  assert.equal(interrupted.get().order.payments.length, 0); assert.equal(interrupted.get().stock, 5);
  assert.equal(interrupted.get().reserved, 1); assert.equal(interrupted.get().movements.length, 0);
  const expiredOrder = withIntent(); expiredOrder.reservationExpiresAt = now;
  const expired = memory(expiredOrder);
  await reconcileMercadoPagoOrder(expired.db, resource(), now);
  assert.equal(expired.get().order.status, "REVIEW"); assert.equal(expired.get().stock, 5); assert.equal(expired.get().reserved, 0); assert.equal(expired.get().movements.length, 0);
  const reopenedOrder = withIntent(); reopenedOrder.reservationExpiresAt = new Date(now.getTime() + 10800000);
  const reopened = memory(reopenedOrder);
  await reconcileMercadoPagoOrder(reopened.db, resource(), new Date(now.getTime() + 7800000));
  assert.equal(reopened.get().order.status, "REVIEW"); assert.equal(reopened.get().stock, 5); assert.equal(reopened.get().reserved, 0);
  const rejected = memory(withIntent());
  await reconcileMercadoPagoOrder(rejected.db, { ...resource(), approved: false, status: "processing" }, now);
  assert.equal(rejected.get().order.payments.length, 0); assert.equal(rejected.get().reserved, 1);
  const mismatch = memory(withIntent());
  await reconcileMercadoPagoOrder(mismatch.db, { ...resource(), amountCents: 11001 }, now);
  assert.equal(mismatch.get().order.payments.length, 0); assert.equal(mismatch.get().stock, 5);
  assert.equal((mismatch.get().order.deliveryAddress.mercadoPagoAttention as { active: boolean }).active, true);
  const insufficient = memory(withIntent(), 0, 1);
  await reconcileMercadoPagoOrder(insufficient.db, resource(), now);
  assert.equal(insufficient.get().order.payments.length, 1); assert.equal(insufficient.get().order.status, "REVIEW");
  assert.equal(insufficient.get().movements.length, 0); assert.equal(insufficient.get().stock, 0); assert.equal(insufficient.get().reserved, 1);
  const paidOrder = withIntent(); paidOrder.status = "PAID"; paidOrder.reservationStatus = "COMMITTED";
  paidOrder.payments.push({ id: "manual", provider: "MERCADOPAGO_MANUAL", status: "APPROVED", amountCents: 11000, externalId: "mp:another-reference" });
  const double = memory(paidOrder, 4, 0);
  await reconcileMercadoPagoOrder(double.db, resource(), now);
  assert.equal(double.get().stock, 4); assert.equal(double.get().order.status, "PAID"); assert.equal(double.get().order.payments.length, 2);
  assert.equal((double.get().order.deliveryAddress.mercadoPagoAttention as { active: boolean }).active, true);
  await assert.rejects(changeManagedOrder(double.db, orderCommandSchema.parse({ orderId: "memory-order", version: double.get().order.version,
    requestKey: "33333333-3333-4333-8333-333333333333", action: "PREPARE" }), "admin", now), /incidencia/);
  await changeManagedOrder(double.db, orderCommandSchema.parse({ orderId: "memory-order", version: double.get().order.version,
    requestKey: "22222222-2222-4222-8222-222222222222", action: "PAYMENT_REVIEWED", verified: true, note: "Operación resuelta y comprobada en Mercado Pago" }), "admin", now);
  assert.equal((double.get().order.deliveryAddress.mercadoPagoAttention as { active: boolean }).active, false);
  await reconcileMercadoPagoOrder(double.db, resource(), now); assert.equal(double.get().order.payments.length, 2);
  const manualOrder = withIntent(); manualOrder.status = "PAID"; manualOrder.reservationStatus = "COMMITTED";
  manualOrder.payments.push({ id: "manual", provider: "MERCADOPAGO_MANUAL", status: "APPROVED", amountCents: 11000, externalId: "mp:same-reference" });
  const manual = memory(manualOrder, 4, 0);
  await reconcileMercadoPagoOrder(manual.db, { ...resource(), paymentReferences: ["same-reference"] }, now);
  assert.equal(manual.get().order.payments.length, 1); assert.equal(manual.get().movements.length, 0);
  await reconcileMercadoPagoOrder(manual.db, { ...resource(), approved: false, status: "refunded", statusDetail: "refunded" }, now);
  assert.equal((manual.get().order.deliveryAddress.mercadoPagoAttention as { active: boolean }).active, true);
  assert.equal(manual.get().stock, 4); assert.equal(manual.get().movements.length, 0);
  const creating = memory(); let calls = 0; const bodies: string[] = []; const keys: string[] = [];
  const transport = async (_url: string, init: RequestInit) => {
    calls++; bodies.push(String(init.body)); keys.push(new Headers(init.headers).get("X-Idempotency-Key")!);
    return Response.json({ id, type: "online", processing_mode: "manual", status: "created", status_detail: "created", external_reference: "memory-order", total_amount: "110.00", total_paid_amount: "0.00",
      currency: "ARS", country_code: "ARG", user_id: "456", integration_data: { application_id: "123" }, checkout_url: resource().checkoutUrl });
  };
  const links = await Promise.all([startMercadoPagoCheckout(creating.db, config, token, "https://shop-orbita.vercel.app", transport, () => now), startMercadoPagoCheckout(creating.db, config, token, "https://shop-orbita.vercel.app", transport, () => now)]);
  assert.equal(links[0], links[1]); assert.ok(calls >= 1); assert.equal(new Set(keys).size, 1); assert.equal(new Set(bodies).size, 1);
  assert.equal(creating.get().order.payments.length, 0); assert.equal(creating.get().stock, 5); assert.equal(creating.get().reserved, 1);
  await assert.rejects(startMercadoPagoCheckout(creating.db, { ...config, environment: "test" }, token, "https://shop-orbita.vercel.app", transport, () => now));
  let touched = false;
  const noDb = () => { touched = true; throw new Error("Commercial database must not be touched"); };
  const noApply = async () => { touched = true; throw new Error("Commercial payment must not be applied"); };
  assert.deepEqual(await receiveMercadoPagoWebhook(signedRequest(), { ...config, environment: "test" }, noApply, noDb), { received: true, test: true, applied: false });
  assert.equal(touched, false);
  let verifiedResource = false;
  await receiveMercadoPagoWebhook(signedRequest(true), config, async (_db, payment) => { verifiedResource = payment.id === id; return "PAID"; }, () => creating.db,
    async (url, init) => { assert.equal(url, `https://api.mercadopago.com/v1/orders/${id}`); assert.equal(init.method, "GET");
      return Response.json({ id, type: "online", processing_mode: "manual", status: "processed", status_detail: "accredited", external_reference: "memory-order", total_amount: "110.00", total_paid_amount: "110.00",
        currency: "ARS", country_code: "ARG", user_id: "456", integration_data: { application_id: "123" }, transactions: { payments: [{ id: "PAY-MEMORY", status: "processed", status_detail: "accredited", amount: "110.00", paid_amount: "110.00" }] } }); });
  assert.equal(verifiedResource, true);
  // Exercise the actual Route Handlers in a child process with no DB URL or network.
  process.env.MERCADOPAGO_ENV = "test"; process.env.MERCADOPAGO_ACCESS_TOKEN = config.accessToken;
  process.env.MERCADOPAGO_WEBHOOK_SECRET = config.webhookSecret; process.env.MERCADOPAGO_APPLICATION_ID = "123";
  process.env.MERCADOPAGO_SELLER_ID = "456"; process.env.NEXT_PUBLIC_SITE_URL = "https://shop-orbita.vercel.app";
  const receiptDb = { order: { findUnique: async () => ({ number: "ORB-MEMORY", status: "PENDING", shippingQuoted: true,
    subtotalCents: 10000, shippingCents: 1000, totalCents: 11000, reservationExpiresAt: new Date(Date.now() + 3600000), reservationStatus: "ACTIVE", carrier: null,
    trackingCode: null, customerEmail: "buyer@example.com", items: [], deliveryAddress: withIntent().deliveryAddress, payments: [] }) } } as unknown as PrismaClient;
  const receipt = await storeOrderReceipt(receiptDb, token);
  assert.equal(receipt?.canPayOnline, false);
  for (const privateValue of ["recipientDni", "30123456", "mercadoPagoCheckout", "checkoutUrl", "payments", "customerEmail", "buyer@example.com"]) assert.equal(JSON.stringify(receipt).includes(privateValue), false);
  const originalFetch = globalThis.fetch;
  const originalInfo = console.info; const originalWarn = console.warn;
  const diagnostics: string[] = [];
  console.info = console.warn = (...values: unknown[]) => { diagnostics.push(values.map(String).join(" ")); };
  globalThis.fetch = async () => { throw new Error("Unexpected network call"); };
  try {
    const webhook = await import("../../src/app/api/webhooks/mercadopago/route");
    const response = await webhook.POST(signedRequest()); assert.equal(response.status, 200);
    assert.equal((await response.json()).applied, false);
    const acceptedLog = JSON.parse(diagnostics.at(-1)!);
    assert.equal(acceptedLog.reason, "TEST_ACCEPTED");
    assert.equal(acceptedLog.traceId, response.headers.get("X-Orbita-Trace-Id"));
    const unauthorized = await webhook.POST(new Request("https://shop-orbita.vercel.app/api/webhooks/mercadopago", { method: "POST" }));
    assert.equal(unauthorized.status, 401);
    assert.equal(JSON.parse(diagnostics.at(-1)!).reason, "MISSING_DATA_ID");
    const malformedId = await webhook.POST(new Request("https://shop-orbita.vercel.app/api/webhooks/mercadopago?data.id=PRIVATE-INVALID-ID", {
      method: "POST", headers: { "x-request-id": "PRIVATE-REQUEST-ID", "x-signature": "PRIVATE-SIGNATURE" }, body: "PRIVATE-BODY" }));
    assert.equal(malformedId.status, 401);
    assert.equal(JSON.parse(diagnostics.at(-1)!).reason, "INVALID_DATA_ID");
    const tampered = signedRequest(); tampered.headers.set("x-signature", `ts=1797336000000,v1=${"0".repeat(64)}`);
    assert.equal((await webhook.POST(tampered)).status, 401);
    assert.equal(JSON.parse(diagnostics.at(-1)!).reason, "SIGNATURE_MISMATCH");
    assert.equal((await webhook.POST(signedRequest(true))).status, 400);
    assert.equal(JSON.parse(diagnostics.at(-1)!).reason, "ENVIRONMENT_MISMATCH");
    process.env.MERCADOPAGO_ENV = "disabled";
    assert.equal((await webhook.POST(signedRequest())).status, 503);
    assert.equal(JSON.parse(diagnostics.at(-1)!).reason, "DISABLED");
    for (const privateValue of [config.accessToken, config.webhookSecret, id, "PRIVATE-INVALID-ID", "PRIVATE-REQUEST-ID", "PRIVATE-SIGNATURE", "PRIVATE-BODY"])
      assert.equal(diagnostics.join("\n").includes(privateValue), false);
    for (const diagnostic of diagnostics) {
      const log = JSON.parse(diagnostic);
      assert.equal(log.event, "mercadopago.webhook");
      assert.match(log.traceId, /^[a-f0-9-]{36}$/);
      assert.equal([200, 400, 401, 503].includes(log.status), true);
    }
    process.env.MERCADOPAGO_ENV = "test";
    const payment = await import("../../src/app/api/checkout/orders/[token]/payment/route");
    const blocked = await payment.POST(new Request(`https://shop-orbita.vercel.app/api/checkout/orders/${token}/payment`, { method: "POST", headers: { Origin: "https://shop-orbita.vercel.app" } }), { params: Promise.resolve({ token }) });
    assert.equal(blocked.status, 503);
    const crossOrigin = await payment.POST(new Request(`https://shop-orbita.vercel.app/api/checkout/orders/${token}/payment`, { method: "POST", headers: { Origin: "https://other.test" } }), { params: Promise.resolve({ token }) });
    assert.equal(crossOrigin.status, 403);
  } finally { globalThis.fetch = originalFetch; console.info = originalInfo; console.warn = originalWarn; }
  await assert.rejects(receiveMercadoPagoWebhook(signedRequest(true), { ...config, environment: "test" }, noApply, noDb), MercadoPagoError);
  await assert.rejects(receiveMercadoPagoWebhook(signedRequest(false, "ORDANOTHER000000"), { ...config, environment: "test" }, noApply, noDb), MercadoPagoError);
  assert.equal(touched, false);
  console.log("Acreditación, repetición concurrente, vencimiento, rollback, enlace y webhook de prueba: verificados sin base ni llamadas externas.");
}
main().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
