import { buildMiCorreoRateRequest, type MiCorreoConfig, type QuoteTransport, type ShippingQuote } from "./correo/contracts";
import { createMiCorreoClient } from "./correo/client";
import type { ShipmentPreparation } from "./shipment-preparation";
export { buildMiCorreoRateRequest, ratePriceToCents, resolveMiCorreoConfig, ShippingQuoteError } from "./correo/contracts";
export type { MiCorreoConfig, ShippingQuote, QuoteTransport } from "./correo/contracts";

/** Compatibility adapter for existing order consultations; exactly one confirmed parcel. */
export async function quoteMiCorreo(config: MiCorreoConfig, preparation: ShipmentPreparation,
  transport: QuoteTransport = fetch, now: () => number = Date.now): Promise<ShippingQuote> {
  buildMiCorreoRateRequest(preparation, config.customerId);
  const parcel = preparation.parcels[0];
  const quote = await createMiCorreoClient(config, transport, now).quote({ shippingOriginId: preparation.shippingOriginId,
    postalCode: preparation.postalCode, deliveryType: "D", dimensions: [{ quantity: 1, weight: parcel.weightGrams, height: parcel.heightCm, width: parcel.widthCm, length: parcel.lengthCm }] });
  return { environment: quote.environment, validTo: quote.validTo, rates: quote.rates };
}
