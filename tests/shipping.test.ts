import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { randomUUID } from "node:crypto";
import { ShippingInformation } from "../src/components/shipping-information";
import { shippingOrigins, shippingOriginName } from "../src/lib/shipping";
import { storeOrderSchema } from "../src/lib/store-order-policy";
import { createOrderSchema, orderCommandSchema } from "../src/lib/order-policy";

const request = {
  requestKey: randomUUID(), accessToken: "a".repeat(43),
  customer: { name: "Cliente de prueba", phone: "+54 11 0000-0000", email: "cliente-checkout@example.test", dni: "30123456" },
  delivery: { postalCode: "2000", address: "Domicilio de prueba 123", city: "Rosario", province: "Santa Fe" },
  expectedSubtotalCents: 1000, items: [{ variantId: "fixture", quantity: 1 }],
};

test("el cliente solo indica destino y el operador define origen y modalidad al cotizar", () => {
  const parsed = storeOrderSchema.parse(request);
  assert.equal("method" in parsed.delivery, false);
  assert.equal("shippingOriginId" in parsed.delivery, false);
  for (const origin of shippingOrigins) {
    const managed = createOrderSchema.parse({
      requestKey: parsed.requestKey, customer: parsed.customer, delivery: { ...request.delivery, method: "NATIONAL", shippingOriginId: origin.id, shippingConfirmed: true },
      expectedSubtotalCents: parsed.expectedSubtotalCents, items: parsed.items,
      shippingCents: 0, zeroShippingConfirmed: true, zeroShippingReason: "Pago de envío en destino", reservationMinutes: 1440, notes: "Costo acordado",
    });
    assert.equal(managed.delivery.shippingOriginId, origin.id);
    assert.equal(shippingOriginName(origin.id), origin.name);
    for (const method of ["LOCAL", "NATIONAL"]) {
      assert.ok(orderCommandSchema.safeParse({ action: "QUOTE", orderId: "fixture", version: 0, requestKey: randomUUID(), shippingCents: 100, confirmed: true, method, shippingOriginId: origin.id, postalCode: "2000", postalCodeReviewed: true }).success);
    }
    assert.equal(storeOrderSchema.safeParse({ ...request, delivery: { ...request.delivery, shippingOriginId: origin.id } }).success, false);
  }
  assert.equal(storeOrderSchema.safeParse({ ...request, delivery: { ...request.delivery, method: "LOCAL" } }).success, false);
  assert.equal(orderCommandSchema.safeParse({ action: "QUOTE", orderId: "fixture", version: 0, requestKey: randomUUID(), shippingCents: 100, confirmed: true }).success, false);
  assert.equal(storeOrderSchema.safeParse({ ...request, delivery: { ...request.delivery, shippingOriginId: "origen-manipulado" } }).success, false);
  assert.equal(storeOrderSchema.safeParse({ ...request, shippingCents: 0 }).success, false);
  assert.ok(storeOrderSchema.safeParse(request).success);
});

test("la información indica quién paga y distingue despacho de retiro en la tienda", () => {
  for (const compact of [true, false]) {
    const html = renderToStaticMarkup(createElement(ShippingInformation, { compact }));
    for (const text of ["a cargo del comprador", "B1663", "C1104", "Antártida Argentina 1100", "no son locales de atención ni puntos de retiro"]) assert.ok(html.includes(text), text);
    assert.ok(!html.includes("envío gratis"));
  }
});
