import { z } from "zod";
import { postalCodeSchema } from "../postal-code";
import { shippingOriginIds, shippingOrigins } from "../shipping";
import { shipmentPreparationSchema, type ShipmentPreparation } from "../shipment-preparation";
import { miCorreoPackageLimits, miCorreoPackageNotice } from "../shipping-package-policy";

export class ShippingQuoteError extends Error {
  constructor(public readonly code: "DISABLED" | "INPUT" | "AUTH" | "LIMIT" | "UNAVAILABLE" | "RESPONSE" | "EXPIRED", message: string) {
    super(message); this.name = "ShippingQuoteError";
  }
}
export interface MiCorreoConfig { environment: "qa" | "production"; username: string; password: string; customerId: string }
export type QuoteTransport = (url: string, init: RequestInit) => Promise<Response>;
export const miCorreoHosts = {
  qa: "https://apitest.correoargentino.com.ar/micorreo/v1",
  production: "https://api.correoargentino.com.ar/micorreo/v1",
} as const;
const configurationNames = ["CORREO_API_USERNAME", "CORREO_API_PASSWORD", "CORREO_CUSTOMER_ID"] as const;
const supplied = (value: string | undefined) => !!value?.trim() && !/^<.*>$/.test(value.trim());
export function miCorreoConfigurationStatus(env: Record<string, string | undefined>) {
  const environment = env.CORREO_API_ENV === "qa" ? "qa" : env.CORREO_API_ENV === "production" ? "production" : "disabled";
  const missing = configurationNames.filter((name) => !supplied(env[name]));
  return { environment, configured: environment !== "disabled" && missing.length === 0, missing } as const;
}
/** Connection tools are independent of orders; QA never becomes a commercial rate. */
export function resolveMiCorreoIntegrationConfig(env: Record<string, string | undefined>): MiCorreoConfig {
  const status = miCorreoConfigurationStatus(env);
  if (!status.configured || status.environment === "disabled") throw new ShippingQuoteError("DISABLED", "La conexión con Correo está pendiente de configuración. Podés continuar cotizando manualmente.");
  const config = { environment: status.environment, username: env.CORREO_API_USERNAME!.trim(), password: env.CORREO_API_PASSWORD!.trim(), customerId: env.CORREO_CUSTOMER_ID!.trim() };
  if (config.username.length > 200 || config.password.length > 500 || config.customerId.length > 50 || /[:\r\n]/.test(config.username)) throw new ShippingQuoteError("DISABLED", "Revisá la configuración privada de Correo.");
  return config;
}
export function resolveMiCorreoConfig(env: Record<string, string | undefined>, isDemo: boolean): MiCorreoConfig {
  const config = resolveMiCorreoIntegrationConfig(env);
  if (config.environment === "qa" ? env.APP_ENV !== "development" || !isDemo : isDemo)
    throw new ShippingQuoteError("DISABLED", "La cotización automática todavía no está habilitada para este pedido. Podés acordar y registrar el envío manualmente.");
  return config;
}
export const correoProvinces = [
  ["B", "Buenos Aires"], ["C", "Ciudad de Buenos Aires"], ["K", "Catamarca"], ["H", "Chaco"], ["U", "Chubut"], ["X", "Córdoba"], ["W", "Corrientes"], ["E", "Entre Ríos"],
  ["P", "Formosa"], ["Y", "Jujuy"], ["L", "La Pampa"], ["F", "La Rioja"], ["M", "Mendoza"], ["N", "Misiones"], ["Q", "Neuquén"], ["R", "Río Negro"], ["A", "Salta"], ["J", "San Juan"],
  ["D", "San Luis"], ["Z", "Santa Cruz"], ["S", "Santa Fe"], ["G", "Santiago del Estero"], ["V", "Tierra del Fuego"], ["T", "Tucumán"],
] as const;
export const provinceCodeSchema = z.string().refine((value) => correoProvinces.some(([code]) => code === value), "Elegí una provincia válida.");
export const correoDimensionsSchema = z.object({
  weight: z.number().int().min(1).max(miCorreoPackageLimits.weightGrams),
  height: z.number().int().min(1).max(miCorreoPackageLimits.sideCm),
  width: z.number().int().min(1).max(miCorreoPackageLimits.sideCm),
  length: z.number().int().min(1).max(miCorreoPackageLimits.sideCm),
}).strict().refine((value) => value.height + value.width + value.length <= miCorreoPackageLimits.sumCm, "La suma de alto, ancho y largo no puede superar 300 cm.");
export const quoteDimensionsSchema = correoDimensionsSchema.safeExtend({ quantity: z.number().int().min(1).max(100) });
export const correoQuoteInputSchema = z.object({ shippingOriginId: z.enum(shippingOriginIds), postalCode: postalCodeSchema,
  deliveryType: z.enum(["D", "S"]), dimensions: z.array(quoteDimensionsSchema).min(1).max(20),
}).strict().refine((value) => value.dimensions.reduce((sum, item) => sum + item.quantity, 0) <= 100, "La consulta admite hasta 100 unidades.")
  .refine((value) => value.dimensions.reduce((sum, item) => sum + item.quantity * item.weight, 0) <= 50000, "El peso total no puede superar 50 kg.");
