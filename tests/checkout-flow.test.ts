import { test } from "node:test";
import assert from "node:assert/strict";
import { checkoutFormValues, checkoutStepIssues, checkoutIssueStep, checkoutFieldName } from "../src/lib/checkout-flow";

function form() {
  const data = new FormData();
  for (const [key, value] of Object.entries({ name: "María Pérez", dni: "30123456", phone: "+54 9 11 1234 5678", email: "cliente@example.test" })) data.set(key, value);
  return data;
}
test("el primer paso valida solo los datos personales, sin exigir entrega anticipada", () => {
  const data = form();
  assert.deepEqual(checkoutStepIssues(0, checkoutFormValues(data)), []);
  assert.ok(checkoutStepIssues(1, checkoutFormValues(data)).length > 0);
  data.set("email", "correo-invalido");
  const issues = checkoutStepIssues(0, checkoutFormValues(data));
  assert.equal(checkoutIssueStep(issues), 0);
  assert.equal(checkoutFieldName(issues[0].path), "email");
});
test("la entrega exige confirmación y conserva la información necesaria al revisar", () => {
  const data = form();
  for (const [key, value] of Object.entries({ method: "NATIONAL", shippingOriginId: "caba-retiro", postalCode: "1663", address: "Belgrano 1398, Piso 2, Depto. B", city: "San Miguel", province: "Buenos Aires", provinceId: "06", localityId: "06760010", streetName: "Belgrano", streetNumber: "1398", floor: "2", apartment: "B", addressReview: "" })) data.set(key, value);
  const issues = checkoutStepIssues(1, checkoutFormValues(data));
  assert.equal(checkoutIssueStep(issues), 1);
  assert.ok(issues.some((issue) => checkoutFieldName(issue.path) === "manualAddressConfirmation"));
  data.set("addressReview", "MANUAL_REVIEW");
  assert.deepEqual(checkoutStepIssues(1, checkoutFormValues(data)), []);
  const captured = checkoutFormValues(data);
  assert.equal(captured.customer.dni, "30123456");
  assert.equal(captured.delivery.addressParts.floor, "2");
  assert.equal(captured.delivery.shippingOriginId, "caba-retiro");
  data.set("phone", "abc");
  assert.equal(checkoutIssueStep([...checkoutStepIssues(0, checkoutFormValues(data)), ...checkoutStepIssues(1, checkoutFormValues(data))]), 0);
});
test("los errores llevan a su paso y a un control visible", () => {
  assert.equal(checkoutFieldName(["delivery", "addressParts", "provinceId"]), "provinceId");
  assert.equal(checkoutFieldName(["delivery", "address"]), "streetName");
  assert.equal(checkoutFieldName(["delivery", "province"]), "provinceId");
  assert.equal(checkoutIssueStep([{ code: "custom", path: ["items"], message: "Revisá los productos" }]), 2);
});
