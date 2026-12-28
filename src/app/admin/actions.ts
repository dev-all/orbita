"use server";
import { revalidatePath } from "next/cache";
import { adminAccess } from "@/lib/admin-access";
import { newProductSchema, productEditSchema, type EditableProduct } from "@/lib/admin-schema";
import { getDb } from "@/lib/db";
import { EditConflict, persistProduct, persistNewProduct } from "@/lib/admin-persistence";
export async function saveProduct(
  input: unknown,
): Promise<{ ok: boolean; message: string; version?: string }> {
  // Toda mutación vuelve a comprobar permisos; no confía en el layout ni el cliente.
  if (process.env.CATALOG_SOURCE !== "database")
    return { ok: false, message: "Los cambios de prueba no se publican en la tienda." };
  const access = await adminAccess();
  if (access.status !== "allowed")
    return {
      ok: false,
      message: "No tenés autorización para guardar cambios.",
    };
  const parsed = productEditSchema.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Revisá los datos.",
    };
  const data = parsed.data;
  try {
    const version = await persistProduct(getDb(), data, access.userId);
    revalidatePath("/", "layout");
    return { ok: true, message: "Los cambios se guardaron correctamente.", version };
  } catch (error) {
    if (error instanceof EditConflict)
      return { ok: false, message: error.message };
    if (error && typeof error === "object" && "code" in error && error.code === "P2002")
      return { ok: false, message: "Ese SKU ya está en uso. Asigná uno diferente a cada variante." };
    console.error(
      "Falló edición administrativa",
      error instanceof Error ? error.name : "unknown",
      error && typeof error === "object" && "code" in error && typeof error.code === "string" ? error.code.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 30) : "sin-codigo",
    );
    return {
      ok: false,
      message:
        error && typeof error === "object" && "code" in error && error.code === "P2028"
          ? "Se agotó el tiempo para guardar. Tus cambios siguen en el formulario; intentá guardar nuevamente."
          : "No pudimos confirmar el guardado. Conservá el formulario y volvé a intentarlo en unos momentos.",
    };
  }
}


export async function createProduct(input: unknown): Promise<{ ok: boolean; message: string; product?: EditableProduct }> {
  if (process.env.CATALOG_SOURCE !== "database") return { ok: false, message: "La creación de productos no está disponible en la vista de prueba." };
  const access = await adminAccess();
  if (access.status !== "allowed") return { ok: false, message: "No tenés autorización para crear productos." };
  const parsed = newProductSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Revisá los datos." };
  try {
    const product = await persistNewProduct(getDb(), parsed.data, access.userId);
    revalidatePath("/admin", "layout");
    return { ok: true, message: "Producto creado como borrador oculto.", product };
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002")
      return { ok: false, message: "Ese SKU ya está en uso. Elegí otro para crear el producto." };
    return { ok: false, message: "No pudimos confirmar la creación. Revisá la lista de productos antes de intentar nuevamente." };
  }
}
