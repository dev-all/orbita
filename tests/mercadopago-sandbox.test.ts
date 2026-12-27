import assert from "node:assert/strict";
import test from "node:test";
import { newSandboxSession, runSandboxSession, sandboxOrderBody, verifySandboxSeller } from "../src/lib/mercadopago-sandbox";
import type { MercadoPagoConfig } from "../src/lib/mercadopago";

const config: MercadoPagoConfig = { environment: "test", accessToken: "UNIT-TEST-TOKEN", webhookSecret: "UNIT-TEST-SECRET", sellerId: null, applicationId: "123" };
const now = new Date("2026-12-15T12:00:00.000Z");
const seller = () => Response.json({ id: 456, site_id: "MLA", tags: ["test_user"] });
const id = "ORDTST0123456789ABCDEFGHIJ";
function orderResponse(reference: string, approved = false) {
  return Response.json({ id, type: "online", processing_mode: "manual", status: approved ? "processed" : "created", status_detail: approved ? "accredited" : "created",
    external_reference: reference, total_amount: "1000.00", total_paid_amount: approved ? "1000.00" : "0.00", currency: "ARS", country_code: "ARG", user_id: "456",
    integration_data: { application_id: "123" }, checkout_url: `https://www.mercadopago.com.ar/checkout/v1/redirect?order_id=${id}`,
    transactions: { payments: approved ? [{ id: "PAY-UNIT", amount: "1000.00", paid_amount: "1000.00", status: "processed", status_detail: "accredited" }] : [] } });
}
test("QA de pagos bloquea producción antes de cualquier llamada y no admite orígenes inseguros", async () => {
  const session = newSandboxSession("approved", "https://shop-orbita.vercel.app", now);
  let called = false;
  await assert.rejects(runSandboxSession({ ...config, environment: "production" }, session, "create", () => { called = true; }, async () => {
    called = true; throw new Error("Unexpected request");
  }, now));
  assert.equal(called, false);
  assert.throws(() => newSandboxSession("approved", "http://localhost:3000", now));
  assert.throws(() => newSandboxSession("approved", "https://user:password@example.com", now));
});
test("QA exige identidad de prueba argentina confirmada por la API", async () => {
  for (const body of [{ id: 456, site_id: "MLA", tags: ["normal"] }, { id: 456, site_id: "MLB", tags: ["test_user"] }]) {
    let count = 0;
    await assert.rejects(verifySandboxSeller(config, async (url) => { count++; assert.equal(url, "https://api.mercadopago.com/users/me"); return Response.json(body); }));
    assert.equal(count, 1);
  }
  await assert.rejects(verifySandboxSeller({ ...config, sellerId: "999" }, async () => seller()));
});
test("QA crea una sola order externa y consulta acreditación sin abrir una base", async () => {
  const session = newSandboxSession("approved", "https://shop-orbita.vercel.app", now);
  let posts = 0; let reads = 0; let saves = 0;
  const reference = sandboxOrderBody(session).external_reference;
  const transport = async (url: string, init: RequestInit) => {
    if (url.endsWith("/users/me")) return seller();
    if (init.method === "POST") {
      posts++; assert.ok(saves > 0); assert.equal(session.sellerId, "456");
      assert.equal(new Headers(init.headers).get("X-Idempotency-Key"), session.key);
      const body = JSON.parse(String(init.body));
      assert.equal(body.payer.email, "qa.orbita@example.com"); assert.equal(body.total_amount, "1000.00");
      assert.equal(body.config.online.success_url, "https://shop-orbita.vercel.app/pruebas/pago");
      return orderResponse(reference);
    }
    reads++; return orderResponse(reference, true);
  };
  const created = await runSandboxSession(config, session, "create", () => { saves++; }, transport, now);
  assert.equal(created.approved, false); assert.equal(created.environment, "test");
  const checked = await runSandboxSession(config, session, "status", () => { saves++; }, transport, now);
  assert.equal(checked.approved, true); assert.equal(checked.statusDetail, "accredited");
  await runSandboxSession(config, session, "create", () => { saves++; }, transport, now);
  assert.equal(posts, 1); assert.equal(reads, 2);
});
test("un corte al crear QA conserva clave y cuerpo para recuperar el mismo intento", async () => {
  const session = newSandboxSession("rejected", "https://shop-orbita.vercel.app", now);
  const bodies: string[] = []; const keys: string[] = [];
  const transport = async (url: string, init: RequestInit) => {
    if (url.endsWith("/users/me")) return seller();
    bodies.push(String(init.body)); keys.push(new Headers(init.headers).get("X-Idempotency-Key")!);
    if (bodies.length === 1) throw new Error("Connection closed after sending");
    return orderResponse(sandboxOrderBody(session).external_reference);
  };
  await assert.rejects(runSandboxSession(config, session, "create", () => {}, transport, now));
  assert.equal(session.resource, undefined);
  await runSandboxSession(config, session, "create", () => {}, transport, now);
  assert.equal(bodies[0], bodies[1]); assert.equal(keys[0], keys[1]);
});
test("QA no expone recursos de otro ambiente ni consulta una sesión sin order", async () => {
  const session = newSandboxSession("pending", "https://shop-orbita.vercel.app", now);
  let touched = false;
  await assert.rejects(runSandboxSession(config, session, "status", () => {}, async () => { touched = true; return seller(); }, now));
  assert.equal(touched, false);
  await assert.rejects(runSandboxSession(config, session, "create", () => {}, async (url) => {
    if (url.endsWith("/users/me")) return seller();
    const json = await orderResponse(sandboxOrderBody(session).external_reference).json();
    return Response.json({ ...json, id: "ORD0123456789ABCDEFGHIJ" });
  }, now));
  assert.equal(session.resource, undefined);
});
