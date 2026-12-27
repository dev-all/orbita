import assert from "node:assert/strict";
import test from "node:test";
import { createHmac } from "node:crypto";
import { spawnSync } from "node:child_process";
import { buildMercadoPagoOrder, mercadoPagoRequest, mercadoPagoSignatureIssue, parseMercadoPagoOrder, paymentCents, readPaymentIntent,
  resolveMercadoPagoConfig, validMercadoPagoSignature, type MercadoPagoConfig } from "../src/lib/mercadopago";

const config: MercadoPagoConfig = { environment: "production", accessToken: "FAKE-UNIT-TOKEN", webhookSecret: "FAKE-UNIT-SECRET", applicationId: "123", sellerId: "456" };
const id = "ORD0123456789ABCDEFGHIJ";
const body = { id, type: "online", processing_mode: "manual", status: "processed", status_detail: "accredited", total_amount: "110.25", total_paid_amount: "110.25",
  currency: "ARS", country_code: "ARG", user_id: "456", integration_data: { application_id: "123" }, external_reference: "order-one",
  checkout_url: `https://www.mercadopago.com.ar/checkout/v1/redirect?order_id=${id}`,
  transactions: { payments: [{ id: "PAY0001", status: "processed", status_detail: "accredited", amount: "110.25", paid_amount: "110.25" }] } };
test("pagos requieren habilitación explícita e identidad de la cuenta al activar producción", () => {
  assert.throws(() => resolveMercadoPagoConfig({}));
  assert.throws(() => resolveMercadoPagoConfig({ MERCADOPAGO_ENV: "production", MERCADOPAGO_ACCESS_TOKEN: "fake", MERCADOPAGO_WEBHOOK_SECRET: "fake" }));
  const resolved = resolveMercadoPagoConfig({ MERCADOPAGO_ENV: "test", MERCADOPAGO_ACCESS_TOKEN: "APP_USR-FAKE-TEST", MERCADOPAGO_WEBHOOK_SECRET: "fake" });
  assert.equal(resolved.environment, "test");
});
test("acreditación exige cuenta, aplicación, moneda y suma exacta de transacciones", () => {
  assert.equal(parseMercadoPagoOrder(body, config).approved, true);
  for (const delta of [{ user_id: "999" }, { integration_data: { application_id: "999" } }, { currency: "USD" },
    { id: "ORDTST0123456789" }, { total_paid_amount: "110.24" }, { total_amount: 110.25 },
    { transactions: { payments: [] } }, { transactions: { payments: [{ ...body.transactions.payments[0], paid_amount: "1.00" }] } }])
    assert.throws(() => parseMercadoPagoOrder({ ...body, ...delta }, config));
  assert.equal(parseMercadoPagoOrder({ ...body, status: "processing" }, config).approved, false);
});
test("importes no admiten redondeos, exponentes ni cantidades negativas", () => {
  assert.equal(paymentCents("110.25"), 11025); assert.equal(paymentCents("0.01"), 1);
  for (const value of ["1e3", "-1", "1.234", " 1", "99999999", "NaN"]) assert.throws(() => paymentCents(value));
});
test("creación real admite campos de pago aún ausentes; acreditación siempre los exige", () => {
  const created = { ...body, status: "created", status_detail: undefined, total_paid_amount: undefined, transactions: undefined };
  const parsed = parseMercadoPagoOrder(created, config);
  assert.equal(parsed.statusDetail, "created"); assert.equal(parsed.paidCents, 0); assert.equal(parsed.approved, false);
  assert.throws(() => parseMercadoPagoOrder({ ...body, total_paid_amount: undefined }, config));
  assert.throws(() => parseMercadoPagoOrder({ ...body, status_detail: undefined }, config));
  assert.throws(() => parseMercadoPagoOrder({ ...body, status: "processing", total_paid_amount: undefined }, config));
});
test("firma de Orders conserva mayúsculas según el manifiesto del SDK oficial", () => {
  // Fixed public fixture: not produced by the application helper or a real credential.
  // SDK contract: https://github.com/mercadopago/sdk-nodejs/blob/master/src/utils/webhook/index.ts
  const fixtureId = "ORDTST01M4V4VSXCTN8ZN1FJ02KKMFGE";
  const secret = "PUBLIC-INTEROPERABILITY-FIXTURE";
  const headers = new Headers({ "x-request-id": "official-case-fixture",
    "x-signature": "ts=1797336000000,v1=abdfd5415112f542c6e281e3383ca1ad75d6babaff7644edd86d1233f85a7e38" });
  const query = new URLSearchParams({ "data.id": fixtureId, type: "order" });
  assert.equal(validMercadoPagoSignature(headers, query, secret), true);
  const changedCase = new URLSearchParams({ "data.id": fixtureId.replace("TST", "Tst"), type: "order" });
  assert.equal(validMercadoPagoSignature(headers, changedCase, secret), false);
  const lowerCaseHash = createHmac("sha256", secret).update("id:ordtst01m4v4vsxctn8zn1fj02kkmfge;request-id:official-case-fixture;ts:1797336000000;").digest("hex");
  const incorrectlyNormalized = new Headers(headers);
  incorrectlyNormalized.set("x-signature", `ts=1797336000000,v1=${lowerCaseHash}`);
  assert.equal(validMercadoPagoSignature(incorrectlyNormalized, query, secret), false);
});

