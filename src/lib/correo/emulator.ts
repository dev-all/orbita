import { createMiCorreoClient } from "./client";
import type { QuoteTransport } from "./contracts";
export { miCorreoExampleInput } from "./example-data";

// Explicit fixtures, not credentials. Only injected into this in-memory transport.
export function miCorreoExampleClient(now: () => number = Date.now) {
  const customerId = "EXAMPLE_ONLY_CUSTOMER";
  const logical = { weight: 1000, height: 20, width: 30, length: 40 };
  const transport: QuoteTransport = async (url, init) => {
    const path = new URL(url).pathname;
    const json = (data: unknown) => Response.json(data);
    if (path.endsWith("/token")) return json({ token: "EXAMPLE_ONLY_NOT_A_TOKEN" });
    if (path.endsWith("/rates/calculate")) {
      const body = JSON.parse(String(init.body)) as { orders: { dimensions: { quantity: number; weight: number }[] }[] };
      const weight = body.orders[0].dimensions.reduce((sum,item) => sum+item.quantity*item.weight,0);
      return json([{ id: 1, dimensions: { ...logical, weight, quantity: 0, locationId: null } }]);
    }
    if (path.endsWith("/rates") || path.endsWith("/rates/packages")) {
      const body = JSON.parse(String(init.body)) as { deliveredType: "D" | "S"; dimensions: { quantity: number; weight: number }[] };
      const grouped = path.endsWith("/rates/packages");
      const weight = grouped ? body.dimensions.reduce((sum,item) => sum+item.quantity*item.weight,0) : 0;
      return json({ customerId, validTo: new Date(now() + 15 * 60000).toISOString(), ...(grouped ? { dimensions: { ...logical, weight } } : {}),
        rates: [{ deliveredType: body.deliveredType, productType: "CP", productName: "Servicio de ejemplo", price: 100.01, deliveryTimeMin: "2", deliveryTimeMax: "5" }] });
    }
    if (path.endsWith("/agencies")) {
      const provinceCode = new URL(url).searchParams.get("provinceCode");
      return json([{ code: "EXAMPLE-ONLY", name: "Sucursal de ejemplo", status: "ACTIVE", services: { packageReception: true, pickupAvailability: true },
        location: { address: { streetName: "Dirección de ejemplo", streetNumber: "100", locality: "Localidad de ejemplo", city: "Localidad de ejemplo", postalCode: "1000", provinceCode } } }]);
    }
    if (path.endsWith("/shipping/tracking")) {
      const body = JSON.parse(String(init.body)) as { shippingId: string };
      return json([{ trackingNumber: body.shippingId, events: [{ event: "Evento de ejemplo", date: "Fecha de ejemplo", branch: "Sucursal de ejemplo", status: "No es un envío real" }] }]);
    }
    throw new Error("Unexpected example endpoint");
  };
  return createMiCorreoClient({ environment: "qa", username: "EXAMPLE_ONLY_NOT_A_USER", password: "EXAMPLE_ONLY_NOT_A_PASSWORD", customerId }, transport, now);
}
