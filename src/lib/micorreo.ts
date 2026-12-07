import { z } from "zod";
import { shipmentPreparationSchema, type ShipmentPreparation } from "./shipment-preparation";
import { shippingOrigins } from "./shipping";
import { miCorreoPackageLimits, miCorreoPackageNotice } from "./shipping-package-policy";

export class ShippingQuoteError extends Error {
  constructor(public readonly code: "DISABLED" | "INPUT" | "AUTH" | "LIMIT" | "UNAVAILABLE" | "RESPONSE" | "EXPIRED", message: string) {
    super(message); this.name = "ShippingQuoteError";
  }
}
export interface MiCorreoConfig { environment: "qa" | "production"; username: string; password: string; customerId: string }
export function resolveMiCorreoConfig(env: Record<string, string | undefined>, isDemo: boolean): MiCorreoConfig {
  const environment = env.CORREO_API_ENV;
  if ((environment !== "qa" && environment !== "production") ||
    (environment === "qa" && (env.APP_ENV !== "development" || !isDemo)) ||
    (environment === "production" && isDemo) ||
    !env.CORREO_API_USERNAME?.trim() || !env.CORREO_API_PASSWORD?.trim() || !env.CORREO_CUSTOMER_ID?.trim())
    throw new ShippingQuoteError("DISABLED", "La cotización automática todavía no está habilitada para este pedido. Podés acordar y registrar el envío manualmente.");
  return { environment, username: env.CORREO_API_USERNAME.trim(), password: env.CORREO_API_PASSWORD.trim(), customerId: env.CORREO_CUSTOMER_ID.trim() };
}
export interface ShippingQuote {
  environment: MiCorreoConfig["environment"];
  validTo: string;
  rates: { service: string; productType: string; priceCents: number }[];
}
export type QuoteTransport = (url: string, init: RequestInit) => Promise<Response>;
const hosts = {
  qa: "https://apitest.correoargentino.com.ar/micorreo/v1",
  production: "https://api.correoargentino.com.ar/micorreo/v1",
} as const;
const dimensionsSchema = z.object({ weight: z.number().int().min(1).max(miCorreoPackageLimits.weightGrams),
  height: z.number().int().min(1).max(miCorreoPackageLimits.sideCm), width: z.number().int().min(1).max(miCorreoPackageLimits.sideCm), length: z.number().int().min(1).max(miCorreoPackageLimits.sideCm) });
const ratePreparationSchema = shipmentPreparationSchema.extend({ preparedAt: z.iso.datetime().optional() });
const tokenSchema = z.object({ token: z.string().min(1).max(16384) });
const responseSchema = z.object({ customerId: z.string(), validTo: z.iso.datetime({ offset: true }),
  rates: z.array(z.object({ deliveredType: z.enum(["D", "S"]), productType: z.string().min(1).max(40),
    productName: z.string().trim().min(1).max(120), price: z.number().finite().positive().max(9999999.99) })).max(30) });

// Decimal conversion without silently rounding an unexpected provider price.
export function ratePriceToCents(price: number) {
  if (!/^\d+(?:\.\d{1,2})?$/.test(String(price))) throw new ShippingQuoteError("RESPONSE", "Correo devolvió un importe que requiere revisión.");
  const [pesos, fraction = ""] = String(price).split(".");
  const cents = Number(pesos) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(cents) || cents <= 0 || cents > 999999999) throw new ShippingQuoteError("RESPONSE", "Correo devolvió un importe que requiere revisión.");
  return cents;
}
export function buildMiCorreoRateRequest(preparation: ShipmentPreparation, customerId: string) {
  const parsed = ratePreparationSchema.safeParse(preparation);
  if (!parsed.success) throw new ShippingQuoteError("INPUT", "Revisá el origen, el código postal y los bultos antes de cotizar.");
  const packageNotice = miCorreoPackageNotice(parsed.data.parcels);
  if (packageNotice) throw new ShippingQuoteError("INPUT", packageNotice);
  if (!customerId.trim()) throw new ShippingQuoteError("INPUT", "Falta habilitar la cuenta de envíos.");
  const parcel = parsed.data.parcels[0];
  const dimensions = dimensionsSchema.safeParse({ weight: parcel.weightGrams, height: parcel.heightCm, width: parcel.widthCm, length: parcel.lengthCm });
  if (!dimensions.success) throw new ShippingQuoteError("INPUT", "La consulta admite hasta 25 kg y 150 cm por lado. Revisá el bulto o cotizá manualmente.");
  const origin = shippingOrigins.find((candidate) => candidate.id === parsed.data.shippingOriginId)!;
  // This is a rate request, not address certification. Keep the full CPA in the order.
  const destination = parsed.data.postalCode.replace(/^[A-Z]/, "").slice(0, 4);
  return { customerId: customerId.trim(), postalCodeOrigin: origin.postalCode, postalCodeDestination: destination,
    deliveredType: "D" as const, dimensions: dimensions.data };
}

