// Offline contract fixture. No .env, database, real credentials or network calls.
import assert from "node:assert/strict";
import { quoteMiCorreo, type QuoteTransport } from "../src/lib/micorreo";
import { shipmentPreparationSchema } from "../src/lib/shipment-preparation";
import { miCorreoExampleClient, miCorreoExampleInput } from "../src/lib/correo/emulator";

const preparation = shipmentPreparationSchema.parse({ shippingOriginId: "san-miguel", postalCode: "C1104ACQ", postalCodeReviewed: true,
  parcels: [{ weightGrams: 950, heightCm: 12, widthCm: 25, lengthCm: 30 }], notes: "Fixture aislado", measurementsConfirmed: true });
const customerId = "TEST_ONLY_CUSTOMER";
const transport: QuoteTransport = async (url) => {
  if (url === "https://apitest.correoargentino.com.ar/micorreo/v1/token") return Response.json({ token: "TEST_ONLY_TOKEN" });
  assert.equal(url, "https://apitest.correoargentino.com.ar/micorreo/v1/rates");
  return Response.json({ customerId, validTo: "2035-01-01T00:00:00-03:00", rates: [{ deliveredType: "D", productType: "TEST",
    productName: "Servicio emulado: no comercial", price: 100.01 }] });
};
async function main() {
  const quote = await quoteMiCorreo({ environment: "qa", username: "TEST_ONLY_USER", password: "TEST_ONLY_NOT_A_CREDENTIAL", customerId }, preparation, transport);
  assert.equal(quote.rates[0].priceCents, 10001);
  const client = miCorreoExampleClient();
  const grouped = await client.quote({ ...miCorreoExampleInput, dimensions: [{ ...miCorreoExampleInput.dimensions[0], quantity: 2 }] });
  assert.equal(grouped.mode,"grouped"); assert.equal(grouped.logicalPackage?.weight,1700);
  assert.equal((await client.calculatePackage(miCorreoExampleInput)).dimensions.weight,850);
  assert.equal((await client.agencies("B"))[0].provinceCode,"B");
  assert.equal((await client.tracking("EXAMPLE-ONLY"))[0].events.length,1);
  console.log("EMULACIÓN LOCAL: token y cotización de contrato verificados.");
  console.log("Tarifa ficticia de prueba: 100,01 ARS; no es una cotización comercial.");
  console.log("Sin llamadas a Correo, sin base de datos, sin modificar pedidos ni contratar envíos.");
  console.log("También verificados: agrupación, apilamiento, sucursales y seguimiento con el transporte en memoria.");
}
main().catch(() => { console.error("Falló la emulación del contrato de envíos."); process.exitCode = 1; });
