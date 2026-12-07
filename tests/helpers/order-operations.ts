import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PrismaClient } from "../../src/generated/prisma/client";
import { changeManagedOrder } from "../../src/lib/order-service";
import { orderCommandSchema } from "../../src/lib/order-policy";
import { captureProductPackage } from "../../src/lib/product-package";

const now = new Date("2026-12-07T12:00:00Z");
const parcel = { weightGrams: 500, heightCm: 5, widthCm: 25, lengthCm: 30 };
const product = { id: "memory-product", updatedAt: now, ...parcel, depthCm: 30 };
const item = { id: "memory-line", variantId: "memory-variant", sku: "MEMORY", productName: "Memoria", quantity: 1, variant: { product } };
const snapshot = captureProductPackage([item], now);
function fixture(quantity = 1) {
  return { id: "memory-order", status: "AWAITING_SHIPPING", version: 0, createdBy: "admin", reservationStatus: "ACTIVE",
    reservationExpiresAt: new Date(now.getTime() + 60000), subtotalCents: 10000, totalCents: 10000,
    shippingCents: 0, shippingQuoted: false, payments: [], items: [{ ...item, quantity }],
    deliveryAddress: { recipientDni: "30123456", productPackageSnapshot: snapshot } };
}
function memory(initial: ReturnType<typeof fixture>) {
  let order = structuredClone(initial);
  const events: Record<string, unknown>[] = [];
  let updates = 0;
  const db = { $transaction: async (work: (tx: unknown) => Promise<unknown>) => {
    let patch: Record<string, unknown> | null = null;
    const pending: Record<string, unknown>[] = [];
    const tx = {
      $queryRaw: async () => [{ id: order.id }],
      order: { findUnique: async () => structuredClone(order), update: async ({ data }: { data: Record<string, unknown> }) => { patch = data; } },
      orderEvent: { findUnique: async ({ where }: { where: { requestKey: string } }) => events.find((event) => event.requestKey === where.requestKey) ?? null,
        create: async ({ data }: { data: Record<string, unknown> }) => { pending.push(data); } },
      variant: { findUnique: async () => ({ product: { ...product, depthCm: 40 } }) },
    };
    const result = await work(tx);
    if (patch) { order = { ...order, ...(patch as object), version: order.version + 1 }; updates++; }
    events.push(...pending); return result;
  } } as unknown as PrismaClient;
  return { db, get: () => order, events, updates: () => updates };
}
async function main() {
const prep = { parcelSource: "ORDER_SNAPSHOT", shippingOriginId: "san-miguel", postalCode: "1663", postalCodeReviewed: true,
  parcels: [parcel], notes: "Medidas reales", measurementsConfirmed: true };
const quote = { orderId: "memory-order", version: 0, requestKey: randomUUID(), action: "QUOTE", shippingCents: 2500,
  method: "NATIONAL", shippingService: "CORREO_ARGENTINO", shippingOriginId: "san-miguel", postalCode: "1663", postalCodeReviewed: true, confirmed: true, preparation: prep };
const good = memory(fixture());
const parsed = orderCommandSchema.parse(quote);
assert.equal(await changeManagedOrder(good.db, parsed, "admin", now), "PENDING");
const actual = good.get();
assert.equal(actual.totalCents, 12500); assert.equal(actual.subtotalCents, 10000);
assert.equal(actual.reservationStatus, "ACTIVE"); assert.equal(actual.version, 1);
assert.equal(actual.deliveryAddress.recipientDni, "30123456");
const address = actual.deliveryAddress as unknown as Record<string, unknown>;
assert.deepEqual((address.shipmentPreparation as { parcels: unknown }).parcels, [parcel]);
assert.equal(good.events.length, 1); assert.equal(good.events[0].action, "QUOTE");
await changeManagedOrder(good.db, parsed, "admin", now);
assert.equal(good.events.length, 1); assert.equal(good.updates(), 1);
for (const command of [
  { ...quote, preparation: { ...prep, parcels: [{ ...parcel, weightGrams: 999 }] } },
  { ...quote, preparation: { ...prep, postalCode: "2000" } },
  { ...quote, version: 5 },
]) {
  const invalid = memory(fixture());
  await assert.rejects(changeManagedOrder(invalid.db, orderCommandSchema.parse(command), "admin", now));
  assert.equal(invalid.updates(), 0); assert.equal(invalid.events.length, 0);
}
const multiple = memory(fixture(2));
await assert.rejects(changeManagedOrder(multiple.db, orderCommandSchema.parse({ ...quote, preparation: undefined }), "admin", now), /bulto/);
assert.equal(multiple.updates(), 0);
const assembled = memory(fixture(2));
await changeManagedOrder(assembled.db, orderCommandSchema.parse({ ...quote, preparation: { ...prep, parcelSource: "MANUAL", parcels: [{ ...parcel, weightGrams: 1200 }] } }), "admin", now);
assert.equal(assembled.get().totalCents, 12500);
const savedOrder = fixture();
(savedOrder.deliveryAddress as Record<string, unknown>).shipmentPreparation = { ...prep, parcelSource: "CURRENT_CATALOG", preparedAt: now.toISOString() };
const saved = memory(savedOrder);
await changeManagedOrder(saved.db, orderCommandSchema.parse({ ...quote, preparation: { ...prep, parcelSource: "CURRENT_CATALOG" } }), "admin", now);
assert.equal(saved.get().status, "PENDING");
const changedCatalog = memory(fixture());
await assert.rejects(changeManagedOrder(changedCatalog.db, orderCommandSchema.parse({ ...quote, preparation: { ...prep, parcelSource: "CURRENT_CATALOG" } }), "admin", now), /cambió/);
assert.equal(changedCatalog.updates(), 0);
const expiredOrder = fixture(); expiredOrder.reservationExpiresAt = now;
const expired = memory(expiredOrder);
await assert.rejects(changeManagedOrder(expired.db, parsed, "admin", now), /venció/);
assert.equal(expired.updates(), 0);
const preparing = fixture(); preparing.status = "PREPARING"; preparing.reservationStatus = "COMMITTED";
(preparing.deliveryAddress as Record<string, unknown>).shippingService = "CORREO_ARGENTINO";
(preparing.deliveryAddress as Record<string, unknown>).method = "NATIONAL";
const shipped = memory(preparing);
const dispatch = { orderId: preparing.id, version: 0, requestKey: randomUUID(), action: "SHIP", carrier: "Texto libre incorrecto", trackingCode: "TEST-123", handedToCarrier: true };
await assert.rejects(changeManagedOrder(shipped.db, orderCommandSchema.parse({ ...dispatch, trackingCode: "" }), "admin", now), /seguimiento/);
await changeManagedOrder(shipped.db, orderCommandSchema.parse(dispatch), "admin", now);
assert.equal(shipped.get().status, "SHIPPED");
assert.equal((shipped.get() as unknown as { carrier: string }).carrier, "Correo Argentino");
await changeManagedOrder(shipped.db, orderCommandSchema.parse({ orderId: preparing.id, version: 1, requestKey: randomUUID(), action: "DELIVER", buyerReceiptConfirmed: true, receivedBy: "Destinatario", note: "Confirmación telefónica" }), "admin", now);
assert.equal(shipped.get().status, "DELIVERED");
assert.equal((shipped.get().deliveryAddress as Record<string, unknown>).recipientDni, "30123456");
assert.equal((shipped.get().deliveryAddress as Record<string, unknown>).deliveryConfirmation !== undefined, true);
console.log("Confirmación atómica, idempotencia, vigencia, bulto y cierre: verificados en memoria.");
}
main().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
