import { test } from "node:test";
import assert from "node:assert/strict";
import { exactDeliveryLocality, canSuggestDeliveryAddress } from "../src/lib/delivery-locality";

const city = { id: "06760010", name: "San Miguel", department: "San Miguel", censusId: "06760010" };
test("se puede buscar una dirección sin seleccionar primero un ID de localidad", () => {
  const values = { provinceId: "06", city: "San Miguel", streetName: "Belgrano", streetNumber: "1398" };
  assert.equal(canSuggestDeliveryAddress(values), true);
  for (const field of ["provinceId", "city", "streetName", "streetNumber"]) assert.equal(canSuggestDeliveryAddress({ ...values, [field]: "" }), false);
  assert.equal(canSuggestDeliveryAddress({ ...values, streetNumber: "S/N" }), false);
});
test("solo resuelve automáticamente una coincidencia exacta con zona censal inequívoca", () => {
  const other = { ...city, id: "06547020", name: "San Miguel del Monte", censusId: "06547020" };
  assert.deepEqual(exactDeliveryLocality("  sán   miguel ", [other, city]), city);
  assert.equal(exactDeliveryLocality("San Miguel", [other]), undefined);
  assert.equal(exactDeliveryLocality("San Miguel", [city, { ...city, censusId: "06000010" }]), undefined);
  assert.equal(exactDeliveryLocality("San Miguel", [{ ...city, censusId: null }]), undefined);
});
