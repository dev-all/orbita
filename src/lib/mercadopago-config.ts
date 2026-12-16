import "server-only";
import { resolveMercadoPagoConfig } from "./mercadopago";
export function mercadoPagoConfig() { return resolveMercadoPagoConfig(process.env); }
export function onlinePaymentsEnabled() {
  try { return mercadoPagoConfig().environment === "production"; } catch { return false; }
}