/** Read-only token/rates calls. Transport injection is the ONLY emulator entry point. */
export async function quoteMiCorreo(config: MiCorreoConfig, preparation: ShipmentPreparation,
  transport: QuoteTransport = fetch, now: () => number = Date.now): Promise<ShippingQuote> {
  const body = buildMiCorreoRateRequest(preparation, config.customerId);
  if (!config.username.trim() || !config.password.trim()) throw new ShippingQuoteError("DISABLED", "La cotización automática todavía no está habilitada. Podés acordar y registrar el envío manualmente.");
  const host = hosts[config.environment];
  if (!host) throw new ShippingQuoteError("DISABLED", "La cotización automática todavía no está habilitada.");
  // One shared deadline covers authentication, rate request and response bodies.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  async function post(path: string, authorization: string, payload?: unknown) {
    try {
      const response = await transport(`${host}${path}`, { method: "POST", headers: { Authorization: authorization,
        "Content-Type": "application/json", Accept: "application/json" }, body: payload === undefined ? undefined : JSON.stringify(payload),
        cache: "no-store", redirect: "error", signal: controller.signal });
      if (response.status === 401 || response.status === 403) throw new ShippingQuoteError("AUTH", "Correo no autorizó la consulta. Revisá la habilitación de la cuenta de envíos.");
      if (response.status === 429) throw new ShippingQuoteError("LIMIT", "Correo está recibiendo muchas consultas. Esperá un momento o cotizá manualmente.");
      if (!response.ok) throw new ShippingQuoteError("UNAVAILABLE", "No pudimos consultar Correo en este momento. Podés cotizar el envío manualmente.");
      // Never surface raw responses, which may contain customer data or secrets.
      const reader = response.body?.getReader();
      if (!reader) throw new ShippingQuoteError("RESPONSE", "Correo devolvió una respuesta que requiere revisión.");
      const chunks: Uint8Array[] = []; let bytes = 0;
      try {
        while (true) {
          const { done, value } = await reader.read(); if (done) break;
          bytes += value.byteLength;
          if (bytes > 65536) { await reader.cancel(); throw new ShippingQuoteError("RESPONSE", "Correo devolvió una respuesta que requiere revisión."); }
          chunks.push(value);
        }
      } finally { reader.releaseLock(); }
      return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
    } catch (error) {
      if (error instanceof ShippingQuoteError) throw error;
      throw new ShippingQuoteError("UNAVAILABLE", "No pudimos consultar Correo en este momento. Podés cotizar el envío manualmente.");
    }
  }
  try {
    // Authenticate per consultation: the manual's expires value has no timezone.
    // Do not infer its timezone or cache an ambiguous expiry.
    const token = tokenSchema.safeParse(await post("/token", `Basic ${Buffer.from(`${config.username}:${config.password}`).toString("base64")}`));
    if (!token.success) throw new ShippingQuoteError("RESPONSE", "Correo no devolvió una autorización válida.");
    const response = responseSchema.safeParse(await post("/rates", `Bearer ${token.data.token}`, body));
    if (!response.success || response.data.customerId !== config.customerId.trim()) throw new ShippingQuoteError("RESPONSE", "Correo devolvió una cotización que requiere revisión.");
    if (new Date(response.data.validTo).getTime() <= now()) throw new ShippingQuoteError("EXPIRED", "La cotización recibida venció. Consultá nuevamente.");
    const rates = response.data.rates.filter((rate) => rate.deliveredType === "D")
      .map((rate) => ({ service: rate.productName, productType: rate.productType, priceCents: ratePriceToCents(rate.price) }));
    if (!rates.length) throw new ShippingQuoteError("RESPONSE", "Correo no ofreció una tarifa a domicilio para este envío. Cotizalo manualmente.");
    return { environment: config.environment, validTo: response.data.validTo, rates };
  } finally { clearTimeout(timeout); }
}
