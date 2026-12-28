"use server";
import { z } from "zod";
import { adminAccess } from "@/lib/admin-access";
import { miCorreoIntegrationClient } from "@/lib/correo/server";
import { miCorreoExampleClient } from "@/lib/correo/emulator";
import { correoQuoteInputSchema, provinceCodeSchema, resolveMiCorreoConfig, ShippingQuoteError } from "@/lib/correo/contracts";
import { createMiCorreoClient, trackingIdSchema } from "@/lib/correo/client";
import { miCorreoTransport } from "@/lib/correo/http";
import { getDb } from "@/lib/db";

const calls = new Map<string, number>();
async function authorize(operation: string) {
  const access = await adminAccess();
  if (access.status !== "allowed") throw new ShippingQuoteError("AUTH", "Ingresá con una cuenta autorizada para consultar Correo.");
  const key = access.userId + ":" + operation;
  const now = Date.now();
  if (now - (calls.get(key) ?? 0) < 2000) throw new ShippingQuoteError("LIMIT", "Esperá unos segundos antes de repetir la consulta.");
  if (calls.size >= 500) calls.delete(calls.keys().next().value!);
  calls.set(key, now);
}
const operationSchema = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("connection"), simulation: z.literal(false) }).strict(),
  z.object({ operation: z.literal("quote"), simulation: z.boolean(), input: correoQuoteInputSchema }).strict(),
  z.object({ operation: z.literal("calculate"), simulation: z.boolean(), input: correoQuoteInputSchema }).strict(),
  z.object({ operation: z.literal("agencies"), simulation: z.boolean(), province: provinceCodeSchema }).strict(),
  z.object({ operation: z.literal("tracking"), simulation: z.boolean(), shippingId: trackingIdSchema }).strict(),
]);
function failure(error: unknown) {
  return { ok: false as const, code: error instanceof ShippingQuoteError ? error.code : "UNAVAILABLE", message: error instanceof ShippingQuoteError ? error.message : "No pudimos completar la consulta. Podés continuar con la gestión manual." };
}
export async function correoOperationAction(input: unknown) {
  try {
    await authorize("integration");
    const parsed = operationSchema.safeParse(input);
    if (!parsed.success) throw new ShippingQuoteError("INPUT", parsed.error.issues[0]?.message ?? "Revisá los datos de la consulta.");
    const value = parsed.data;
    const client = value.simulation ? miCorreoExampleClient() : miCorreoIntegrationClient();
    const source = value.simulation ? "example" as const : "provider" as const;
    switch (value.operation) {
      case "connection": return { ok: true as const, operation: "connection" as const, source, data: await client.checkConnection() };
      case "quote": return { ok: true as const, operation: "quote" as const, source, data: await client.quote(value.input) };
      case "calculate": return { ok: true as const, operation: "calculate" as const, source, data: await client.calculatePackage(value.input) };
      case "agencies": return { ok: true as const, operation: "agencies" as const, source, data: await client.agencies(value.province) };
      case "tracking": return { ok: true as const, operation: "tracking" as const, source, data: await client.tracking(value.shippingId) };
    }
  } catch (error) { return failure(error); }
}
export async function correoOrderTrackingAction(input: unknown) {
  try {
    await authorize("order-tracking");
    const parsed = z.object({ orderId: z.string().min(1).max(100), version: z.number().int().nonnegative() }).strict().safeParse(input);
    if (!parsed.success) throw new ShippingQuoteError("INPUT", "Actualizá el pedido antes de consultar su seguimiento.");
    const order = await getDb().order.findUnique({ where: { id: parsed.data.orderId }, select: { version: true, isDemo: true, trackingCode: true, carrier: true } });
    if (!order || order.version !== parsed.data.version || !order.carrier?.toLocaleLowerCase("es").includes("correo") || !order.trackingCode)
      throw new ShippingQuoteError("INPUT", "El pedido no tiene un seguimiento de Correo disponible o cambió. Actualizá su detalle.");
    const client = createMiCorreoClient(resolveMiCorreoConfig(process.env, order.isDemo), miCorreoTransport);
    return { ok: true as const, data: await client.tracking(order.trackingCode) };
  } catch (error) { return failure(error); }
}
