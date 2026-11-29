import { test } from "node:test";
import assert from "node:assert/strict";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { config } from "../src/proxy";

test("Clerk atiende el acceso administrativo y su script y API proxificados", () => {
  for (const url of [
    "/admin", "/admin/ingresar", "/admin/pedidos",
    "/__clerk", "/__clerk/npm/@clerk/clerk-js@6/dist/clerk.browser.js",
    "/__clerk/v1/environment", "/__clerk/v1/client/sign_ins",
  ]) {
    assert.equal(unstable_doesMiddlewareMatch({ config, nextConfig: {}, url }), true, url);
  }
});

test("la integración no intercepta catálogo, checkout ni recursos de Next", () => {
  for (const url of ["/", "/buscar?q=mantel", "/productos/mantel", "/api/checkout/orders", "/_next/static/app.js", "/__clerk-other"]) {
    assert.equal(unstable_doesMiddlewareMatch({ config, nextConfig: {}, url }), false, url);
  }
});
