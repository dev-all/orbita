import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseUnavailable, isTransientConnectionError, readWithConnectionRetry } from "../src/lib/database-read";
const immediately = async () => {};
test("una apertura fallida del catálogo se recupera en el único reintento", async () => {
  let calls = 0; let retries = 0;
  const result = await readWithConnectionRetry(async () => {
    calls++; if (calls === 1) throw new Error("Connection terminated due to connection timeout");
    return [{ id: "real", stock: 2 }];
  }, { wait: immediately, onRetry: () => { retries++; } });
  assert.equal(calls, 2); assert.equal(retries, 1); assert.deepEqual(result, [{ id: "real", stock: 2 }]);
});
test("dos cortes detienen la recuperación y no generan un bucle ni un catálogo vacío", async () => {
  let calls = 0;
  await assert.rejects(readWithConnectionRetry(async () => { calls++; throw Object.assign(new Error("corte"), { code: "ECONNRESET" }); }, { wait: immediately, onRetry: immediately }), DatabaseUnavailable);
  assert.equal(calls, 2);
});
test("errores de credenciales, esquema y transacciones no se repiten", async () => {
  for (const code of ["P1000", "P2002", "P2028", "28P01", "42P01"]) {
    let calls = 0; const original = Object.assign(new Error("fallo"), { code });
    await assert.rejects(readWithConnectionRetry(async () => { calls++; throw original; }, { wait: immediately }), (error) => error === original);
    assert.equal(calls, 1);
  }
});
test("la detección admite causas de red anidadas y evita ciclos de errores", () => {
  assert.equal(isTransientConnectionError(new Error("envoltorio", { cause: Object.assign(new Error("corte"), { code: "ETIMEDOUT" }) })), true);
  assert.equal(isTransientConnectionError(new Error("Error de programación")), false);
  const cycle: { cause?: unknown } = {}; cycle.cause = cycle;
  assert.equal(isTransientConnectionError(cycle), false);
});
