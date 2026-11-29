"use server";
import { revalidatePath } from "next/cache";
import { adminAccess } from "@/lib/admin-access";
import { getDb } from "@/lib/db";
import { createOrderSchema, orderCommandSchema } from "@/lib/order-policy";
import { createManagedOrder, changeManagedOrder, OrderError } from "@/lib/order-service";
import { monitoredExpiry } from "@/lib/reservation-monitor";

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
