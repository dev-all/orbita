import { adminAccess } from "@/lib/admin-access";
import { getDb } from "@/lib/db";
import { allowedRequestOrigin } from "@/lib/request-origin";
import { BodyError, readRequestJson } from "@/lib/request-json";
import { paymentTestOrdersEnabled } from "@/lib/payment-test-order";
import { storeOrderSchema } from "@/lib/store-order-policy";
import { createStorePaymentTestOrder, limitCheckout } from "@/lib/store-order-service";
import { OrderError } from "@/lib/order-service";
export const runtime = "nodejs";
export async function POST(request: Request) {
  const reply = (body: unknown, status: number) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
  if (!allowedRequestOrigin(request)) return reply({ error: "Solicitud no permitida." }, 403);
  const access = await adminAccess();
  if (access.status !== "allowed") return reply({ error: "Ingresá con una cuenta administrativa autorizada." }, 403);
  if (!paymentTestOrdersEnabled() || process.env.CATALOG_SOURCE !== "database") return reply({ error: "La compra de prueba no está habilitada." }, 503);
  try {
    const parsed = storeOrderSchema.safeParse(await readRequestJson(request));
    if (!parsed.success) return reply({ error: "Revisá los datos de la prueba y los artículos seleccionados." }, 400);
    const db = getDb();
    try { await limitCheckout(db, `test-order:${access.userId}`, new Date(), 20); }
    catch (error) { if (error instanceof OrderError) return reply({ error: "Esperá unos minutos antes de crear otra prueba." }, 429); throw error; }
    await createStorePaymentTestOrder(db, parsed.data, access.userId);
    return reply({ receiptUrl: `/pedido/${parsed.data.accessToken}` }, 201);
  } catch (error) {
    if (error instanceof BodyError) return reply({ error: error.message }, error.status);
    if (error instanceof OrderError) return reply({ error: error.message }, 409);
    return reply({ error: "No se pudo guardar la prueba. Conservá esta página y volvé a intentarlo." }, 503);
  }
}
