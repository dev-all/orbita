import "server-only";
import { resolveMercadoPagoConfig } from "./mercadopago";
export function mercadoPagoConfig() { return resolveMercadoPagoConfig(process.env); }
export function onlinePaymentsEnabled(environment: "test" | "production" = "production") {
  try { return mercadoPagoConfig().environment === environment; } catch { return false; }
}
