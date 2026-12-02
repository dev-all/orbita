import { test } from "node:test";
import assert from "node:assert/strict";
import { checkoutCustomerSchema } from "../src/lib/store-order-policy";

const customer = { name: "María José Pérez", phone: "+54 9 11 1234 5678", email: " Cliente@ejemplo.com ", dni: "30123456" };
test("datos personales admiten tildes y ñ, normalizan email y teléfono", () => {
  const parsed = checkoutCustomerSchema.parse(customer);
  assert.equal(parsed.email, "cliente@ejemplo.com");
  assert.equal(parsed.phone, "5491112345678");
  assert.equal(parsed.dni, "30123456");
  assert.ok(checkoutCustomerSchema.safeParse({ ...customer, name: "Íñigo Muñoz" }).success);
});
test("nombre, teléfono, email obligatorio y DNI se verifican también en servidor", () => {
  for (const name of ["Juan 123", "Juan_Pérez", "Juan", "<script> Pérez"]) assert.ok(!checkoutCustomerSchema.safeParse({ ...customer, name }).success);
  for (const phone of ["dfgdf", "+54 9 abc", "1234"]) assert.ok(!checkoutCustomerSchema.safeParse({ ...customer, phone }).success);
  for (const email of ["", null, "nombre@gmail,com.ar", "nombre@", "a b@gmail.com"]) assert.ok(!checkoutCustomerSchema.safeParse({ ...customer, email }).success);
  for (const dni of [undefined, "", "30.123.456", "3012345a", "123456", "123456789", " 30123456"]) assert.ok(!checkoutCustomerSchema.safeParse({ ...customer, dni }).success);
});
