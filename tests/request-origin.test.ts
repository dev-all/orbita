import { test } from "node:test";
import assert from "node:assert/strict";
import { allowedRequestOrigin } from "../src/lib/request-origin";
test("producción valida la dirección pública aunque el servidor use una dirección interna", () => {
  const config = { siteUrl: "https://tienda.example", production: true };
  const request = (origin: string) => new Request("http://localhost:3000/api/checkout/orders", { headers: { origin } });
  assert.equal(allowedRequestOrigin(request("https://tienda.example"), config), true);
  for (const origin of ["https://tienda.example.evil.test", "http://tienda.example", "null", "http://localhost:3000"])
    assert.equal(allowedRequestOrigin(request(origin), config), false);
  assert.equal(allowedRequestOrigin(request("https://tienda.example"), { production: true, siteUrl: undefined }), false);
});
test("desarrollo admite el origen local y rechaza solicitudes de otros sitios", () => {
  const request = (origin: string) => new Request("http://localhost:3000/api/checkout/orders", { headers: { origin } });
  assert.equal(allowedRequestOrigin(request("http://localhost:3000"), { production: false, siteUrl: undefined }), true);
  assert.equal(allowedRequestOrigin(request("https://evil.test"), { production: false, siteUrl: "http://localhost:3000" }), false);
});
