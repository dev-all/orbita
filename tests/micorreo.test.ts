import assert from "node:assert/strict";
import test from "node:test";
import { buildMiCorreoRateRequest, quoteMiCorreo, ratePriceToCents, resolveMiCorreoConfig, ShippingQuoteError, type QuoteTransport } from "../src/lib/micorreo";
import { shipmentPreparationSchema, readShipmentPreparation } from "../src/lib/shipment-preparation";

const preparation = shipmentPreparationSchema.parse({ shippingOriginId: "san-miguel", postalCode: "C1104ACQ", postalCodeReviewed: true,
  parcels: [{ weightGrams: 950, heightCm: 12, widthCm: 25, lengthCm: 30 }], notes: "", measurementsConfirmed: true });
const config = { environment: "qa" as const, username: "TEST_ONLY_USER", password: "TEST_ONLY_NOT_A_CREDENTIAL", customerId: "TEST_ONLY_CUSTOMER" };
const now = () => Date.parse("2026-12-05T15:00:00Z");
const response = { customerId: config.customerId, validTo: "2026-12-05T13:00:00-03:00",
  rates: [{ deliveredType: "D", productType: "CP", productName: "Servicio de prueba", price: 100.01 }] };
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
function emulator(data: unknown = response): QuoteTransport {
  return async (url) => json(url.endsWith("/token") ? { token: "TEST_ONLY_TOKEN", expires: "2026-12-05 13:00:00" } : data);
}
const code = (expected: ShippingQuoteError["code"]) => (error: unknown) => error instanceof ShippingQuoteError && error.code === expected;
test("QA no cotiza pedidos reales ni producción y ningún ambiente se habilita implícitamente", () => {
  const env = { APP_ENV: "development", CORREO_API_ENV: "qa", CORREO_API_USERNAME: config.username,
    CORREO_API_PASSWORD: config.password, CORREO_CUSTOMER_ID: config.customerId };
  assert.equal(resolveMiCorreoConfig(env, true).environment, "qa");
  assert.throws(() => resolveMiCorreoConfig(env, false), code("DISABLED"));
  assert.throws(() => resolveMiCorreoConfig({ ...env, APP_ENV: "production" }, true), code("DISABLED"));
  for (const changes of [{ CORREO_API_ENV: "disabled" }, { CORREO_API_ENV: undefined }, { CORREO_CUSTOMER_ID: "" }, { CORREO_API_PASSWORD: "" }])
    assert.throws(() => resolveMiCorreoConfig({ ...env, ...changes }, true), code("DISABLED"));
  assert.equal(resolveMiCorreoConfig({ ...env, APP_ENV: "production", CORREO_API_ENV: "production" }, false).environment, "production");
  assert.throws(() => resolveMiCorreoConfig({ ...env, CORREO_API_ENV: "production" }, true), code("DISABLED"));
});

