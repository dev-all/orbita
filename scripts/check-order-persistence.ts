// Uses isolated, explicitly fictitious development records; removes only its own UUID fixtures.
import { config } from "dotenv";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { getDb } from "../src/lib/db";
import { createOrderSchema, orderCommandSchema } from "../src/lib/order-policy";
import { createManagedOrder, changeManagedOrder, expireReservations, OrderError } from "../src/lib/order-service";
config({ path: ".env.local", quiet: true }); config({ quiet: true });
let stage = "inicio";
async function main() {
  if (process.env.APP_ENV !== "development") throw new Error("Development required");
  const db = getDb();
  const token = randomUUID(); const actor = `TEST:ORDERS:${token}`;
  const productId = `ORDER-CHECK-${token}`; const a = `OC-${token}-A`; const b = `OC-${token}-B`;
  const request = (quantity = 1) => createOrderSchema.parse({ requestKey: randomUUID(), isDemo: true,
    customer: { name: "Cliente ficticio de verificación", phone: "+54 11 0000-0000", email: "" },
    delivery: { method: "NATIONAL", postalCode: "1643", address: "Domicilio ficticio de prueba 123", city: "Localidad de prueba", province: "Provincia de prueba", shippingConfirmed: true },
    shippingCents: 100, expectedSubtotalCents: 10000 * quantity, reservationMinutes: 30, notes: "FIXTURE TEMPORAL", items: [{ variantId: a, quantity }] });
  const get = (id: string) => db.order.findUniqueOrThrow({ where: { id }, include: { payments: true } });
  const command = async (id: string, action: string, extra: Record<string, unknown> = {}) => orderCommandSchema.parse({ orderId: id,
    version: (await get(id)).version, requestKey: randomUUID(), action, ...extra });
  const inventory = () => db.variant.findUniqueOrThrow({ where: { id: a } });
  try {
    stage = "crear fixtures aislados";
    const product = await db.product.create({ data: { id: productId, slug: productId.toLowerCase(), name: "Fixture temporal de pedidos",
      description: "No es un producto comercial. Se elimina al completar las verificaciones.", category: "mesa", artwork: "bowl", tone: "#fff", active: true, isDemo: true,
      weightGrams: 100, widthCm: 10, heightCm: 10, depthCm: 10,
      variants: { create: [a, b].map((id, index) => ({ id, sku: id, color: "Prueba", label: "Fixture", priceCents: 10000, stock: index ? 1 : 5 })) } } });
    stage = "creación e idempotencia";
    const original = request(2); const id = await createManagedOrder(db, original, actor);
    assert.equal((await inventory()).reserved, 2);
    assert.equal((await inventory()).stock, 5);
    assert.ok((await db.product.findUniqueOrThrow({ where: { id: productId } })).updatedAt > product.updatedAt);
    assert.equal(await createManagedOrder(db, original, actor), id);
    assert.equal((await inventory()).reserved, 2);
    await assert.rejects(createManagedOrder(db, { ...original, notes: "Solicitud distinta" }, actor), OrderError);
    stage = "precio y rollback de pedido mixto";
    await assert.rejects(createManagedOrder(db, { ...request(), expectedSubtotalCents: 1 }, actor), OrderError);
    await assert.rejects(createManagedOrder(db, { ...request(), expectedSubtotalCents: 30000, items: [{ variantId: a, quantity: 1 }, { variantId: b, quantity: 2 }] }, actor), OrderError);
    assert.equal((await inventory()).reserved, 2);
    assert.equal((await db.variant.findUniqueOrThrow({ where: { id: b } })).reserved, 0);
    stage = "competencia real por las últimas unidades";
    const competing = await Promise.allSettled([createManagedOrder(db, request(3), actor), createManagedOrder(db, request(3), actor)]);
    assert.equal(competing.filter((result) => result.status === "fulfilled").length, 1);
    assert.equal((await inventory()).reserved, 5);
    const winner = competing.find((result) => result.status === "fulfilled");
    if (winner?.status !== "fulfilled") throw new Error("Missing winner");
    const cancel = await command(winner.value, "CANCEL", { note: "Cancelación de fixture" });
    await changeManagedOrder(db, cancel, actor); await changeManagedOrder(db, cancel, actor);
    assert.equal((await inventory()).reserved, 2);
    stage = "reintento concurrente del mismo pedido";
    const repeated = request(); const duplicates = await Promise.all([createManagedOrder(db, repeated, actor), createManagedOrder(db, repeated, actor)]);
    assert.equal(duplicates[0], duplicates[1]); assert.equal((await inventory()).reserved, 3);
    await changeManagedOrder(db, await command(duplicates[0], "CANCEL", { note: "Cerrar prueba concurrente" }), actor);
    stage = "pago exacto e idempotente";
    const reference = `TEST-${randomUUID()}`;
    await assert.rejects(changeManagedOrder(db, await command(id, "PAY", { reference, amountCents: 1, verified: true }), actor), OrderError);
    const paid = await command(id, "PAY", { reference, amountCents: 20100, verified: true });
    assert.equal(await changeManagedOrder(db, paid, actor), "PAID");
    assert.equal(await changeManagedOrder(db, paid, actor), "PAID");
    assert.equal((await inventory()).reserved, 0); assert.equal((await inventory()).stock, 3);
    assert.equal(await db.stockMovement.count({ where: { reference: `sale:${id}:${a}` } }), 1);
    stage = "referencia de pago única";
    const other = await createManagedOrder(db, request(), actor);
    await assert.rejects(changeManagedOrder(db, await command(other, "PAY", { reference, amountCents: 10100, verified: true }), actor));
    assert.equal((await get(other)).status, "PENDING"); assert.equal((await inventory()).reserved, 1);
    await changeManagedOrder(db, await command(other, "CANCEL", { note: "Cerrar fixture de referencia" }), actor);
    stage = "preparación despacho entrega";
    await changeManagedOrder(db, await command(id, "PREPARE"), actor);
    await assert.rejects(changeManagedOrder(db, await command(id, "SHIP", { carrier: "Transportista de prueba", trackingCode: "", handedToCarrier: true }), actor), OrderError);
    await changeManagedOrder(db, await command(id, "SHIP", { carrier: "Transportista de prueba", trackingCode: "TEST-TRACK", handedToCarrier: true }), actor);
    await assert.rejects(changeManagedOrder(db, await command(id, "CANCEL", { note: "No debe cancelar despachado" }), actor), OrderError);
    await changeManagedOrder(db, await command(id, "DELIVER", { buyerReceiptConfirmed: true, receivedBy: "", note: "" }), actor);
    assert.equal((await get(id)).status, "DELIVERED");
    stage = "vencimiento y pago tardío";
    const expiredId = await createManagedOrder(db, request(2), actor);
    await db.order.update({ where: { id: expiredId }, data: { reservationExpiresAt: new Date(Date.now() - 60000) } });
    assert.equal(await expireReservations(db, 25, new Date(), [a, b]), 1);
    assert.equal(await expireReservations(db, 25, new Date(), [a, b]), 0);
    assert.equal((await inventory()).reserved, 0); assert.equal((await inventory()).stock, 3);
    await changeManagedOrder(db, await command(expiredId, "PAY", { reference: `TEST-${randomUUID()}`, amountCents: 20100, verified: true }), actor);
    assert.equal((await get(expiredId)).status, "REVIEW"); assert.equal((await inventory()).stock, 3);
    await changeManagedOrder(db, await command(expiredId, "REASSIGN"), actor);
    assert.equal((await inventory()).stock, 1);
    await changeManagedOrder(db, await command(expiredId, "CANCEL", { note: "Cliente cancela antes de despacho" }), actor);
    assert.equal((await inventory()).stock, 3); assert.equal((await get(expiredId)).refundPending, true);
    stage = "devolución manual sin doble restitución";
    const refund = await command(expiredId, "REFUND", { reference: `REFUND-${randomUUID()}`, amountCents: 20100, verified: true });
    await changeManagedOrder(db, refund, actor); await changeManagedOrder(db, refund, actor);
    assert.equal((await get(expiredId)).refundPending, false); assert.equal((await inventory()).stock, 3);
    assert.equal(await db.stockMovement.count({ where: { reference: `restore:${expiredId}:${a}` } }), 1);
    stage = "carrera entre pago tardío y vencimiento";
    const raceId = await createManagedOrder(db, request(), actor);
    await db.order.update({ where: { id: raceId }, data: { reservationExpiresAt: new Date(Date.now() - 60000) } });
    const late = await command(raceId, "PAY", { reference: `TEST-${randomUUID()}`, amountCents: 10100, verified: true });
    await Promise.allSettled([expireReservations(db, 25, new Date(), [a]), changeManagedOrder(db, late, actor)]);
    const race = await get(raceId);
    assert.ok(["EXPIRED", "REVIEW"].includes(race.status));
    assert.equal((await inventory()).reserved, 0); assert.equal((await inventory()).stock, 3);
    assert.ok(race.payments.length <= 1);
    stage = "rechazar mezcla real y muestra y abastecimiento pendiente";
    await assert.rejects(createManagedOrder(db, { ...request(), isDemo: false }, actor), OrderError);
    await db.variant.update({ where: { id: b }, data: { sourcing: "ON_REQUEST", supplierAvailable: 10, supplierConfirmed: true } });
    await assert.rejects(createManagedOrder(db, { ...request(), items: [{ variantId: b, quantity: 1 }] }, actor), OrderError);
    console.log("Pedidos: concurrencia real, idempotencia, reservas, pagos, vencimiento, revisión, despacho, cancelación, devolución y auditoría correctos.");
  } finally {
    stage = `limpieza después de ${stage}`;
    const own = await db.order.findMany({ where: { createdBy: actor }, select: { id: true, customerId: true } });
    await db.$transaction(async (tx) => {
      const ids = own.map((order) => order.id);
      await tx.payment.deleteMany({ where: { orderId: { in: ids } } });
      await tx.orderItem.deleteMany({ where: { orderId: { in: ids } } });
      await tx.order.deleteMany({ where: { id: { in: ids }, createdBy: actor } });
      await tx.customer.deleteMany({ where: { id: { in: own.map((order) => order.customerId) }, orders: { none: {} } } });
      await tx.stockMovement.deleteMany({ where: { variantId: { in: [a, b] } } });
      await tx.variant.deleteMany({ where: { productId, id: { in: [a, b] } } });
      await tx.product.deleteMany({ where: { id: productId } });
    });
    assert.equal(await db.order.count({ where: { createdBy: actor } }), 0);
    assert.equal(await db.product.count({ where: { id: productId } }), 0);
    console.log("Fixtures ficticios retirados. No se modificaron artículos ni pedidos del negocio.");
    await db.$disconnect();
  }
}
main().catch((error) => { console.error(`Verificación fallida en ${stage}:`, error instanceof Error ? error.name : "unknown"); process.exitCode = 1; });
