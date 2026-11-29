import { test } from "node:test";
import assert from "node:assert/strict";
import { reservationMinutes } from "../src/lib/reservation-config";
import { mayTransition, orderCommandSchema } from "../src/lib/order-policy";
test("plazos configurables no aceptan valores fuera de los límites", () => {
  assert.equal(reservationMinutes(undefined, 1440), 1440);
  assert.equal(reservationMinutes("360", 1440), 360);
  for (const value of ["0", "-1", "1441", "1.5", "abc"]) assert.throws(() => reservationMinutes(value, 1440));
});
test("retomar exige reserva vencida y confirmación explícita", () => {
  assert.equal(mayTransition("EXPIRED", "REOPEN"), true);
  for (const state of ["PENDING", "AWAITING_SHIPPING", "PAID", "CANCELLED", "SHIPPED"] as const) assert.equal(mayTransition(state, "REOPEN"), false);
  const data = { orderId: "fixture", requestKey: "11111111-1111-4111-8111-111111111111", version: 1, action: "REOPEN" };
  assert.equal(orderCommandSchema.safeParse(data).success, false);
  assert.equal(orderCommandSchema.safeParse({ ...data, confirmed: true }).success, true);
});
