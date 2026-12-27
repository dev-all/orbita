import assert from "node:assert/strict";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { isPaymentTestOrder, paymentTestMarker, paymentTestOrdersEnabled } from "../src/lib/payment-test-order";

test("el modo de pedido de prueba requiere activación explícita y marcador interno completo", () => {
  assert.equal(paymentTestOrdersEnabled({ MERCADOPAGO_ENV: "production", MERCADOPAGO_TEST_ORDERS_ENABLED: "true" }), false);
  assert.equal(paymentTestOrdersEnabled({ MERCADOPAGO_ENV: "test" }), false);
  const order = { id: "TEST-11111111-1111-4111-8111-111111111111", isDemo: true, deliveryAddress: { paymentTest: paymentTestMarker } };
  assert.equal(isPaymentTestOrder(order), true);
  assert.equal(isPaymentTestOrder({ ...order, isDemo: false }), false);
  assert.equal(isPaymentTestOrder({ ...order, id: "11111111-1111-4111-8111-111111111111" }), false);
  assert.equal(isPaymentTestOrder({ ...order, deliveryAddress: {} }), false);
});
test("pedido completo de prueba: roles, envío y pago verificado, sin tocar inventario comercial", () => {
  const result = spawnSync(process.execPath, ["--conditions=react-server", "--import", "tsx", "tests/helpers/payment-test-orders.ts"], {
    cwd: process.cwd(), encoding: "utf8", timeout: 30000, env: { ...process.env, DATABASE_URL: "", DIRECT_URL: "" },
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
});
