import { test } from "node:test";
import assert from "node:assert/strict";
import { createOrderSchema, orderCommandSchema, mayTransition, reservationExpired } from "../src/lib/order-policy";

const draft = { requestKey: "11111111-1111-4111-8111-111111111111", isDemo: false,
  customer: { name: "Cliente de prueba", phone: "+54 11 1234-5678", email: "" },
  delivery: { method: "NATIONAL", postalCode: "1643", address: "Dirección de prueba 123", city: "San Miguel", province: "Buenos Aires", shippingConfirmed: true },
  shippingCents: 10000, expectedSubtotalCents: 20000, reservationMinutes: 120, notes: "", items: [{ variantId: "one", quantity: 2 }] };

test("pedido exige contacto, dirección y envío confirmado; no admite precio ni identidad inyectados", () => {
  const parsed = createOrderSchema.parse(draft);
  assert.equal(parsed.customer.phone, "541112345678"); assert.equal(parsed.customer.email, null);
  assert.deepEqual(createOrderSchema.parse(parsed), parsed);
  for (const delta of [{ actorId: "other" }, { totalCents: 1 }, { reservationMinutes: 0 }, { reservationMinutes: 1441 },
    { customer: { ...draft.customer, phone: "123" } }, { delivery: { ...draft.delivery, shippingConfirmed: false } },
    { shippingCents: -1 }, { shippingCents: 0 }, { items: [{ variantId: "one", quantity: 0 }] },
    { items: [{ variantId: "one", quantity: 1, priceCents: 1 }] }, { items: [...draft.items, ...draft.items] }])
    assert.equal(createOrderSchema.safeParse({ ...draft, ...delta }).success, false);
});

test("vencimiento incluye el instante exacto y no libera reservas sin fecha por inferencia", () => {
  const date = new Date("2026-11-27T20:00:00Z");
  assert.equal(reservationExpired(date, date), true);
  assert.equal(reservationExpired(date, new Date(date.getTime() - 1)), false);
  assert.equal(reservationExpired(null, date), false);
});

test("transiciones impiden despacho sin preparación y cancelación después de despachar", () => {
  assert.equal(mayTransition("PENDING", "SHIP"), false);
  assert.equal(mayTransition("PAID", "SHIP"), false);
  assert.equal(mayTransition("PAID", "PREPARE"), true);
  assert.equal(mayTransition("PREPARING", "SHIP"), true);
  assert.equal(mayTransition("SHIPPED", "DELIVER"), true);
  assert.equal(mayTransition("SHIPPED", "CANCEL"), false);
  assert.equal(mayTransition("DELIVERED", "CANCEL"), false);
  assert.equal(mayTransition("EXPIRED", "PAY"), true);
  assert.equal(mayTransition("REVIEW", "REASSIGN"), true);
  assert.equal(mayTransition("REVIEW", "PREPARE"), false);
});

test("pagos y devoluciones requieren verificación, referencia e importe válidos", () => {
  const command = { action: "PAY", orderId: "order", version: 0, requestKey: draft.requestKey, reference: "TEST-123456", amountCents: 30000, verified: true };
  assert.equal(orderCommandSchema.safeParse(command).success, true);
  assert.equal(orderCommandSchema.safeParse({ ...command, verified: false }).success, false);
  assert.equal(orderCommandSchema.safeParse({ ...command, amountCents: -1 }).success, false);
  assert.equal(orderCommandSchema.safeParse({ ...command, reference: "" }).success, false);
  assert.equal(orderCommandSchema.safeParse({ ...command, version: -1 }).success, false);
  assert.equal(orderCommandSchema.safeParse({ ...command, status: "PAID" }).success, false);
});
