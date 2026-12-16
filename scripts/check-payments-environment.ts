import { config } from "dotenv";
import { resolveMercadoPagoConfig } from "../src/lib/mercadopago";
config({ path: ".env.local", quiet: true }); config({ quiet: true });
const flags = {
  environment: process.env.MERCADOPAGO_ENV || "disabled",
  accessTokenConfigured: !!process.env.MERCADOPAGO_ACCESS_TOKEN?.trim(),
  webhookSecretConfigured: !!process.env.MERCADOPAGO_WEBHOOK_SECRET?.trim(),
  applicationIdConfigured: !!process.env.MERCADOPAGO_APPLICATION_ID?.trim(),
  sellerIdConfigured: !!process.env.MERCADOPAGO_SELLER_ID?.trim(),
};
console.log(JSON.stringify(flags, null, 2));
if (flags.environment === "disabled") console.log("Pagos online deshabilitados. El circuito manual sigue disponible.");
else {
  try {
    const resolved = resolveMercadoPagoConfig(process.env);
    console.log(resolved.environment === "test" ? "Configuración de prueba completa: permite validar notificaciones firmadas sin escribir en la base comercial."
      : "Configuración de producción presente: requiere homologación previa antes de habilitar pagos reales.");
  } catch { console.error("Faltan variables o hay una configuración inválida. Revisá el instructivo sin compartir sus valores."); process.exitCode = 1; }
}
console.log("Esta comprobación no valida las claves contra Mercado Pago ni consulta la base de datos.");
