import { getDb } from "@/lib/db";
import { mercadoPagoConfig } from "@/lib/mercadopago-config";
import { MercadoPagoError } from "@/lib/mercadopago";
import { receiveMercadoPagoWebhook } from "@/lib/mercadopago-service";
import { reconcileMercadoPagoOrder } from "@/lib/order-service";
import { BodyError } from "@/lib/request-json";
export const runtime = "nodejs";
export const maxDuration = 30;
export async function POST(request: Request) {
  const reply = (value: unknown, status: number) => Response.json(value, { status, headers: { "Cache-Control": "no-store" } });
  try {
    return reply(await receiveMercadoPagoWebhook(request, mercadoPagoConfig(), reconcileMercadoPagoOrder, getDb), 200);
  } catch (error) {
    if (error instanceof BodyError) return reply({ error: error.message }, error.status);
    if (error instanceof MercadoPagoError) return reply({ error: error.message }, error.code === "AUTH" ? 401 : error.code === "INPUT" ? 400 : 503);
    return reply({ error: "No se pudo completar la revisión del pago. Se podrá reintentar la notificación." }, 503);
  }
}
