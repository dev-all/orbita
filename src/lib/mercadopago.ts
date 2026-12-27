import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export class MercadoPagoError extends Error {
  constructor(public readonly code: "DISABLED" | "INPUT" | "AUTH" | "UNAVAILABLE" | "RESPONSE" | "CONFLICT", message: string) { super(message); }
}
export type MercadoPagoSignatureIssue = "MISSING_DATA_ID" | "INVALID_DATA_ID" | "MISSING_REQUEST_ID" | "INVALID_REQUEST_ID" |
  "MISSING_SIGNATURE" | "INVALID_SIGNATURE_HEADER" | "SIGNATURE_MISMATCH";
export class MercadoPagoWebhookError extends MercadoPagoError {
  constructor(code: "AUTH" | "INPUT", public readonly reason: MercadoPagoSignatureIssue | "INVALID_PAYLOAD" | "IDENTITY_MISMATCH" | "ENVIRONMENT_MISMATCH", message: string) {
    super(code, message);
  }
}
export interface MercadoPagoConfig {
  environment: "test" | "production"; accessToken: string; webhookSecret: string;
  applicationId: string | null; sellerId: string | null;
}
export function resolveMercadoPagoConfig(env: Record<string, string | undefined>): MercadoPagoConfig {
  const environment = env.MERCADOPAGO_ENV;
  const accessToken = env.MERCADOPAGO_ACCESS_TOKEN?.trim(); const webhookSecret = env.MERCADOPAGO_WEBHOOK_SECRET?.trim();
  const applicationId = env.MERCADOPAGO_APPLICATION_ID?.trim() || null; const sellerId = env.MERCADOPAGO_SELLER_ID?.trim() || null;
  if ((environment !== "test" && environment !== "production") || !accessToken || !webhookSecret ||
    (environment === "production" && (!applicationId || !sellerId)) ||
    (applicationId !== null && !/^\d{1,30}$/.test(applicationId)) || (sellerId !== null && !/^\d{1,30}$/.test(sellerId)))
    throw new MercadoPagoError("DISABLED", "El pago online todavía no está disponible. Contactá a la tienda para coordinarlo.");
  return { environment, accessToken, webhookSecret, applicationId, sellerId };
}
export function paymentCents(value: string): number {
  if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(value)) throw new MercadoPagoError("RESPONSE", "El importe recibido requiere revisión.");
  const [whole, fraction = ""] = value.split("."); const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(cents) || cents > 999999999) throw new MercadoPagoError("RESPONSE", "El importe recibido requiere revisión.");
  return cents;
}
export const paymentDecimal = (cents: number) => `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
export function mercadoPagoPayerEmail(value: unknown) {
  const parsed = z.email().max(254).safeParse(typeof value === "string" ? value.trim().toLowerCase() : value);
  return parsed.success ? parsed.data : null;
}
const providerId = z.string().regex(/^ORD[A-Za-z0-9]{8,80}$/);
const price = z.string().refine((value) => { try { paymentCents(value); return true; } catch { return false; } });
const orderResponseSchema = z.object({ id: providerId, type: z.literal("online"), processing_mode: z.literal("manual"),
  status: z.string().min(1).max(60), status_detail: z.string().max(100).optional(), external_reference: z.string().min(1).max(100),
  total_amount: price, total_paid_amount: price.optional(), currency: z.literal("ARS"), country_code: z.literal("ARG"),
  user_id: z.union([z.string().regex(/^\d{1,30}$/), z.number().int().positive().safe()]).transform(String),
  integration_data: z.object({ application_id: z.union([z.string().regex(/^\d{1,30}$/), z.number().int().positive().safe()]).transform(String) }),
  checkout_url: z.string().optional(),
  transactions: z.object({ payments: z.array(z.object({ id: z.string().min(1).max(100), status: z.string().max(60),
    status_detail: z.string().max(100), amount: price, paid_amount: price,
    reference_id: z.string().max(100).optional(),
    reference: z.object({ id: z.union([z.string(), z.number().safe()]).transform(String) }).optional(),
  })).max(50).default([]) }).optional(),
});
export interface MercadoPagoOrder {
  id: string; externalReference: string; amountCents: number; paidCents: number; currency: "ARS";
  sellerId: string; applicationId: string; status: string; statusDetail: string;
  approved: boolean; checkoutUrl: string | null; paymentReferences: string[];
}
export function validateCheckoutUrl(value: string, orderId: string) {
  let url: URL;
  try { url = new URL(value); } catch { throw new MercadoPagoError("RESPONSE", "No pudimos preparar el enlace de pago."); }
  if (url.protocol !== "https:" || url.hostname !== "www.mercadopago.com.ar" || url.port || url.username || url.password ||
    url.pathname !== "/checkout/v1/redirect" || url.searchParams.get("order_id") !== orderId)
    throw new MercadoPagoError("RESPONSE", "No pudimos preparar el enlace de pago.");
  return url.toString();
}
export function parseMercadoPagoOrder(value: unknown, config: MercadoPagoConfig): MercadoPagoOrder {
  const parsed = orderResponseSchema.safeParse(value);
  if (!parsed.success) throw new MercadoPagoError("RESPONSE", "Mercado Pago devolvió información que requiere revisión.");
  const data = parsed.data;
  // The live API omits these fields on a newly created order. Never infer them for an accreditation.
  if (data.status !== "created" && (data.status_detail === undefined || data.total_paid_amount === undefined))
    throw new MercadoPagoError("RESPONSE", "Mercado Pago devolvió un estado de pago incompleto. Se volverá a verificar.");
  if (data.id.startsWith("ORDTST") !== (config.environment === "test") ||
    (config.sellerId && data.user_id !== config.sellerId) || (config.applicationId && data.integration_data.application_id !== config.applicationId))
    throw new MercadoPagoError("RESPONSE", "La cuenta o el ambiente del pago no corresponde a esta tienda.");
  const amountCents = paymentCents(data.total_amount); const paidCents = paymentCents(data.total_paid_amount ?? "0.00");
  const accredited = data.transactions?.payments.filter((payment) => payment.status === "processed" && payment.status_detail === "accredited") ?? [];
  const approved = data.status === "processed" && data.status_detail === "accredited";
  if (approved && (amountCents <= 0 || paidCents !== amountCents || !accredited.length ||
    accredited.reduce((sum, payment) => sum + paymentCents(payment.paid_amount), 0) !== amountCents))
    throw new MercadoPagoError("RESPONSE", "El pago recibido no coincide con el importe acreditado.");
  return { id: data.id, externalReference: data.external_reference, amountCents, paidCents, currency: data.currency,
    sellerId: data.user_id, applicationId: data.integration_data.application_id, status: data.status, statusDetail: data.status_detail ?? "created",
    approved, checkoutUrl: data.checkout_url ? validateCheckoutUrl(data.checkout_url, data.id) : null,
    paymentReferences: accredited.flatMap((payment) => [payment.reference?.id, payment.reference_id].filter((value): value is string => !!value)) };
}
export interface PaymentIntent {
  key: string; createdAt: string; expiresAt: string; amountCents: number; origin: string;
  environment?: "test" | "production";
  applicationId?: string; sellerId?: string;
  providerId?: string; checkoutUrl?: string;
}
const intentSchema = z.object({ key: z.uuid(), createdAt: z.iso.datetime(), expiresAt: z.iso.datetime(),
  environment: z.enum(["test", "production"]).optional(),
  amountCents: z.number().int().positive().max(999999999), origin: z.url(), applicationId: z.string().optional(), sellerId: z.string().optional(), providerId: providerId.optional(), checkoutUrl: z.string().optional() });
export function readPaymentIntent(delivery: unknown): PaymentIntent | null {
  if (!delivery || typeof delivery !== "object" || !("mercadoPagoCheckout" in delivery)) return null;
  const result = intentSchema.safeParse(delivery.mercadoPagoCheckout);
  if (!result.success) return null;
  try { if (result.data.checkoutUrl) validateCheckoutUrl(result.data.checkoutUrl, result.data.providerId ?? ""); } catch { return null; }
  return result.data;
}
export function readPreviousPaymentIntents(delivery: unknown): PaymentIntent[] {
  if (!delivery || typeof delivery !== "object" || !("mercadoPagoPreviousCheckouts" in delivery)) return [];
  const parsed = z.array(intentSchema).max(20).safeParse(delivery.mercadoPagoPreviousCheckouts);
  return parsed.success ? parsed.data : [];
}
export function buildMercadoPagoOrder(intent: PaymentIntent, order: { id: string; number: string; subtotalCents: number; shippingCents: number; customerEmail: string | null;
  items: { productName: string; quantity: number; unitPriceCents: number }[] }, token: string) {
  const returnUrl = new URL(`/pedido/${token}`, intent.origin).toString();
  const email = mercadoPagoPayerEmail(order.customerEmail);
  if (!email) throw new MercadoPagoError("INPUT", "Completá un email válido antes de preparar el pago.");
  const duration = Math.floor((Date.parse(intent.expiresAt) - Date.parse(intent.createdAt)) / 1000) - 60;
  const items = [...order.items.map((item) => ({ title: item.productName.slice(0, 120), quantity: item.quantity, unit_price: paymentDecimal(item.unitPriceCents) })),
    ...(order.shippingCents > 0 ? [{ title: "Envío acordado", quantity: 1, unit_price: paymentDecimal(order.shippingCents) }] : [])];
  if (duration < 60 || order.subtotalCents + order.shippingCents !== intent.amountCents ||
    items.reduce((sum, item) => sum + paymentCents(item.unit_price) * item.quantity, 0) !== intent.amountCents)
    throw new MercadoPagoError("CONFLICT", "Revisá el total y la vigencia de la reserva antes de pagar.");
  return { type: "online", processing_mode: "manual", external_reference: order.id,
    total_amount: paymentDecimal(intent.amountCents), description: `Órbita · ${order.number}`, expiration_time: `PT${duration}S`, items, payer: { email },
    config: { online: { success_url: returnUrl, pending_url: returnUrl, failure_url: returnUrl, auto_return: "approved" } } };
}
export type PaymentTransport = (url: string, init: RequestInit) => Promise<Response>;
export async function mercadoPagoRequest(config: MercadoPagoConfig, path: string, body?: unknown, key?: string,
  transport: PaymentTransport = fetch): Promise<MercadoPagoOrder> {
  if (!(path === "/v1/orders" && body !== undefined) && !/^\/v1\/orders\/ORD[A-Za-z0-9]{8,80}$/.test(path))
    throw new MercadoPagoError("INPUT", "Revisá la referencia del pago.");
  const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await transport(`https://api.mercadopago.com${path}`, { method: body === undefined ? "GET" : "POST", signal: controller.signal,
      headers: { Authorization: `Bearer ${config.accessToken}`, Accept: "application/json", "Content-Type": "application/json", ...(key ? { "X-Idempotency-Key": key } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body), cache: "no-store", redirect: "error" });
    if (response.status === 401 || response.status === 403) throw new MercadoPagoError("AUTH", "No pudimos habilitar el pago. Contactá a la tienda.");
    if (!response.ok) throw new MercadoPagoError("UNAVAILABLE", "Mercado Pago no está disponible en este momento. Volvé a intentarlo.");
    const reader = response.body?.getReader(); if (!reader) throw new Error();
    const chunks: Uint8Array[] = []; let size = 0;
    try { while (true) { const next = await reader.read(); if (next.done) break; size += next.value.byteLength;
      if (size > 131072) { await reader.cancel(); throw new Error(); } chunks.push(next.value); } } finally { reader.releaseLock(); }
    return parseMercadoPagoOrder(JSON.parse(Buffer.concat(chunks).toString("utf8")), config);
  } catch (error) {
    if (error instanceof MercadoPagoError) throw error;
    throw new MercadoPagoError("UNAVAILABLE", "No pudimos confirmar la conexión con Mercado Pago. Volvé a intentarlo.");
  } finally { clearTimeout(timer); }
}
export const webhookSchema = z.object({ type: z.literal("order"), action: z.string().max(100), live_mode: z.boolean(),
  application_id: z.union([z.string().regex(/^\d{1,30}$/), z.number().int().positive().safe()]).transform(String),
  user_id: z.union([z.string().regex(/^\d{1,30}$/), z.number().int().positive().safe()]).transform(String),
  data: z.object({ id: providerId, external_reference: z.string().max(100).optional() }),
});
export function mercadoPagoSignatureIssue(headers: Headers, query: URLSearchParams, secret: string): MercadoPagoSignatureIssue | null {
  const ids = query.getAll("data.id"); const id = ids[0]; const requestId = headers.get("x-request-id");
  const signature = headers.get("x-signature") ?? "";
  if (!id) return "MISSING_DATA_ID";
  if (ids.length !== 1 || !providerId.safeParse(id).success) return "INVALID_DATA_ID";
  if (!requestId) return "MISSING_REQUEST_ID";
  if (!/^[A-Za-z0-9_-]{1,150}$/.test(requestId)) return "INVALID_REQUEST_ID";
  if (!signature) return "MISSING_SIGNATURE";
  if (signature.length > 600) return "INVALID_SIGNATURE_HEADER";
  const parts = signature.split(",").map((part) => part.trim().split("="));
  const timestamps = parts.filter(([name]) => name === "ts"); const signatures = parts.filter(([name]) => name === "v1");
  if (timestamps.length !== 1 || !/^\d{10,16}$/.test(timestamps[0][1] ?? "") || !signatures.length || signatures.length > 3)
    return "INVALID_SIGNATURE_HEADER";
  if (!secret) return "SIGNATURE_MISMATCH";
  // Orders IDs are signed with their original casing, as in the official SDK.
  const manifest = `id:${id};request-id:${requestId};ts:${timestamps[0][1]};`;
  const expected = createHmac("sha256", secret).update(manifest).digest();
  return signatures.some(([, value]) => /^[a-fA-F0-9]{64}$/.test(value ?? "") && timingSafeEqual(Buffer.from(value, "hex"), expected)) ? null : "SIGNATURE_MISMATCH";
}
export function validMercadoPagoSignature(headers: Headers, query: URLSearchParams, secret: string) {
  return mercadoPagoSignatureIssue(headers, query, secret) === null;
}
