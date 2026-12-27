import { randomUUID } from "node:crypto";
import { z } from "zod";
import { buildMercadoPagoOrder, mercadoPagoRequest, type MercadoPagoConfig, type MercadoPagoOrder, type PaymentTransport } from "./mercadopago";

export const sandboxScenario = z.enum(["approved", "rejected", "pending"]);
export const sandboxSessionSchema = z.object({
  version: z.literal(1), scenario: sandboxScenario, key: z.uuid(), createdAt: z.iso.datetime(), expiresAt: z.iso.datetime(), origin: z.url(),
  sellerId: z.string().regex(/^\d+$/).optional(),
  resource: z.object({ id: z.string().regex(/^ORDTST[A-Za-z0-9]{8,80}$/), checkoutUrl: z.url(), status: z.string(), statusDetail: z.string(), approved: z.boolean() }).optional(),
});
export type SandboxSession = z.infer<typeof sandboxSessionSchema>;
export class SandboxError extends Error {}
const amountCents = 100000;
const reference = (session: SandboxSession) => `ORB-QA-${session.scenario}-${session.key}`;
function assertTest(config: MercadoPagoConfig) {
  if (config.environment !== "test") throw new SandboxError("Esta herramienta solo admite MERCADOPAGO_ENV=test.");
}
export function newSandboxSession(scenario: SandboxSession["scenario"], origin: string, now = new Date()): SandboxSession {
  const url = new URL(origin);
  if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash)
    throw new SandboxError("La dirección de retorno debe ser el origen HTTPS de la tienda.");
  return { version: 1, scenario, key: randomUUID(), createdAt: now.toISOString(), expiresAt: new Date(now.getTime() + 7200000).toISOString(), origin: url.origin };
}
export function sandboxOrderBody(session: SandboxSession) {
  const payload = buildMercadoPagoOrder({ ...session, amountCents }, {
    id: reference(session), number: `QA-${session.scenario}`, customerEmail: "qa.orbita@example.com", subtotalCents: amountCents, shippingCents: 0,
    items: [{ productName: "Prueba de integración Órbita", quantity: 1, unitPriceCents: amountCents }],
  }, "a".repeat(43));
  const returnUrl = new URL("/pruebas/pago", session.origin).toString();
  return { ...payload, config: { online: { ...payload.config.online, success_url: returnUrl, pending_url: returnUrl, failure_url: returnUrl } } };
}
// Independent preflight: an environment label or token prefix alone never proves that a seller is a test account.
export async function verifySandboxSeller(config: MercadoPagoConfig, transport: PaymentTransport = fetch) {
  assertTest(config);
  const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await transport("https://api.mercadopago.com/users/me", { method: "GET", cache: "no-store", redirect: "error", signal: controller.signal,
      headers: { Authorization: `Bearer ${config.accessToken}`, Accept: "application/json" } });
    if (!response.ok) throw new SandboxError(`Mercado Pago no aceptó la consulta de cuenta (HTTP ${response.status}). Revisá las credenciales de Prueba.`);
    const parsed = z.object({ id: z.union([z.number().int().positive().safe(), z.string().regex(/^\d+$/)]).transform(String),
      site_id: z.literal("MLA"), tags: z.array(z.string()) }).safeParse(await response.json());
    if (!parsed.success || !parsed.data.tags.includes("test_user")) throw new SandboxError("La cuenta no está identificada como vendedor de prueba de Argentina. No se creó un pago.");
    if (config.sellerId && config.sellerId !== parsed.data.id) throw new SandboxError("El vendedor configurado no coincide con la cuenta de prueba.");
    return parsed.data.id;
  } catch (error) {
    if (error instanceof SandboxError) throw error;
    throw new SandboxError("No se pudo verificar la cuenta de prueba. No se creó un pago.");
  } finally { clearTimeout(timer); }
}
function bindResource(session: SandboxSession, resource: MercadoPagoOrder) {
  if (!resource.id.startsWith("ORDTST") || resource.externalReference !== reference(session) || resource.amountCents !== amountCents ||
    resource.sellerId !== session.sellerId || (session.resource && session.resource.id !== resource.id))
    throw new SandboxError("La respuesta no coincide con esta prueba. No se modificó ningún pedido comercial.");
  if (!resource.checkoutUrl) throw new SandboxError("La respuesta no incluye el enlace de Checkout Pro.");
  session.resource = { id: resource.id, checkoutUrl: resource.checkoutUrl, status: resource.status, statusDetail: resource.statusDetail, approved: resource.approved };
  return session.resource;
}
export async function runSandboxSession(config: MercadoPagoConfig, session: SandboxSession, action: "create" | "status",
  save: (session: SandboxSession) => void | Promise<void>, transport: PaymentTransport = fetch, now = new Date()) {
  assertTest(config);
  sandboxSessionSchema.parse(session);
  if (action === "status" && !session.resource) throw new SandboxError("Todavía no hay una order guardada. Repetí create para recuperar el mismo intento.");
  if (action === "create" && !session.resource && Date.parse(session.expiresAt) <= now.getTime() + 60000)
    throw new SandboxError("La sesión de prueba venció. Usá --new para conservarla e iniciar otra.");
  const sellerId = await verifySandboxSeller(config, transport);
  if (session.sellerId && session.sellerId !== sellerId) throw new SandboxError("La sesión pertenece a otra cuenta de prueba.");
  session.sellerId = sellerId;
  await save(session); // Durable key/account before POST. Retrying keeps the same body and idempotency key.
  const verifiedConfig = { ...config, sellerId };
  const resource = session.resource
    ? await mercadoPagoRequest(verifiedConfig, `/v1/orders/${session.resource.id}`, undefined, undefined, transport)
    : await mercadoPagoRequest(verifiedConfig, "/v1/orders", sandboxOrderBody(session), session.key, transport);
  const result = bindResource(session, resource);
  await save(session);
  return { environment: "test" as const, scenario: session.scenario, amount: "1000.00", currency: "ARS", ...result };
}
