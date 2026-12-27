import { createHash } from "node:crypto";
import { adminAccess } from "@/lib/admin-access";
import { getDb } from "@/lib/db";
import { mercadoPagoConfig } from "@/lib/mercadopago-config";
import { startMercadoPagoCheckout } from "@/lib/mercadopago-service";
import { verifySandboxSeller, SandboxError } from "@/lib/mercadopago-sandbox";
import { MercadoPagoError } from "@/lib/mercadopago";
import { isPaymentTestOrder, paymentTestOrdersEnabled } from "@/lib/payment-test-order";
import { allowedRequestOrigin } from "@/lib/request-origin";
import { accessTokenSchema } from "@/lib/store-order-policy";
import { limitCheckout } from "@/lib/store-order-service";
import { OrderError } from "@/lib/order-service";
export const runtime = "nodejs";
export const maxDuration = 40;
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const reply = (body: unknown, status: number) => Response.json(body, { status, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  if (!allowedRequestOrigin(request)) return reply({ error: "Solicitud no permitida." }, 403);
  const access = await adminAccess();
  if (access.status !== "allowed") return reply({ error: "Ingresá con la cuenta administrativa que realiza la prueba." }, 403);
  if (!paymentTestOrdersEnabled() || process.env.CATALOG_SOURCE !== "database") return reply({ error: "La compra de prueba no está habilitada." }, 503);
  const { token } = await params;
  if (!accessTokenSchema.safeParse(token).success) return reply({ error: "No encontramos la prueba." }, 404);
  try {
    const config = mercadoPagoConfig(); const db = getDb();
    const order = await db.order.findUnique({ where: { publicTokenHash: createHash("sha256").update(token).digest("hex") }, select: { id: true, isDemo: true, deliveryAddress: true } });
    if (!order || !isPaymentTestOrder(order)) return reply({ error: "Este enlace no corresponde a una compra de prueba." }, 404);
    try { await limitCheckout(db, `test-payment:${order.id}`, new Date(), 10); }
    catch (error) { if (error instanceof OrderError) return reply({ error: "Esperá unos minutos antes de solicitar otro enlace." }, 429); throw error; }
    const sellerId = await verifySandboxSeller(config);
    return reply({ checkoutUrl: await startMercadoPagoCheckout(db, { ...config, sellerId }, token, process.env.NEXT_PUBLIC_SITE_URL ?? "") }, 200);
  } catch (error) {
    if (error instanceof OrderError) return reply({ error: error.message }, 409);
    return reply({ error: error instanceof MercadoPagoError || error instanceof SandboxError ? error.message : "No pudimos preparar el pago de prueba. Conservá la solicitud para reintentar." }, 503);
  }
}
