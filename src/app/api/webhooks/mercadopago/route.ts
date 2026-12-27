import { randomUUID } from "node:crypto";
import { getDb } from "@/lib/db";
import { mercadoPagoConfig } from "@/lib/mercadopago-config";
import { MercadoPagoError, MercadoPagoWebhookError } from "@/lib/mercadopago";
import { receiveMercadoPagoWebhook } from "@/lib/mercadopago-service";
import { reconcileMercadoPagoOrder } from "@/lib/order-service";
import { BodyError } from "@/lib/request-json";
export const runtime = "nodejs";
export const maxDuration = 30;
export async function POST(request: Request) {
  const traceId = randomUUID();
  const reply = (value: unknown, status: number) => Response.json(value, { status, headers: { "Cache-Control": "no-store", "X-Orbita-Trace-Id": traceId } });
  try {
    const config = mercadoPagoConfig();
    const result = await receiveMercadoPagoWebhook(request, config, reconcileMercadoPagoOrder, getDb);
    console.info(JSON.stringify({ event: "mercadopago.webhook", traceId, status: 200, environment: config.environment,
      reason: "test" in result ? result.applied ? "TEST_PAYMENT_APPLIED" : "TEST_ACCEPTED" : "ignored" in result ? "TEST_IGNORED" : "RECEIVED" }));
    return reply(result, 200);
  } catch (error) {
    const status = error instanceof BodyError ? error.status : error instanceof MercadoPagoError
      ? error.code === "AUTH" ? 401 : error.code === "INPUT" ? 400 : 503 : 503;
    const reason = error instanceof MercadoPagoWebhookError ? error.reason : error instanceof BodyError
      ? "INVALID_BODY" : error instanceof MercadoPagoError ? error.code : "INTERNAL_ERROR";
    // Log only fixed codes and presence flags: never URLs, body, signatures, credentials or customer data.
    console.warn(JSON.stringify({ event: "mercadopago.webhook", traceId, status, reason,
      queryIdPresent: new URL(request.url).searchParams.has("data.id"),
      requestIdPresent: request.headers.has("x-request-id"), signaturePresent: request.headers.has("x-signature") }));
    return reply({ error: error instanceof BodyError || error instanceof MercadoPagoError ? error.message
      : "No se pudo completar la revisión del pago. Se podrá reintentar la notificación." }, status);
  }
}
