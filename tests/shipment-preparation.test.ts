import assert from "node:assert/strict";
import test from "node:test";
import { shipmentPreparationSchema, readShipmentPreparation } from "../src/lib/shipment-preparation";
import { mayTransition, orderCommandSchema } from "../src/lib/order-policy";

const preparation = { shippingOriginId: "san-miguel", postalCode: "b1663abc", postalCodeReviewed: true,
  parcels: [{ weightGrams: 950, heightCm: 12, widthCm: 25, lengthCm: 30 }], notes: "Proteger con cartón", measurementsConfirmed: true };
test("preparación exige mediciones enteras positivas y verificadas, CP y origen válidos", () => {
  const parsed = shipmentPreparationSchema.parse(preparation);
  assert.equal(parsed.postalCode, "B1663ABC");
  for (const changes of [{ postalCode: "" }, { shippingOriginId: "otro" }, { postalCodeReviewed: false }, { measurementsConfirmed: false },
    { parcels: [] }, { parcels: Array.from({ length: 11 }, () => preparation.parcels[0]) },
    ...[0, -1, 1.5, 100000].map((weightGrams) => ({ parcels: [{ ...preparation.parcels[0], weightGrams }] })),
    { parcels: [{ ...preparation.parcels[0], widthCm: 1000 }] }])
    assert.equal(shipmentPreparationSchema.safeParse({ ...preparation, ...changes }).success, false);
});
test("lectura de preparación tolera pedidos históricos y descarta datos dañados", () => {
  for (const delivery of [null, [], {}, { shipmentPreparation: preparation }, { shipmentPreparation: { preparedAt: "ayer" } }])
    assert.equal(readShipmentPreparation(delivery), null);
  const stored = { ...shipmentPreparationSchema.parse(preparation), preparedAt: "2026-12-05T15:00:00.000Z" };
  assert.deepEqual(readShipmentPreparation({ shipmentPreparation: stored, recipientDni: "30123456" }), stored);
});
test("PACK solo se permite mientras se cotiza y conserva controles de versión e idempotencia", () => {
  const command = { orderId: "order", version: 3, requestKey: "ba839da4-b409-4bb8-939e-a37200327612", action: "PACK", preparation };
  assert.equal(orderCommandSchema.safeParse(command).success, true);
  assert.equal(orderCommandSchema.safeParse({ ...command, version: -1 }).success, false);
  assert.equal(orderCommandSchema.safeParse({ ...command, requestKey: "" }).success, false);
  assert.equal(mayTransition("AWAITING_SHIPPING", "PACK"), true);
  for (const status of ["PENDING", "PAID", "PREPARING", "EXPIRED", "SHIPPED", "CANCELLED"] as const)
    assert.equal(mayTransition(status, "PACK"), false);
});