test("firma vincula ID de URL, request ID y timestamp y rechaza parámetros ambiguos", () => {
  const query = new URLSearchParams({ "data.id": id, type: "order" }); const ts = "1797336000000";
  const signature = createHmac("sha256", config.webhookSecret).update(`id:${id};request-id:request-1;ts:${ts};`).digest("hex");
  const headers = new Headers({ "x-request-id": "request-1", "x-signature": `ts=${ts},v1=${signature}` });
  assert.equal(validMercadoPagoSignature(headers, query, config.webhookSecret), true);
  assert.equal(mercadoPagoSignatureIssue(headers, query, config.webhookSecret), null);
  assert.equal(validMercadoPagoSignature(headers, query, "OTHER-SECRET"), false);
  assert.equal(mercadoPagoSignatureIssue(headers, query, "OTHER-SECRET"), "SIGNATURE_MISMATCH");
  assert.equal(mercadoPagoSignatureIssue(headers, new URLSearchParams(), config.webhookSecret), "MISSING_DATA_ID");
  assert.equal(mercadoPagoSignatureIssue(headers, new URLSearchParams({ "data.id": "20261226" }), config.webhookSecret), "INVALID_DATA_ID");
  assert.equal(mercadoPagoSignatureIssue(new Headers(), query, config.webhookSecret), "MISSING_REQUEST_ID");
  assert.equal(mercadoPagoSignatureIssue(new Headers({ "x-request-id": "request-1" }), query, config.webhookSecret), "MISSING_SIGNATURE");
  assert.equal(mercadoPagoSignatureIssue(new Headers({ "x-request-id": "request-1", "x-signature": "invalid" }), query, config.webhookSecret), "INVALID_SIGNATURE_HEADER");
  const duplicate = new URLSearchParams(query); duplicate.append("data.id", id);
  assert.equal(validMercadoPagoSignature(headers, duplicate, config.webhookSecret), false);
  const modified = new Headers(headers); modified.set("x-request-id", "request-2");
  assert.equal(validMercadoPagoSignature(modified, query, config.webhookSecret), false);
});
test("el pedido del proveedor usa precios del servidor, suma envío y URLs de retorno de Orders API", () => {
  const intent = { key: "11111111-1111-4111-8111-111111111111", createdAt: "2026-12-15T12:00:00.000Z", expiresAt: "2026-12-15T14:00:00.000Z", amountCents: 11025, origin: "https://shop-orbita.vercel.app" };
  const order = { id: "order-one", number: "ORB-ONE", customerEmail: "buyer@example.com", subtotalCents: 10000, shippingCents: 1025, items: [{ productName: "Artículo", unitPriceCents: 5000, quantity: 2 }] };
  const result = buildMercadoPagoOrder(intent, order, "a".repeat(43));
  assert.equal(result.total_amount, "110.25"); assert.equal(result.items.length, 2);
  assert.equal(result.payer.email, "buyer@example.com");
  assert.throws(() => buildMercadoPagoOrder(intent, { ...order, customerEmail: null }, "a".repeat(43)));
  assert.throws(() => buildMercadoPagoOrder(intent, { ...order, customerEmail: "invalid" }, "a".repeat(43)));
  assert.equal(result.config.online.success_url, `https://shop-orbita.vercel.app/pedido/${"a".repeat(43)}`);
  assert.equal(result.expiration_time, "PT7140S");
  assert.throws(() => buildMercadoPagoOrder(intent, { ...order, shippingCents: 0 }, "a".repeat(43)));
});
test("respuestas y enlaces del proveedor no permiten redirecciones a terceros ni filtran errores", async () => {
  for (const url of [`https://www.mercadopago.com.ar.evil.test/checkout/v1/redirect?order_id=${id}`, `http://www.mercadopago.com.ar/checkout/v1/redirect?order_id=${id}`,
    `https://www.mercadopago.com.ar/checkout/v1/redirect?order_id=OTHER`]) assert.throws(() => parseMercadoPagoOrder({ ...body, checkout_url: url }, config));
  let calls = 0;
  await assert.rejects(mercadoPagoRequest(config, `/v1/orders/${id}`, undefined, undefined, async (_url, init) => {
    calls++; assert.equal(init.redirect, "error"); assert.equal(init.cache, "no-store");
    return new Response("PRIVATE-REMOTE-CONTENT", { status: 403 });
  }), (error: unknown) => error instanceof Error && !error.message.includes("PRIVATE-REMOTE"));
  assert.equal(calls, 1);
  assert.equal(readPaymentIntent({ mercadoPagoCheckout: { key: "bad" } }), null);
});
test("pagos, reservas y notificaciones se prueban en memoria sin conectar con producción", () => {
  const result = spawnSync(process.execPath, ["--conditions=react-server", "--import", "tsx", "tests/helpers/mercadopago-operations.ts"], {
    cwd: process.cwd(), encoding: "utf8", timeout: 30000, env: { ...process.env, DATABASE_URL: "", DIRECT_URL: "" },
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
});