test("cotiza el paquete embalado en gramos/cm y reduce CPA a CP conservando el original", () => {
  assert.deepEqual(buildMiCorreoRateRequest(preparation, config.customerId), { customerId: config.customerId,
    postalCodeOrigin: "1663", postalCodeDestination: "1104", deliveredType: "D", dimensions: { weight: 950, height: 12, width: 25, length: 30 } });
  assert.equal(preparation.postalCode, "C1104ACQ");
  assert.equal(buildMiCorreoRateRequest({ ...preparation, shippingOriginId: "caba-retiro", postalCode: "1663" }, config.customerId).postalCodeOrigin, "1104");
  const saved = readShipmentPreparation({ shipmentPreparation: { ...preparation, preparedAt: "2026-12-05T15:00:00.000Z" } });
  assert.ok(saved);
  assert.deepEqual(buildMiCorreoRateRequest(saved, config.customerId), buildMiCorreoRateRequest(preparation, config.customerId));
});
test("rechaza multibulto y medidas no admitidas antes de contactar al proveedor", async () => {
  let calls = 0; const transport: QuoteTransport = async () => { calls++; return json({}); };
  for (const parcels of [[...preparation.parcels, ...preparation.parcels], [{ ...preparation.parcels[0], weightGrams: 25001 }],
    [{ ...preparation.parcels[0], lengthCm: 151 }]])
    await assert.rejects(quoteMiCorreo(config, { ...preparation, parcels }, transport, now), code("INPUT"));
  assert.equal(calls, 0);
});
test("transporte emulado verifica token Basic, Bearer, host QA y ausencia de caché/redirecciones", async () => {
  const paths: string[] = [];
  const transport: QuoteTransport = async (url, init) => {
    paths.push(url); assert.equal(init.method, "POST"); assert.equal(init.cache, "no-store"); assert.equal(init.redirect, "error"); assert.ok(init.signal);
    const authorization = new Headers(init.headers).get("Authorization");
    if (url.endsWith("/token")) { assert.equal(authorization, `Basic ${Buffer.from(`${config.username}:${config.password}`).toString("base64")}`); return json({ token: "TEST_ONLY_TOKEN" }); }
    assert.equal(authorization, "Bearer TEST_ONLY_TOKEN");
    assert.deepEqual(JSON.parse(String(init.body)), buildMiCorreoRateRequest(preparation, config.customerId)); return json(response);
  };
  const quote = await quoteMiCorreo(config, preparation, transport, now);
  assert.deepEqual(paths, ["https://apitest.correoargentino.com.ar/micorreo/v1/token", "https://apitest.correoargentino.com.ar/micorreo/v1/rates"]);
  assert.equal(quote.environment, "qa"); assert.equal(quote.rates[0].priceCents, 10001);
});
test("errores del proveedor y de red no filtran contenido ni reintentan automáticamente", async () => {
  for (const [status, expected] of [[401, "AUTH"], [403, "AUTH"], [429, "LIMIT"], [400, "UNAVAILABLE"], [500, "UNAVAILABLE"]] as const) {
    let calls = 0;
    await assert.rejects(quoteMiCorreo(config, preparation, async () => { calls++; return json({ message: "PRIVATE_RESPONSE" }, status); }, now),
      (error: unknown) => code(expected)(error) && error instanceof Error && !error.message.includes("PRIVATE_RESPONSE"));
    assert.equal(calls, 1);
  }
  await assert.rejects(quoteMiCorreo(config, preparation, async () => { throw new Error("PRIVATE_NETWORK_DETAIL"); }, now), code("UNAVAILABLE"));
  await assert.rejects(quoteMiCorreo(config, preparation, async () => { throw new DOMException("timeout", "AbortError"); }, now), code("UNAVAILABLE"));
});
test("rechaza tarifas vencidas, sin zona horaria, de otro cliente o sin entrega a domicilio", async () => {
  for (const [data, expected] of [
    [{ ...response, validTo: "2026-12-05T15:00:00Z" }, "EXPIRED"],
    [{ ...response, validTo: "2026-12-05 13:00:00" }, "RESPONSE"],
    [{ ...response, customerId: "OTHER" }, "RESPONSE"],
    [{ ...response, rates: [] }, "RESPONSE"],
    [{ ...response, rates: [{ ...response.rates[0], deliveredType: "S" }] }, "RESPONSE"],
    [{ ...response, rates: [{ ...response.rates[0], price: 100.001 }] }, "RESPONSE"],
  ] as const) await assert.rejects(quoteMiCorreo(config, preparation, emulator(data), now), code(expected));
});
test("importes se convierten a centavos exactos y no se redondea una respuesta inválida", () => {
  assert.equal(ratePriceToCents(498.06), 49806); assert.equal(ratePriceToCents(100.1), 10010);
  for (const value of [0, -1, 1.001, NaN, Infinity, 10000000]) assert.throws(() => ratePriceToCents(value), code("RESPONSE"));
});
test("respuestas malformadas o demasiado grandes se descartan", async () => {
  await assert.rejects(quoteMiCorreo(config, preparation, async () => new Response("not json"), now), code("UNAVAILABLE"));
  await assert.rejects(quoteMiCorreo(config, preparation, async () => json({ token: "X".repeat(70000) }), now), code("RESPONSE"));
  await assert.rejects(quoteMiCorreo(config, preparation, async () => json({ token: "" }), now), code("RESPONSE"));
});
test("la consulta aborta al agotar su plazo total, sin esperar indefinidamente", async (context) => {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const transport: QuoteTransport = async (_url, init) => new Promise((_resolve, reject) => {
    init.signal?.addEventListener("abort", () => reject(new DOMException("timeout", "AbortError")), { once: true });
  });
  const result = assert.rejects(quoteMiCorreo(config, preparation, transport, now), code("UNAVAILABLE"));
  context.mock.timers.tick(8000);
  await result;
  context.mock.timers.reset();
});
