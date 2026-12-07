"use server";
import { revalidatePath } from "next/cache";
import { adminAccess } from "@/lib/admin-access";
import { getDb } from "@/lib/db";
import { createOrderSchema, orderCommandSchema } from "@/lib/order-policy";
import { createManagedOrder, changeManagedOrder, OrderError } from "@/lib/order-service";
import { monitoredExpiry } from "@/lib/reservation-monitor";
import { z } from "zod";
import { readShipmentPreparation } from "@/lib/shipment-preparation";
import { miCorreoConfig } from "@/lib/micorreo-config";
import { quoteMiCorreo, ShippingQuoteError } from "@/lib/micorreo";
import { reservationExpired } from "@/lib/order-policy";
import { currentProductPackage, packageProductSelect } from "@/lib/product-package";

const quoteRequests = new Map<string, number>();
const quoteInput = z.object({ orderId: z.string().min(1).max(100), version: z.number().int().min(0) }).strict();

export async function refreshProductPackageAction(input: unknown) {
  try {
    await allowed();
    const parsed = quoteInput.safeParse(input);
    if (!parsed.success) throw new OrderError("Actualizá el pedido antes de consultar el paquete.");
    const order = await getDb().order.findUnique({ where: { id: parsed.data.orderId },
      include: { items: { include: { variant: { select: { product: { select: packageProductSelect } } } } } } });
    if (!order?.createdBy || order.version !== parsed.data.version || order.status !== "AWAITING_SHIPPING" || order.reservationStatus !== "ACTIVE" || reservationExpired(order.reservationExpiresAt))
      throw new OrderError("El pedido cambió o su reserva venció. Actualizalo antes de revisar el paquete.");
    const suggestion = currentProductPackage(order.items);
    if (!suggestion) throw new OrderError("Completá el paquete del producto. La carga automática requiere una sola unidad y peso y medidas válidos.");
    return { ok: true as const, suggestion };
  } catch (error) {
    return { ok: false as const, message: error instanceof OrderError ? error.message : "No pudimos consultar el paquete del producto. Revisá la conexión y volvé a intentar." };
  }
}

export async function quoteShipmentAction(input: unknown) {
  try {
    const actor = await allowed();
    const parsed = quoteInput.safeParse(input);
    if (!parsed.success) throw new OrderError("Actualizá el pedido antes de consultar el envío.");
    const db = getDb();
    const order = await db.order.findUnique({ where: { id: parsed.data.orderId }, select: {
      id: true, version: true, isDemo: true, createdBy: true, status: true, reservationStatus: true, reservationExpiresAt: true, deliveryAddress: true,
    } });
    if (!order?.createdBy || order.version !== parsed.data.version || order.status !== "AWAITING_SHIPPING" ||
      order.reservationStatus !== "ACTIVE" || reservationExpired(order.reservationExpiresAt))
      throw new OrderError("La solicitud cambió o su reserva venció. Actualizá el pedido antes de cotizar.");
    const preparation = readShipmentPreparation(order.deliveryAddress);
    if (!preparation) throw new OrderError("Registrá el origen, el código postal y los bultos en Preparar envío antes de consultar.");
    const config = miCorreoConfig(order.isDemo);
    // Per-instance guard for authenticated operators; not the public checkout limiter.
    const key = `${actor}:${order.id}`; const now = Date.now();
    if (now - (quoteRequests.get(key) ?? 0) < 10000) throw new OrderError("Esperá unos segundos antes de volver a consultar el mismo envío.");
    if (quoteRequests.size >= 500) quoteRequests.delete(quoteRequests.keys().next().value!);
    quoteRequests.set(key, now);
    const quote = await quoteMiCorreo(config, preparation);
    const current = await db.order.findUnique({ where: { id: order.id }, select: { version: true, status: true, reservationStatus: true, reservationExpiresAt: true } });
    if (!current || current.version !== order.version || current.status !== "AWAITING_SHIPPING" ||
      current.reservationStatus !== "ACTIVE" || reservationExpired(current.reservationExpiresAt))
      throw new OrderError("El pedido cambió durante la consulta. Actualizalo y volvé a cotizar.");
    return { ok: true as const, quote };
  } catch (error) {
    return { ok: false as const, message: error instanceof ShippingQuoteError || error instanceof OrderError
      ? error.message : "No pudimos consultar el envío. Podés cotizarlo manualmente." };
  }
}

async function allowed() {
  if (process.env.CATALOG_SOURCE !== "database") throw new OrderError("La gestión de pedidos no está disponible en la vista de prueba.");
  const access = await adminAccess();
  if (access.status !== "allowed") throw new OrderError("Iniciá sesión con una cuenta administradora.");
  return access.userId;
}
function message(error: unknown) {
  if (error instanceof OrderError) return error.message;
  if (error && typeof error === "object" && "code" in error && error.code === "P2002")
    return "La referencia ya está registrada. Revisá el historial y evitá duplicar pagos o devoluciones.";
  return "No pudimos confirmar la operación. Actualizá el pedido antes de volver a intentarlo.";
}
function refreshOrders() {
  revalidatePath("/admin/pedidos"); revalidatePath("/", "layout");
}
export async function createOrderAction(input: unknown) {
  try {
    const actor = await allowed();
    const parsed = createOrderSchema.safeParse(input);
    if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Revisá los datos." };
    const id = await createManagedOrder(getDb(), parsed.data, actor);
    refreshOrders();
    return { ok: true, id, message: "Pedido creado. Las unidades quedaron reservadas hasta el vencimiento." };
  } catch (error) { return { ok: false, message: message(error) }; }
}
export async function changeOrderAction(input: unknown) {
  try {
    const actor = await allowed();
    const parsed = orderCommandSchema.safeParse(input);
    if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Revisá la operación." };
    const status = await changeManagedOrder(getDb(), parsed.data, actor);
    refreshOrders();
    return { ok: true, message: status === "REVIEW" ? "Pago registrado. El pedido requiere revisar stock o gestionar devolución." : "El pedido y su historial se actualizaron correctamente." };
  } catch (error) { return { ok: false, message: message(error) }; }
}
export async function expireOrdersAction() {
  try {
    await allowed();
    const expired = await monitoredExpiry(getDb(), "panel");
    if (expired) refreshOrders();
    return { ok: true, expired };
  } catch { return { ok: false, expired: 0 }; }
}
