import { adminAccess } from "@/lib/admin-access";
import { isDemo } from "@/lib/catalog";
import { onlinePaymentsEnabled } from "@/lib/mercadopago-config";
import { imageStorageConfigured } from "@/lib/image-storage";
import { AdminSettings } from "@/components/admin/admin-settings";
import { AdminAccessMessage } from "@/components/admin/admin-access-message";
import { resolveMiCorreoConfig } from "@/lib/micorreo";
export const metadata = { title: "Configuración" };
export default async function Settings() {
  if (!isDemo() && (await adminAccess()).status !== "allowed") return <AdminAccessMessage />;
  let shipping = "Coordinación por el equipo";
  try { shipping = resolveMiCorreoConfig(process.env, isDemo()).environment === "qa" ? "Modo prueba" : "Producción configurada"; } catch { /* Manual coordination stays available. */ }
  return <AdminSettings services={[
    { name: "Mercado Pago", description: "Cobros de la tienda", status: onlinePaymentsEnabled("production") ? "Producción configurada" : onlinePaymentsEnabled("test") ? "Modo prueba" : "Pendiente" },
    { name: "Correo Argentino", description: "Cotización de envíos", status: shipping, href: "/admin/configuracion/correo" },
    { name: "Imágenes", description: "Fotos de productos", status: imageStorageConfigured() ? "Configurado" : "Pendiente" },
  ]} />;
}
