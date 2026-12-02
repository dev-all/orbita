import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { checkoutDeliverySchema } from "../src/lib/store-order-policy";
import { orderCommandSchema } from "../src/lib/order-policy";
import { checkoutFormValues } from "../src/lib/checkout-flow";

const delivery = { postalCode: "", postalCodePending: true, province: "Buenos Aires", city: "San Miguel", address: "Belgrano 1398", addressReview: "MANUAL_REVIEW", addressParts: { provinceId: "06", streetName: "Belgrano", streetNumber: "1398", floor: "", apartment: "" } };
test("el comprador puede dejar el código postal pendiente sin omitir su domicilio", () => {
  assert.ok(checkoutDeliverySchema.safeParse(delivery).success);
  assert.equal(checkoutDeliverySchema.safeParse({ ...delivery, postalCodePending: false }).success, false);
  assert.equal(checkoutDeliverySchema.safeParse({ ...delivery, address: "" }).success, false);
  assert.equal(checkoutDeliverySchema.safeParse({ ...delivery, city: "" }).success, false);
  assert.equal(checkoutDeliverySchema.parse({ ...delivery, addressReview: "" }).addressReview, "CUSTOMER_ENTERED");
  assert.equal(checkoutDeliverySchema.safeParse({ ...delivery, postalCode: "1663" }).success, false);
  assert.equal(checkoutDeliverySchema.safeParse({ ...delivery, postalCodeReviewed: true }).success, false);
});
test("un código informado conserva la validación y las solicitudes anteriores funcionan", () => {
  const { postalCodePending, ...previous } = delivery;
  assert.equal(postalCodePending, true);
  const result = checkoutDeliverySchema.parse({ ...previous, postalCode: " b1663abc " });
  assert.equal(result.postalCodePending, false);
  assert.equal(result.postalCode, "B1663ABC");
  for (const postalCode of ["", "123", "<script>", "NO SE"]) assert.equal(checkoutDeliverySchema.safeParse({ ...previous, postalCode }).success, false);
});
test("la confirmación del operador exige código postal y revisión explícita", () => {
  const quote = { action: "QUOTE", orderId: "fixture", version: 0, requestKey: randomUUID(), shippingCents: 2000, method: "NATIONAL", shippingOriginId: "san-miguel", confirmed: true, postalCode: "b1663abc", postalCodeReviewed: true };
  const parsed = orderCommandSchema.parse(quote);
  assert.equal(parsed.action === "QUOTE" && parsed.postalCode, "B1663ABC");
  for (const extra of [{ postalCode: "" }, { postalCode: undefined }, { postalCodeReviewed: false }, { postalCodeReviewed: undefined }]) assert.equal(orderCommandSchema.safeParse({ ...quote, ...extra }).success, false);
});
test("el formulario conserva la elección de código pendiente al pasar a revisión", () => {
  const form = new FormData(); form.set("postalCode", ""); form.set("postalCodePending", "on"); form.set("city", "San Miguel");
  const values = checkoutFormValues(form);
  assert.equal(values.delivery.postalCodePending, true);
  assert.equal(values.delivery.postalCode, "");
  assert.equal(values.delivery.city, "San Miguel");
  form.delete("postalCodePending"); form.set("postalCode", "1663");
  assert.equal(checkoutFormValues(form).delivery.postalCodePending, false);
  assert.equal(checkoutFormValues(form).delivery.postalCode, "1663");
});