export type CorreoQuoteInput = z.infer<typeof correoQuoteInputSchema>;
export type CorreoDimensions = z.infer<typeof correoDimensionsSchema>;
export interface ShippingQuote {
  environment: MiCorreoConfig["environment"]; validTo: string;
  rates: { service: string; productType: string; priceCents: number; deliveryTimeMin?: number; deliveryTimeMax?: number }[];
}
export interface CorreoQuotation extends ShippingQuote {
  deliveryType: "D" | "S"; mode: "single" | "grouped"; logicalPackage?: CorreoDimensions;
}
export interface CorreoAgency { code: string; name: string; address: string; locality: string; postalCode: string; provinceCode: string; packageReception: boolean; pickupAvailability: boolean; active: boolean }
export interface CorreoTracking { trackingNumber: string; events: { event: string; date: string; branch: string; status: string }[] }

export function ratePriceToCents(price: number) {
  if (!/^\d+(?:\.\d{1,2})?$/.test(String(price))) throw new ShippingQuoteError("RESPONSE", "Correo devolvió un importe que requiere revisión.");
  const [pesos, fraction = ""] = String(price).split(".");
  const cents = Number(pesos) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(cents) || cents <= 0 || cents > 999999999) throw new ShippingQuoteError("RESPONSE", "Correo devolvió un importe que requiere revisión.");
  return cents;
}
export function buildCorreoQuoteRequest(input: CorreoQuoteInput, customerId: string) {
  const parsed = correoQuoteInputSchema.safeParse(input);
  if (!parsed.success || !customerId.trim()) throw new ShippingQuoteError("INPUT", "Revisá origen, código postal, cantidades y medidas: hasta 50 kg, 200 cm por lado y 300 cm sumando los lados.");
  const value = parsed.data;
  const origin = shippingOrigins.find((candidate) => candidate.id === value.shippingOriginId)!;
  const grouped = value.dimensions.length > 1 || value.dimensions[0].quantity > 1;
  const first = value.dimensions[0];
  const single = { weight: first.weight, height: first.height, width: first.width, length: first.length };
  return { mode: grouped ? "grouped" as const : "single" as const, body: { customerId: customerId.trim(), postalCodeOrigin: origin.postalCode,
    postalCodeDestination: value.postalCode.replace(/^[A-Z]/, "").slice(0,4), deliveredType: value.deliveryType, dimensions: grouped ? value.dimensions : single } };
}
export function buildMiCorreoRateRequest(preparation: ShipmentPreparation, customerId: string) {
  const parsed = shipmentPreparationSchema.extend({ preparedAt: z.iso.datetime().optional() }).safeParse(preparation);
  if (!parsed.success) throw new ShippingQuoteError("INPUT", "Revisá el origen, el código postal y los bultos antes de cotizar.");
  const notice = miCorreoPackageNotice(parsed.data.parcels);
  if (notice) throw new ShippingQuoteError("INPUT", notice);
  const parcel = parsed.data.parcels[0];
  return buildCorreoQuoteRequest({ shippingOriginId: parsed.data.shippingOriginId, postalCode: parsed.data.postalCode, deliveryType: "D",
    dimensions: [{ quantity: 1, weight: parcel.weightGrams, height: parcel.heightCm, width: parcel.widthCm, length: parcel.lengthCm }] }, customerId).body;
}
