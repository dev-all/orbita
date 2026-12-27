import assert from "node:assert/strict";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import type { Prisma, PrismaClient } from "../../src/generated/prisma/client";
import { createStorePaymentTestOrder, storeOrderReceipt } from "../../src/lib/store-order-service";
import { changeManagedOrder, expireReservations, reconcileMercadoPagoOrder } from "../../src/lib/order-service";
import { receiveMercadoPagoWebhook, startMercadoPagoCheckout } from "../../src/lib/mercadopago-service";
import { storeOrderSchema } from "../../src/lib/store-order-policy";
import { orderCommandSchema } from "../../src/lib/order-policy";
import { isPaymentTestOrder } from "../../src/lib/payment-test-order";
import { parseMercadoPagoOrder, type MercadoPagoConfig } from "../../src/lib/mercadopago";

type Order = Prisma.OrderGetPayload<{ include: { items: true; payments: true } }>;
type State = { order: Order | null; events: Record<string, unknown>[]; customers: number; inventoryWrites: number };
type Where = { id?: string; requestKey?: string; publicTokenHash?: string };
const physical = { stock: 5, reserved: 1 };
function memory() {
  let state: State = { order: null, events: [], customers: 0, inventoryWrites: 0 }; let tail = Promise.resolve();
  function access(getState: () => State) {
    const get = (where: Where) => {
      const order = getState().order;
      return order && (!where.id || order.id === where.id) && (!where.requestKey || order.requestKey === where.requestKey) &&
        (!where.publicTokenHash || order.publicTokenHash === where.publicTokenHash) ? order : null;
    };
    const find = ({ where, select }: { where: Where; select?: Record<string, unknown> }) => {
      const order = get(where); if (!order || !select) return order ? structuredClone(order) : null;
      return Object.fromEntries(Object.keys(select).map((key) => [key, structuredClone((order as unknown as Record<string, unknown>)[key])]));
    };
    const variant = { id: "variant-one", productId: "product-one", active: true, priceCents: 10000, ...physical, sourcing: "STOCK", sku: "REAL-ONE", label: "Unidad", color: "Natural", leadDays: 2,
      product: { id: "product-one", name: "Producto del catálogo", active: true, isDemo: false, updatedAt: new Date(), weightGrams: 500, heightCm: 5, widthCm: 20, depthCm: 30 } };
    const forbiddenInventory = () => { getState().inventoryWrites++; throw new Error("Test order attempted to write physical inventory"); };
    return {
      $queryRaw: async (_sql: TemplateStringsArray, value: unknown) => getState().order && [getState().order!.id, getState().order!.publicTokenHash].includes(String(value)) ? [{ id: getState().order!.id }] : [],
      $executeRaw: forbiddenInventory,
      order: {
        findUnique: async (args: { where: Where; select?: Record<string, unknown> }) => find(args),
        findUniqueOrThrow: async (args: { where: Where }) => { const order = find(args); assert.ok(order); return order; },
        findFirst: async ({ select }: { select?: Record<string, unknown> }) => getState().order ? find({ where: { id: getState().order!.id }, select }) : null,
        findMany: async ({ where }: { where: { reservationExpiresAt: { lte: Date } } }) => {
          const order = getState().order;
          return order && order.reservationStatus === "ACTIVE" && ["PENDING", "AWAITING_SHIPPING"].includes(order.status) && order.reservationExpiresAt! <= where.reservationExpiresAt.lte ? [{ id: order.id }] : [];
        },
        create: async ({ data }: { data: Record<string, unknown> }) => {
          const order = { ...data, items: (data.items as { create: unknown[] }).create, payments: [], version: 0, createdAt: new Date(), updatedAt: new Date() } as unknown as Order;
          getState().order = order;
          getState().events.push({ ...(data.events as { create: object }).create, orderId: order.id });
          return structuredClone(order);
        },
        update: async ({ data }: { data: Record<string, unknown> }) => {
          const order = getState().order!; const previous = order.version;
          Object.assign(order, data); if (data.version) order.version = previous + 1;
          return structuredClone(order);
        },
      },
      customer: { create: async ({ data }: { data: Record<string, unknown> }) => { assert.equal(data.isDemo, true); assert.equal(data.email, undefined); getState().customers++; return { id: "qa-customer" }; } },
      variant: { findMany: async () => [variant], findUnique: async () => variant, update: forbiddenInventory, updateMany: forbiddenInventory },
      stockMovement: { create: forbiddenInventory },
      orderEvent: { findUnique: async ({ where }: { where: { requestKey: string } }) => getState().events.find((event) => event.requestKey === where.requestKey) ?? null,
        create: async ({ data }: { data: Record<string, unknown> }) => { getState().events.push(data); } },
      payment: { create: async ({ data }: { data: Record<string, unknown> }) => {
        assert.equal(getState().order!.payments.some((payment) => payment.externalId === data.externalId), false);
        getState().order!.payments.push({ ...data, id: randomUUID() } as unknown as Order["payments"][number]);
      } },
    };
  }
  const db = { ...access(() => state), $transaction: async (work: (tx: unknown) => Promise<unknown>) => {
    const previous = tail; let unlock!: () => void; tail = new Promise<void>((yes) => { unlock = yes; }); await previous;
    const draft = structuredClone(state);
    try { const result = await work(access(() => draft)); state = draft; return result; } finally { unlock(); }
  } } as unknown as PrismaClient;
  return { db, get: () => structuredClone(state) };
}
function input() {
  return storeOrderSchema.parse({ requestKey: randomUUID(), accessToken: randomBytes(32).toString("base64url"),
    customer: { name: "Prueba Orbita", email: "qa@example.com", phone: "+541111111111", dni: "12345678" },
    delivery: { address: "Prueba 123", city: "San Miguel", province: "Buenos Aires", postalCode: "1663", addressReview: "CUSTOMER_ENTERED" },
    expectedSubtotalCents: 10000, items: [{ variantId: "variant-one", quantity: 1 }] });
}
const config: MercadoPagoConfig = { environment: "test", sellerId: "456", applicationId: "123", accessToken: "UNIT-QA-TOKEN", webhookSecret: "UNIT-QA-SECRET" };
const providerId = "ORDTST0123456789ABCDEFGHIJ";
async function prepare() {
  const fake = memory(); const data = input();
  const id = await createStorePaymentTestOrder(fake.db, data, "admin-test");
  assert.equal(await createStorePaymentTestOrder(fake.db, data, "admin-test"), id);
  assert.equal(fake.get().customers, 1); assert.equal(isPaymentTestOrder(fake.get().order!), true);
  await changeManagedOrder(fake.db, orderCommandSchema.parse({ orderId: id, requestKey: randomUUID(), version: 0, action: "QUOTE", method: "LOCAL", shippingService: "LOCAL_COURIER",
    shippingOriginId: "san-miguel", postalCode: "1663", postalCodeReviewed: true, shippingCents: 0, zeroShippingConfirmed: true, zeroShippingReason: "Ensayo sin transporte real", confirmed: true,
    preparation: { parcelSource: "MANUAL", shippingOriginId: "san-miguel", postalCode: "1663", postalCodeReviewed: true, measurementsConfirmed: true, notes: "",
      parcels: [{ weightGrams: 500, heightCm: 5, widthCm: 20, lengthCm: 30 }] } }), "admin-test");
  await startMercadoPagoCheckout(fake.db, config, data.accessToken, "https://shop-orbita.vercel.app", async (_url, init) => {
    assert.equal(init.method, "POST"); const body = JSON.parse(String(init.body)); assert.equal(body.external_reference, id);
    assert.equal(body.total_amount, "100.00"); assert.equal(body.payer.email, "qa@example.com");
    return Response.json({ id: providerId, type: "online", processing_mode: "manual", status: "created", external_reference: id,
      total_amount: "100.00", currency: "ARS", country_code: "ARG", user_id: "456", integration_data: { application_id: "123" },
      checkout_url: `https://www.mercadopago.com.ar/checkout/v1/redirect?order_id=${providerId}` });
  });
  assert.equal(fake.get().inventoryWrites, 0);
  return { ...fake, data, id };
}
function signed(reference: string) {
  const ts = "1797336000000"; const signature = createHmac("sha256", config.webhookSecret).update(`id:${providerId};request-id:qa-request;ts:${ts};`).digest("hex");
  return new Request(`https://shop-orbita.vercel.app/api/webhooks/mercadopago?data.id=${providerId}&type=order`, { method: "POST",
    headers: { "x-signature": `ts=${ts},v1=${signature}`, "x-request-id": "qa-request", "Content-Type": "application/json" },
    body: JSON.stringify({ type: "order", action: "order.processed", live_mode: false, application_id: "123", user_id: "456", data: { id: providerId, external_reference: reference } }) });
}
async function main() {
  process.env.MERCADOPAGO_ENV = "test"; process.env.MERCADOPAGO_TEST_ORDERS_ENABLED = "true";
  process.env.MERCADOPAGO_ACCESS_TOKEN = config.accessToken; process.env.MERCADOPAGO_WEBHOOK_SECRET = config.webhookSecret;
  process.env.MERCADOPAGO_APPLICATION_ID = "123"; process.env.MERCADOPAGO_SELLER_ID = "456";
  process.env.NEXT_PUBLIC_SITE_URL = "https://shop-orbita.vercel.app"; process.env.CATALOG_SOURCE = "database";
  const prepared = await prepare();
  const before = await storeOrderReceipt(prepared.db, prepared.data.accessToken);
  assert.equal(before?.paymentTest, true); assert.equal(before?.canPayOnline, true);
  assert.equal(JSON.stringify(before).includes("qa@example.com"), false);
  const transport = async () => Response.json({ id: providerId, type: "online", processing_mode: "manual", status: "processed", status_detail: "accredited",
    external_reference: prepared.id, total_amount: "100.00", total_paid_amount: "100.00", currency: "ARS", country_code: "ARG", user_id: "456",
    integration_data: { application_id: "123" }, transactions: { payments: [{ id: "PAY-QA", status: "processed", status_detail: "accredited", amount: "100.00", paid_amount: "100.00" }] } });
  const responses = await Promise.all([1, 2].map(() => receiveMercadoPagoWebhook(signed(prepared.id), config, reconcileMercadoPagoOrder, () => prepared.db, transport)));
  assert.equal(responses.filter((response) => response.applied).length, 1);
  assert.equal(prepared.get().order!.status, "PAID"); assert.equal(prepared.get().order!.payments.length, 1);
  assert.equal(prepared.get().order!.payments[0].provider, "MERCADOPAGO_TEST"); assert.equal(prepared.get().inventoryWrites, 0);
  assert.equal(prepared.get().order!.isDemo, true);
  const after = await storeOrderReceipt(prepared.db, prepared.data.accessToken);
  assert.equal(after?.status, "PAID"); assert.equal(after?.canPayOnline, false);
  await assert.rejects(changeManagedOrder(prepared.db, orderCommandSchema.parse({ action: "PREPARE", orderId: prepared.id, version: prepared.get().order!.version, requestKey: randomUUID() }), "admin-test"), /prueba/);
  await changeManagedOrder(prepared.db, orderCommandSchema.parse({ action: "CANCEL", orderId: prepared.id, version: prepared.get().order!.version, requestKey: randomUUID(), note: "Finalizó el ensayo" }), "admin-test");
  assert.equal(prepared.get().inventoryWrites, 0); assert.equal(prepared.get().order!.refundPending, false);
  const expiring = await prepare();
  await expireReservations(expiring.db, 25, new Date(expiring.get().order!.reservationExpiresAt!.getTime() + 1));
  assert.equal(expiring.get().order!.status, "EXPIRED"); assert.equal(expiring.get().inventoryWrites, 0);
  const commercial = await prepare();
  await commercial.db.order.update({ where: { id: commercial.id }, data: { isDemo: false } });
  const wrongTarget = parseMercadoPagoOrder({ ...(await (await transport()).json()), external_reference: commercial.id }, config);
  assert.equal(await reconcileMercadoPagoOrder(commercial.db, wrongTarget, undefined, "test"), "ignored");
  assert.equal(commercial.get().order!.payments.length, 0); assert.equal(commercial.get().inventoryWrites, 0);
  assert.equal(await reconcileMercadoPagoOrder(commercial.db, wrongTarget, undefined, "production"), "ignored");
  const disabled = memory(); process.env.MERCADOPAGO_TEST_ORDERS_ENABLED = "false";
  await assert.rejects(createStorePaymentTestOrder(disabled.db, input(), "admin-test")); assert.equal(disabled.get().order, null);
  process.env.MERCADOPAGO_TEST_ORDERS_ENABLED = "true";
  await assert.rejects(createStorePaymentTestOrder(disabled.db, input(), "SYSTEM:WEB_CHECKOUT"));
  assert.deepEqual(physical, { stock: 5, reserved: 1 });
  console.log("Pedido de prueba: creación, envío, enlace, aprobación duplicada, comprobante, cancelación y vencimiento verificados en memoria; sin red ni base real.");
}
main().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
