import { getDb } from "@/lib/db";
import { BodyError, readRequestJson } from "@/lib/request-json";
import { storeOrderSchema } from "@/lib/store-order-policy";
import { accessHash, createStoreOrder, limitCheckout } from "@/lib/store-order-service";
import { OrderError } from "@/lib/order-service";
import { randomUUID } from "node:crypto";
import { isIP } from "node:net";
import { allowedRequestOrigin, secureRequestCookie } from "@/lib/request-origin";
export const runtime = "nodejs";
export async function POST(request: Request) {
  const previousClient = request.headers.get("cookie")?.match(/(?:^|;\s*)orbita_checkout_client=([a-f0-9-]{36})(?:;|$)/i)?.[1];
  const client = previousClient ?? randomUUID();
  const reply = (value: unknown, status: number) => Response.json(value, { status, headers: { "Cache-Control": "no-store", "Set-Cookie": `orbita_checkout_client=${client}; Path=/api/checkout; HttpOnly; SameSite=Strict; Max-Age=86400${secureRequestCookie(request) ? "; Secure" : ""}`, ...(status === 429 ? { "Retry-After": "900" } : {}) } });
  if (process.env.CATALOG_SOURCE !== "database" || process.env.PUBLIC_CHECKOUT_ENABLED !== "true") return reply({ error: "Las solicitudes online todavía no están disponibles." }, 503);
  if (!allowedRequestOrigin(request)) return reply({ error: "Solicitud no permitida." }, 403);
  const trusted = process.env.CHECKOUT_TRUST_PROXY === "true";
  const address = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (process.env.NODE_ENV === "production" && (!trusted || !address || !isIP(address)))
    return reply({ error: "Las solicitudes online están pausadas. Contactá al equipo de la tienda." }, 503);
  try {
    const parsed = storeOrderSchema.safeParse(await readRequestJson(request));
    if (!parsed.success) return reply({ error: "Revisá tus datos y los artículos del carrito." }, 400);
    const db = getDb();
    const existing = await db.order.findUnique({ where: { requestKey: parsed.data.requestKey }, select: { publicTokenHash: true } });
    if (!existing || existing.publicTokenHash !== accessHash(parsed.data.accessToken)) {
      // Only trust forwarding headers when the reverse proxy is configured to replace them.
      try {
        await limitCheckout(db, `checkout:client:${client}`);
        await limitCheckout(db, trusted && address && isIP(address) ? `checkout:ip:${address}` : "checkout:local-ceiling", new Date(), trusted ? 20 : 100);
      } catch (error) {
        if (error instanceof OrderError) return reply({ error: error.message }, 429); throw error;
      }
    }
    await createStoreOrder(db, parsed.data);
    return reply({ receiptUrl: `/pedido/${parsed.data.accessToken}` }, 201);
  } catch (error) {
    if (error instanceof BodyError) return reply({ error: error.message }, error.status);
    if (error instanceof OrderError) return reply({ error: error.message }, 409);
    return reply({ error: "No pudimos confirmar la solicitud. Conservá esta página y volvé a intentarlo." }, 503);
  }
}
