import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { randomUUID } from "node:crypto";
import { ShippingInformation } from "../src/components/shipping-information";
import { shippingOrigins, shippingOriginName } from "../src/lib/shipping";
import { storeOrderSchema } from "../src/lib/store-order-policy";
import { createOrderSchema } from "../src/lib/order-policy";

const request = {
  requestKey: randomUUID(), accessToken: "a".repeat(43),
  customer: { name: "Cliente de prueba", phone: "+54 11 0000-0000", email: "cliente-checkout@example.test", dni: "30123456" },
  delivery: { method: "NATIONAL", postalCode: "2000", address: "Domicilio de prueba 123", city: "Rosario", province: "Santa Fe" },
  expectedSubtotalCents: 1000, items: [{ variantId: "fixture", quantity: 1 }],
};

test("ambos orígenes se conservan desde la solicitud hasta los datos del pedido", () => {
  for (const origin of shippingOrigins) {
    const parsed = storeOrderSchema.parse({ ...request, delivery: { ...request.delivery, shippingOriginId: origin.id } });
    const managed = createOrderSchema.parse({
      requestKey: parsed.requestKey, customer: parsed.customer, delivery: { ...parsed.delivery, shippingConfirmed: true },
      expectedSubtotalCents: parsed.expectedSubtotalCents, items: parsed.items,
      shippingCents: 0, reservationMinutes: 1440, notes: "Envío pendiente de cotización",
    });
    assert.equal(managed.delivery.shippingOriginId, origin.id);
    assert.equal(shippingOriginName(origin.id), origin.name);
  }
  assert.equal(storeOrderSchema.safeParse({ ...request, delivery: { ...request.delivery, shippingOriginId: "origen-manipulado" } }).success, false);
  assert.equal(storeOrderSchema.safeParse({ ...request, shippingCents: 0 }).success, false);
  assert.ok(storeOrderSchema.safeParse(request).success, "compatibilidad de solicitudes anteriores");
});

test("la información indica quién paga y distingue despacho de retiro en la tienda", () => {
  for (const compact of [true, false]) {
    const html = renderToStaticMarkup(createElement(ShippingInformation, { compact }));
    for (const text of ["a cargo del comprador", "B1663", "C1104", "Antártida Argentina 1100", "no son locales de atención ni puntos de retiro"]) assert.ok(html.includes(text), text);
    assert.ok(!html.includes("envío gratis"));
  }
});
