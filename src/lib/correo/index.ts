export { createMiCorreoClient, trackingIdSchema } from "./client";
export { buildCorreoQuoteRequest, buildMiCorreoRateRequest, correoQuoteInputSchema, correoDimensionsSchema, miCorreoConfigurationStatus,
  resolveMiCorreoConfig, resolveMiCorreoIntegrationConfig, ShippingQuoteError, correoProvinces } from "./contracts";
export type { MiCorreoConfig, QuoteTransport, ShippingQuote, CorreoQuotation, CorreoQuoteInput, CorreoDimensions, CorreoAgency, CorreoTracking } from "./contracts";
