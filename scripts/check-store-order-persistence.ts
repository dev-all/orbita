// Creates and removes only UUID-scoped, fictitious development fixtures.
import { config } from "dotenv";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { getDb } from "../src/lib/db";
import { storeOrderSchema } from "../src/lib/store-order-policy";
import { accessHash, createStoreOrder, limitCheckout, storeOrderReceipt } from "../src/lib/store-order-service";
import { changeManagedOrder, expireReservations, OrderError } from "../src/lib/order-service";
import { orderCommandSchema } from "../src/lib/order-policy";
import { currentProductPackage, packageProductSelect, resolveProductPackage } from "../src/lib/product-package";
config({ path: ".env.local", quiet: true }); config({ quiet: true });
let stage = "inicio";
async function main() {
  if (process.env.APP_ENV !== "development") throw new Error("Development required");
  const db = getDb(); const fixture = `WEB-CHECK-${randomUUID()}`; const variantId = `${fixture}-A`;
  const token = randomBytes(32).toString("base64url"); const secondToken = randomBytes(32).toString("base64url");
  const hashes = [accessHash(token), accessHash(secondToken)];
  const get = (id: string) => db.order.findUniqueOrThrow({ where: { id } });
  const inventory = () => db.variant.findUniqueOrThrow({ where: { id: variantId } });
  const command = async (id: string, action: string, extra = {}) => orderCommandSchema.parse({ orderId: id, version: (await get(id)).version, requestKey: randomUUID(), action, ...extra });
  try {
    stage = "producto temporal";
    await db.product.create({ data: { id: fixture, slug: fixture.toLowerCase(), name: "Fixture temporal web", description: "Ficticio, se elimina al terminar.", category: "mesa", artwork: "bowl", tone: "#fff", active: true, isDemo: false,
      weightGrams: 100, widthCm: 10, heightCm: 10, depthCm: 10,
      variants: { create: { id: variantId, sku: variantId, color: "Prueba", label: "Fixture", priceCents: 10000, stock: 5 } } } });
    const data = storeOrderSchema.parse({ requestKey: randomUUID(), accessToken: token,
      customer: { name: "Cliente ficticio web", phone: "+54 11 0000-0000", email: `${fixture.toLowerCase()}@example.test`, dni: "30123456" },
      delivery: { postalCode: "", postalCodePending: true, address: "Dirección ficticia 123", city: "Prueba", province: "Buenos Aires",
        addressParts: { streetName: "Dirección ficticia", streetNumber: "123", floor: "", apartment: "", provinceId: "06" },
      }, expectedSubtotalCents: 20000, items: [{ variantId, quantity: 2 }] });
    stage = "crear solicitud web";
    const id = await createStoreOrder(db, data);
    const initialDelivery = (await get(id)).deliveryAddress as Record<string, unknown>;
    assert.equal("method" in initialDelivery, false);
    assert.equal("shippingOriginId" in initialDelivery, false);
    assert.equal(initialDelivery.postalCode, "");
    assert.equal(initialDelivery.postalCodePending, true);
    assert.equal(initialDelivery.postalCodeReviewed, false);
    assert.equal(((await get(id)).deliveryAddress as { recipientDni?: string }).recipientDni, data.customer.dni);
    assert.equal(((await get(id)).deliveryAddress as { addressReview?: string }).addressReview, "CUSTOMER_ENTERED");
    assert.equal(((await get(id)).deliveryAddress as { addressParts?: { streetNumber: string } }).addressParts?.streetNumber, "123");
    assert.equal(await createStoreOrder(db, data), id); assert.equal((await inventory()).reserved, 2);
    assert.equal((await get(id)).status, "AWAITING_SHIPPING"); assert.equal((await get(id)).shippingQuoted, false);
    await assert.rejects(createStoreOrder(db, { ...data, accessToken: secondToken }), OrderError);
    const receipt = await storeOrderReceipt(db, token); assert.ok(receipt);
    assert.equal(JSON.stringify(receipt).includes(data.customer.dni), false);
    for (const key of ["customerName", "customerPhone", "customerEmail", "deliveryAddress", "recipientDni", "dni", "id", "publicTokenHash"]) assert.equal(key in receipt, false);
    assert.equal(await storeOrderReceipt(db, secondToken), null);
    await assert.rejects(changeManagedOrder(db, await command(id, "PAY", { reference: `TEST-${randomUUID()}`, amountCents: 20000, verified: true }), fixture), OrderError);
    stage = "preparar envío";
    const preparation = { shippingOriginId: "caba-retiro", postalCode: "b1663abc", postalCodeReviewed: true,
      parcels: [{ weightGrams: 900, heightCm: 15, widthCm: 20, lengthCm: 30 }, { weightGrams: 700, heightCm: 10, widthCm: 20, lengthCm: 25 }],
      notes: "Fixture de embalaje", measurementsConfirmed: true };
    const beforePacking = await get(id);
    const packing = await command(id, "PACK", { preparation });
    await Promise.all([changeManagedOrder(db, packing, fixture), changeManagedOrder(db, packing, fixture)]);
    const packed = await get(id);
    assert.equal(packed.version, beforePacking.version + 1);
    assert.equal(packed.status, "AWAITING_SHIPPING");
    assert.equal(packed.totalCents, beforePacking.totalCents);
    assert.equal(packed.shippingQuoted, false);
    assert.equal(packed.reservationExpiresAt?.getTime(), beforePacking.reservationExpiresAt?.getTime());
    assert.equal((await inventory()).reserved, 2);
    assert.equal(await db.orderEvent.count({ where: { orderId: id, action: "PACK" } }), 1);
    const privateDelivery = packed.deliveryAddress as Record<string, unknown>;
    assert.equal(privateDelivery.recipientDni, data.customer.dni);
    assert.equal(privateDelivery.postalCodePending, false);
    assert.equal((privateDelivery.shipmentPreparation as { parcels: unknown[] }).parcels.length, 2);
    assert.equal(JSON.stringify(await storeOrderReceipt(db, token)).includes("shipmentPreparation"), false);
    await assert.rejects(changeManagedOrder(db, { ...packing, requestKey: randomUUID() }, fixture), OrderError);
    await assert.rejects(changeManagedOrder(db, await command(id, "QUOTE", { shippingCents: 3000, method: "LOCAL", shippingOriginId: "san-miguel", confirmed: true, postalCode: "1663", postalCodeReviewed: true, preparation }), fixture), OrderError);
    const quote = { shippingCents: 3000, method: "LOCAL", shippingOriginId: "caba-retiro", confirmed: true, postalCode: "b1663abc", postalCodeReviewed: true };
    await assert.rejects(command(id, "QUOTE", { ...quote, postalCode: "" }));
    await assert.rejects(command(id, "QUOTE", { ...quote, postalCodeReviewed: false }));
    assert.equal((await get(id)).status, "AWAITING_SHIPPING");
    stage = "confirmar envío";
    await changeManagedOrder(db, await command(id, "QUOTE", quote), fixture);
    const quotedDelivery = (await get(id)).deliveryAddress as Record<string, unknown>;
    assert.equal(quotedDelivery.method, "LOCAL");
    assert.equal(quotedDelivery.shippingOriginId, "caba-retiro");
    assert.equal(quotedDelivery.recipientDni, data.customer.dni);
    assert.equal(quotedDelivery.addressReview, "CUSTOMER_ENTERED");
    assert.equal(quotedDelivery.postalCode, "B1663ABC");
    assert.equal(quotedDelivery.postalCodePending, false);
    assert.equal(quotedDelivery.postalCodeReviewed, true);
    assert.equal((await get(id)).status, "PENDING"); assert.equal((await get(id)).totalCents, 23000);
    assert.equal((await storeOrderReceipt(db, token))?.shippingQuoted, true);
    stage = "registrar pago de prueba";
    await changeManagedOrder(db, await command(id, "PAY", { reference: `TEST-${randomUUID()}`, amountCents: 23000, verified: true }), fixture);
    assert.equal((await inventory()).stock, 3); assert.equal((await inventory()).reserved, 0);
    stage = "vencer y retomar reserva";
    const expired = await createStoreOrder(db, { ...data, requestKey: randomUUID(), accessToken: secondToken });
    await db.order.update({ where: { id: expired }, data: { reservationExpiresAt: new Date(Date.now() - 60000) } });
    await assert.rejects(changeManagedOrder(db, await command(expired, "PACK", { preparation }), fixture), OrderError);
    await assert.rejects(changeManagedOrder(db, await command(expired, "QUOTE", { ...quote, method: "NATIONAL", shippingOriginId: "san-miguel" }), fixture), OrderError);
    assert.equal(await expireReservations(db, 25, new Date(), [variantId]), 1);
    assert.equal(await expireReservations(db, 25, new Date(), [variantId]), 0);
    assert.equal((await inventory()).reserved, 0);
    await db.variant.update({ where: { id: variantId }, data: { stock: 1 } });
    await assert.rejects(changeManagedOrder(db, await command(expired, "REOPEN", { confirmed: true }), fixture), OrderError);
    assert.equal((await inventory()).reserved, 0);
    await db.variant.update({ where: { id: variantId }, data: { stock: 3, priceCents: 10001 } });
    await assert.rejects(changeManagedOrder(db, await command(expired, "REOPEN", { confirmed: true }), fixture), OrderError);
    await db.variant.update({ where: { id: variantId }, data: { priceCents: 10000 } });
    const reopen = await command(expired, "REOPEN", { confirmed: true });
    const attempts = await Promise.all([changeManagedOrder(db, reopen, fixture), changeManagedOrder(db, reopen, fixture)]);
    assert.deepEqual(attempts, ["AWAITING_SHIPPING", "AWAITING_SHIPPING"]);
    assert.equal((await inventory()).reserved, 2);
    assert.equal(await db.orderEvent.count({ where: { orderId: expired, action: "REOPEN" } }), 1);
    await changeManagedOrder(db, await command(expired, "CANCEL", { note: "Cierre de fixture retomado" }), fixture);
    assert.equal((await inventory()).reserved, 0);
    stage = "paquete automático de una unidad";
    const singleToken = randomBytes(32).toString("base64url"); hashes.push(accessHash(singleToken));
    const single = await createStoreOrder(db, { ...data, requestKey: randomUUID(), accessToken: singleToken,
      expectedSubtotalCents: 10000, items: [{ variantId, quantity: 1 }] });
    const packageView = () => db.order.findUniqueOrThrow({ where: { id: single }, include: { items: { include: { variant: { select: { product: { select: packageProductSelect } } } } } } });
    const beforePackage = await packageView();
    const captured = resolveProductPackage(beforePackage.deliveryAddress, beforePackage.items); assert.ok(captured);
    assert.equal(captured.source, "ORDER_SNAPSHOT"); assert.equal(captured.parcel.weightGrams, 100);
    await db.product.update({ where: { id: fixture }, data: { weightGrams: 200, depthCm: 20 } });
    const changedPackage = await packageView();
    assert.equal(resolveProductPackage(changedPackage.deliveryAddress, changedPackage.items)?.parcel.weightGrams, 100);
    const updated = currentProductPackage(changedPackage.items); assert.ok(updated);
    assert.equal(updated.parcel.weightGrams, 200);
    const pack = (source: string, parcels: unknown[]) => ({ preparation: { ...preparation, parcelSource: source, parcels } });
    await assert.rejects(changeManagedOrder(db, await command(single, "PACK", pack("ORDER_SNAPSHOT", [{ ...captured.parcel, weightGrams: 1 }])), fixture), OrderError);
    await changeManagedOrder(db, await command(single, "PACK", pack("ORDER_SNAPSHOT", [captured.parcel])), fixture);
    assert.equal(((await get(single)).deliveryAddress as { shipmentPreparation: { parcelSource: string } }).shipmentPreparation.parcelSource, "ORDER_SNAPSHOT");
    await changeManagedOrder(db, await command(single, "PACK", pack("CURRENT_CATALOG", [updated.parcel])), fixture);
    await db.product.update({ where: { id: fixture }, data: { weightGrams: 300 } });
    await assert.rejects(changeManagedOrder(db, await command(single, "PACK", pack("CURRENT_CATALOG", [updated.parcel])), fixture), OrderError);
    await changeManagedOrder(db, await command(single, "PACK", pack("MANUAL", [{ ...captured.parcel, weightGrams: 450 }])), fixture);
    const manual = await get(single);
    assert.equal((manual.deliveryAddress as { shipmentPreparation: { parcels: { weightGrams: number }[] } }).shipmentPreparation.parcels[0].weightGrams, 450);
    assert.equal(manual.totalCents, beforePackage.totalCents);
    assert.equal(manual.reservationExpiresAt?.getTime(), beforePackage.reservationExpiresAt?.getTime());
    assert.equal((await inventory()).reserved, 1);
    const privateReceipt = JSON.stringify(await storeOrderReceipt(db, singleToken));
    assert.equal(privateReceipt.includes("productPackageSnapshot"), false);
    assert.equal(privateReceipt.includes("shipmentPreparation"), false);
    await changeManagedOrder(db, await command(single, "CANCEL", { note: "Cierre de paquete automático de prueba" }), fixture);
    assert.equal((await inventory()).reserved, 0);
    stage = "límite de solicitudes";
    const now = new Date(); for (let i = 0; i < 5; i++) await limitCheckout(db, fixture, now);
    await assert.rejects(limitCheckout(db, fixture, now), OrderError);
    await limitCheckout(db, fixture, new Date(now.getTime() + 16 * 60000));
    console.log("Tienda: idempotencia, privacidad del comprobante, reserva, cotización, pago, vencimiento y límite de solicitudes correctos.");
  } finally {
    const own = await db.order.findMany({ where: { publicTokenHash: { in: hashes }, items: { some: { variantId } } }, select: { id: true, customerId: true } });
    await db.$transaction(async (tx) => {
      const ids = own.map((order) => order.id);
      await tx.payment.deleteMany({ where: { orderId: { in: ids } } });
      await tx.orderItem.deleteMany({ where: { orderId: { in: ids } } });
      await tx.order.deleteMany({ where: { id: { in: ids } } });
      await tx.customer.deleteMany({ where: { id: { in: own.map((order) => order.customerId) }, orders: { none: {} } } });
      await tx.stockMovement.deleteMany({ where: { variantId } });
      await tx.variant.deleteMany({ where: { id: variantId, productId: fixture } });
      await tx.product.deleteMany({ where: { id: fixture } });
      await tx.checkoutThrottle.deleteMany({ where: { id: accessHash(fixture) } });
    });
    assert.equal(await db.product.count({ where: { id: fixture } }), 0);
    console.log("Fixtures web retirados; sin cambios en artículos ni pedidos del negocio.");
    await db.$disconnect();
  }
}
main().catch((error) => { console.error("Verificación web fallida:", { stage, type: error instanceof Error ? error.name : "Error", code: error && typeof error === "object" && "code" in error && typeof error.code === "string" ? error.code : undefined }); process.exitCode = 1; });
