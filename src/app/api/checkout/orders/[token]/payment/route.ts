import { createHash } from "node:crypto";
import { getDb } from "@/lib/db";
import { mercadoPagoConfig } from "@/lib/mercadopago-config";
import { MercadoPagoError } from "@/lib/mercadopago";
import { startMercadoPagoCheckout } from "@/lib/mercadopago-service";
import { OrderError } from "@/lib/order-service";
import { allowedRequestOrigin } from "@/lib/request-origin";
import { accessTokenSchema } from "@/lib/store-order-policy";
import { limitCheckout } from "@/lib/store-order-service";
export const runtime = "nodejs";
export const maxDuration = 30;
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const reply = (value: unknown, status: number) => Response.json(value, { status, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
  if (!allowedRequestOrigin(request)) return reply({ error: "Solicitud no permitida." }, 403);
  const { token } = await params;
  if (!accessTokenSchema.safeParse(token).success) return reply({ error: "No encontramos la solicitud." }, 404);
  try {
    const config = mercadoPagoConfig();
    if (config.environment !== "production" || process.env.CATALOG_SOURCE !== "database")
      return reply({ error: "El pago online todavía no está disponible para esta solicitud. Contactá a la tienda." }, 503);
    const db = getDb();
    const exists = await db.order.findUnique({ where: { publicTokenHash: createHash("sha256").update(token).digest("hex") }, select: { id: true } });
    if (!exists) return reply({ error: "No encontramos la solicitud." }, 404);
    try { await limitCheckout(db, `payment:${exists.id}`, new Date(), 10); }
    catch (error) { if (error instanceof OrderError) return reply({ error: "Esperá unos minutos antes de solicitar nuevamente el enlace." }, 429); throw error; }
    return reply({ checkoutUrl: await startMercadoPagoCheckout(db, config, token, process.env.NEXT_PUBLIC_SITE_URL ?? "") }, 200);
  } catch (error) {
    if (error instanceof OrderError) return reply({ error: error.message }, 409);
    if (error instanceof MercadoPagoError) return reply({ error: error.message }, 503);
    return reply({ error: "No pudimos preparar el pago. Conservá esta página e intentá nuevamente." }, 503);
  }
}
