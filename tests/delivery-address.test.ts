import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { addressPartsSchema, formatDeliveryAddress } from "../src/lib/delivery-address";
import { georefQuerySchema, queryGeoref } from "../src/lib/georef";
import { storeOrderSchema } from "../src/lib/store-order-policy";

test("las sugerencias se acotan por ID de localidad y descartan resultados de otra zona o altura", async () => {
  const input = georefQuerySchema.parse({ action: "addresses", provinceId: "06", localityId: "06760010", streetName: "Belgrano", streetNumber: "1398" });
  const entry = { nomenclatura: "BELGRANO 1398, San Miguel", calle: { nombre: "BELGRANO" }, altura: { valor: 1398 }, provincia: { id: "06" }, localidad_censal: { id: "06760010" } };
  const transport: typeof fetch = async (url, options) => {
    const parsed = new URL(String(url));
    assert.equal(parsed.hostname, "apis.datos.gob.ar");
    assert.equal(parsed.searchParams.get("localidad_censal"), "06760010");
    assert.equal(options?.cache, "no-store");
    return Response.json({ direcciones: [entry, { ...entry, localidad_censal: { id: "06547020" } }, { ...entry, altura: { valor: 1399 } }, { ...entry, provincia: { id: "02" } }] });
  };
  const response = await queryGeoref(input, transport);
  assert.ok(response.addresses);
  assert.equal(response.addresses.length, 1);
  assert.equal(response.addresses[0].streetName, "BELGRANO");
});

test("la consulta de localidades filtra la provincia y no admite datos personales ni URLs arbitrarias", async () => {
  const input = georefQuerySchema.parse({ action: "localities", provinceId: "06", query: "San Miguel" });
  const data = await queryGeoref(input, async () => Response.json({ localidades: [
    { id: "06760010", nombre: "San Miguel", provincia: { id: "06" }, localidad_censal: { id: "06760010" } },
    { id: "02000010", nombre: "Otra ciudad", provincia: { id: "02" } },
  ] }));
  assert.ok(data.localities); assert.equal(data.localities.length, 1);
  assert.equal(georefQuerySchema.safeParse({ ...input, email: "privado@example.com" }).success, false);
  assert.equal(georefQuerySchema.safeParse({ ...input, provinceId: "99" }).success, false);
  await assert.rejects(queryGeoref(input, async () => new Response("", { status: 503 })));
});

test("la dirección escrita no exige usar Georef ni pedir revisión manual", () => {
  const parts = addressPartsSchema.parse({ streetName: "Belgrano", streetNumber: "1398", floor: "2", apartment: "B", provinceId: "06", localityId: "06760010" });
  const data = {
    requestKey: randomUUID(), accessToken: "a".repeat(43), customer: { name: "María Pérez", dni: "30123456", phone: "+54 9 11 1234 5678", email: "test@example.com" },
    delivery: { province: "Buenos Aires", city: "San Miguel", postalCode: "1663", address: formatDeliveryAddress(parts), addressParts: parts },
    expectedSubtotalCents: 100, items: [{ variantId: "fixture", quantity: 1 }],
  };
  assert.equal(storeOrderSchema.parse(data).delivery.addressReview, "CUSTOMER_ENTERED");
  for (const addressReview of ["", null, "CUSTOMER_ENTERED", "MANUAL_REVIEW", "CUSTOMER_CONFIRMED"]) {
    assert.ok(storeOrderSchema.safeParse({ ...data, delivery: { ...data.delivery, addressReview } }).success);
  }
  assert.equal(storeOrderSchema.safeParse({ ...data, delivery: { ...data.delivery, addressReview: "VERIFIED_BY_CARRIER" } }).success, false);
  const confirmed = { ...data.delivery, addressReview: "MANUAL_REVIEW" };
  assert.equal(storeOrderSchema.safeParse({ ...data, delivery: { ...confirmed, province: "Córdoba" } }).success, false);
  assert.equal(storeOrderSchema.safeParse({ ...data, delivery: { ...confirmed, address: "Otra calle 123" } }).success, false);
  assert.ok(formatDeliveryAddress(parts).includes("Piso 2, Depto. B"));
  assert.ok(addressPartsSchema.safeParse({ ...parts, streetNumber: "S/N" }).success);
});
