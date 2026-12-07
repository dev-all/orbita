import assert from "node:assert/strict";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { orderDateRange, reservationHealth } from "../src/lib/order-report";
import { orderCommandSchema } from "../src/lib/order-policy";

const base = { orderId: "memory-order", version: 0, requestKey: "11111111-1111-4111-8111-111111111111" };
test("fechas de entregados incluyen el día completo argentino y rechazan rangos inválidos", () => {
  const result = orderDateRange("2026-12-07", "2026-12-07", "DELIVERED");
  assert.equal(result.field, "deliveredAt");
  assert.equal(result.range.gte?.toISOString(), "2026-12-07T03:00:00.000Z");
  assert.equal(result.range.lt?.toISOString(), "2026-12-08T03:00:00.000Z");
  assert.equal(orderDateRange("", "", "SHIPPED").field, "createdAt");
  for (const [from, until] of [["2026-02-30", ""], ["2026-12-08", "2026-12-07"], ["wrong", ""]])
    assert.ok(orderDateRange(from, until).error);
});
test("el panel no cuenta como proceso automático y un cron antiguo o con error no indica salud", () => {
  const now = new Date("2026-12-07T12:00:00Z");
  const record = { id: "reservations:panel", lastSuccessAt: now, errorCode: null };
  assert.equal(reservationHealth([record], now).healthy, false);
  assert.equal(reservationHealth([record], now).panelLastSuccessAt, now.toISOString());
  assert.equal(reservationHealth([{ ...record, id: "reservations:cron", lastSuccessAt: new Date(now.getTime() - 10 * 60000) }], now).healthy, true);
  assert.equal(reservationHealth([{ ...record, id: "reservations:cron", lastSuccessAt: new Date(now.getTime() - 21 * 60000) }], now).healthy, false);
  assert.equal(reservationHealth([{ ...record, id: "reservations:cron", errorCode: "TIMEOUT" }], now).healthy, false);
});
test("costo cero requiere intención y motivo; Correo nunca equivale a reparto local", () => {
  const quote = { ...base, action: "QUOTE", shippingCents: 0, method: "NATIONAL", shippingService: "CORREO_ARGENTINO", shippingOriginId: "san-miguel", postalCode: "1663", postalCodeReviewed: true, confirmed: true };
  assert.equal(orderCommandSchema.safeParse(quote).success, false);
  assert.equal(orderCommandSchema.safeParse({ ...quote, zeroShippingConfirmed: true, zeroShippingReason: "Pago en destino" }).success, true);
  assert.equal(orderCommandSchema.safeParse({ ...quote, shippingCents: 100, method: "LOCAL" }).success, false);
});
test("despacho y recepción exigen confirmaciones independientes", () => {
  const ship = { ...base, action: "SHIP", carrier: "Correo Argentino", trackingCode: "TEST-CODE" };
  assert.equal(orderCommandSchema.safeParse(ship).success, false);
  assert.equal(orderCommandSchema.safeParse({ ...ship, handedToCarrier: true }).success, true);
  const deliver = { ...base, action: "DELIVER", receivedBy: "", note: "" };
  assert.equal(orderCommandSchema.safeParse(deliver).success, false);
  assert.equal(orderCommandSchema.safeParse({ ...deliver, buyerReceiptConfirmed: true }).success, true);
});
test("confirmar envío y cerrar pedidos se verifica en transacciones simuladas, sin conexión a PostgreSQL", () => {
  const result = spawnSync(process.execPath, ["--conditions=react-server", "--import", "tsx", "tests/helpers/order-operations.ts"], {
    cwd: process.cwd(), encoding: "utf8", timeout: 30000,
    env: { ...process.env, DATABASE_URL: "", DIRECT_URL: "" },
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
});
