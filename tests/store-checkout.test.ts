import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
import { demoProducts } from "../src/lib/catalog-data";
import { defaultVariant, productPrice, formatMoney, reviewCart } from "../src/lib/commerce";
import { sanitizeCart } from "../src/lib/cart-policy";
import { storeOrderSchema } from "../src/lib/store-order-policy";
import { BodyError, readRequestJson } from "../src/lib/request-json";

test("precio visible y selección inicial usan variantes disponibles y conservan centavos", () => {
  const product = { ...demoProducts[0], variants: [
    { ...demoProducts[0].variants[0], stock: 0, priceCents: 100 },
    { ...demoProducts[0].variants[1], stock: 2, priceCents: 12345 },
  ] };
  assert.equal(productPrice(product), 12345);
  assert.equal(defaultVariant(product).id, product.variants[1].id);
  assert.match(formatMoney(12345), /123,45/);
});
test("carrito persistido descarta entradas inválidas y limita duplicados", () => {
  assert.deepEqual(sanitizeCart([null, { variantId: "a", quantity: -1 }, { variantId: "a", quantity: 18 },
    { variantId: "a", quantity: 8 }, { variantId: "b", quantity: 1.5 }]), [{ variantId: "a", quantity: 20 }]);
  assert.deepEqual(sanitizeCart({ items: [] }), []);
});
test("revisión identifica cambios de precio, exceso de stock y artículos retirados", () => {
  const variant = demoProducts[0].variants[0];
  const result = reviewCart([{ variantId: variant.id, quantity: 20, unitPriceCents: 1 }, { variantId: "retirado", quantity: 1 }], demoProducts);
  assert.equal(result[0].priceChanged, true); assert.ok(result[0].issue); assert.ok(result[1].issue);
});
test("solicitud pública rechaza precio, identidad, envío y variantes duplicadas inyectados", () => {
  const input = { requestKey: randomUUID(), accessToken: randomBytes(32).toString("base64url"),
    customer: { name: "Cliente ficticio", phone: "+54 11 0000-0000", email: "cliente-checkout@example.test", dni: "30123456" },
    delivery: { postalCode: "1643", address: "Dirección ficticia 123", city: "Prueba", province: "Prueba" },
    expectedSubtotalCents: 100, items: [{ variantId: "fixture", quantity: 1 }] };
  const parsed = storeOrderSchema.parse(input);
  assert.deepEqual(storeOrderSchema.parse(parsed), parsed);
  for (const extra of [{ shippingCents: 0 }, { actorId: "admin" }, { accessToken: "corto" },
    { items: [{ variantId: "fixture", quantity: 21 }] }, { items: [...input.items, ...input.items] },
    { items: [{ ...input.items[0], unitPriceCents: 1 }] },
    { delivery: { ...input.delivery, productPackageSnapshot: { parcel: { weightGrams: 1 } } } }]) assert.equal(storeOrderSchema.safeParse({ ...input, ...extra }).success, false);
});
test("lector JSON limita bytes incluso sin Content-Length y rechaza JSON inválido", async () => {
  assert.deepEqual(await readRequestJson(new Request("https://example.com", { method: "POST", body: '{"a":1}' })), { a: 1 });
  await assert.rejects(readRequestJson(new Request("https://example.com", { method: "POST", body: "{" })), (error) => error instanceof BodyError && error.status === 400);
  await assert.rejects(readRequestJson(new Request("https://example.com", { method: "POST", body: '"' + "á".repeat(20) + '"' }), 25), (error) => error instanceof BodyError && error.status === 413);
});
