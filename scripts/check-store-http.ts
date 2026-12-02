import { config } from "dotenv";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { getDb } from "../src/lib/db";
import { accessHash } from "../src/lib/store-order-service";
config({ path: ".env.local", quiet: true }); config({ quiet: true });
async function main() {
  if (process.env.APP_ENV !== "development") throw new Error("Development required");
  const db = getDb(); const fixture = `HTTP-CHECK-${randomUUID()}`; const variantId = `${fixture}-A`;
  const token = randomBytes(32).toString("base64url"); const tokenHash = accessHash(token); let client: string | undefined;
  try {
    await db.product.create({ data: { id: fixture, slug: fixture.toLowerCase(), name: "Fixture temporal HTTP", description: "Datos ficticios exclusivos de verificación, eliminados al terminar.", category: "mesa", artwork: "bowl", tone: "#fff", active: true, isDemo: false,
      weightGrams: 100, widthCm: 10, heightCm: 10, depthCm: 10, variants: { create: { id: variantId, sku: variantId, color: "Prueba", label: "Fixture", stock: 2, priceCents: 10000 } } } });
    const input = { requestKey: randomUUID(), accessToken: token, customer: { name: "Cliente ficticio HTTP", phone: "+54 11 0000-0000", email: `${fixture.toLowerCase()}@example.test`, dni: "30123456" }, delivery: { method: "NATIONAL", postalCode: "1643", address: "Dirección ficticia 123", city: "Prueba", province: "Prueba" }, expectedSubtotalCents: 10000, items: [{ variantId, quantity: 1 }] };
    const send = () => fetch("http://localhost:3000/api/checkout/orders", { method: "POST", headers: { origin: "http://localhost:3000", "Content-Type": "application/json", ...(client ? { cookie: `orbita_checkout_client=${client}` } : {}) }, body: JSON.stringify(input), signal: AbortSignal.timeout(60000) });
    const first = await send(); assert.equal(first.status, 201); client = first.headers.get("set-cookie")?.match(/orbita_checkout_client=([a-f0-9-]{36})/)?.[1];
    const response = await first.json(); assert.equal(response.receiptUrl, `/pedido/${token}`);
    assert.equal((await send()).status, 201);
    assert.equal(await db.order.count({ where: { publicTokenHash: tokenHash } }), 1);
    assert.equal((await db.variant.findUniqueOrThrow({ where: { id: variantId } })).reserved, 1);
    const receipt = await fetch(`http://localhost:3000/api/checkout/orders/${token}`); assert.equal(receipt.status, 200);
    const data = (await receipt.json()).order; assert.equal(data.status, "AWAITING_SHIPPING"); assert.equal(data.shippingQuoted, false);
    for (const key of ["customerName", "customerPhone", "customerEmail", "deliveryAddress", "publicTokenHash"]) assert.equal(key in data, false);
    const page = await fetch(`http://localhost:3000/pedido/${token}`); assert.equal(page.status, 200);
    assert.match(await page.text(), /Envío a cotizar/);
    console.log("HTTP: creación 201, reintento 201 sin duplicación, comprobante privado 200 y página 200 aprobados.");
  } finally {
    const own = await db.order.findMany({ where: { publicTokenHash: tokenHash, items: { some: { variantId } } }, select: { id: true, customerId: true } });
    await db.$transaction(async (tx) => {
      const ids = own.map((order) => order.id);
      await tx.payment.deleteMany({ where: { orderId: { in: ids } } });
      await tx.orderItem.deleteMany({ where: { orderId: { in: ids } } });
      await tx.order.deleteMany({ where: { id: { in: ids } } });
      await tx.customer.deleteMany({ where: { id: { in: own.map((order) => order.customerId) }, orders: { none: {} } } });
      await tx.stockMovement.deleteMany({ where: { variantId } });
      await tx.variant.deleteMany({ where: { id: variantId, productId: fixture } });
      await tx.product.deleteMany({ where: { id: fixture } });
      if (client) await tx.checkoutThrottle.deleteMany({ where: { id: accessHash(`checkout:client:${client}`) } });
    });
    console.log("Registros HTTP ficticios propios retirados. No se enviaron mensajes ni se cobraron importes.");
    await db.$disconnect();
  }
}
main().catch((error) => { console.error("Prueba HTTP fallida:", error instanceof Error ? error.name : "Error"); process.exitCode = 1; });
