import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StoreOrderReceipt } from "../src/components/store-order-receipt";
import type { StoreReceipt } from "../src/lib/store-order-service";

const initial: StoreReceipt = { number: "ORB-RECEIPT", status: "PENDING", shippingQuoted: true, subtotalCents: 10000,
  shippingCents: 1000, totalCents: 11000, reservationExpiresAt: "2026-12-15T14:00:00.000Z", reservationStatus: "ACTIVE",
  carrier: null, trackingCode: null, items: [{ productName: "Artículo", color: "Natural", variantLabel: "Unidad", quantity: 1, unitPriceCents: 10000 }], canPayOnline: true };
test("el comprobante ofrece pago cuando el servidor lo habilita y conserva el estado verificado", () => {
  const html = renderToStaticMarkup(createElement(StoreOrderReceipt, { initial, token: "a".repeat(43) }));
  assert.ok(html.includes("Pagar con Mercado Pago")); assert.ok(html.includes("Pendiente de pago"));
  assert.ok(!html.includes("No se realizó un cobro automático"));
});
test("un pedido pendiente de cotización o ya pagado no ofrece un cobro nuevo", () => {
  for (const status of ["AWAITING_SHIPPING", "PAID", "EXPIRED"] as const) {
    const html = renderToStaticMarkup(createElement(StoreOrderReceipt, { initial: { ...initial, status, canPayOnline: false }, token: "a".repeat(43) }));
    assert.ok(!html.includes("Pagar con Mercado Pago"));
  }
});
test("el comprobante distingue el pedido de prueba y su aprobación sin presentarlo como una venta real", () => {
  const pending = renderToStaticMarkup(createElement(StoreOrderReceipt, { initial: { ...initial, paymentTest: true, testPaymentResult: null }, token: "a".repeat(43) }));
  assert.ok(pending.includes("Pedido de prueba")); assert.ok(pending.includes("Probar pago con Mercado Pago"));
  assert.ok(!pending.includes("Productos reservados hasta"));
  const paid = renderToStaticMarkup(createElement(StoreOrderReceipt, { initial: { ...initial, status: "PAID", paymentTest: true, testPaymentResult: null, canPayOnline: false }, token: "a".repeat(43) }));
  assert.ok(paid.includes("Pago de prueba aprobado")); assert.ok(!paid.includes("Probar pago con Mercado Pago"));
});
