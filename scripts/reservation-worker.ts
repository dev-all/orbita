import { config } from "dotenv";
import { setTimeout } from "node:timers/promises";
import { getDb } from "../src/lib/db";
import { monitoredExpiry, safeErrorCode } from "../src/lib/reservation-monitor";
config({ path: ".env.local", quiet: true }); config({ quiet: true });
async function main() {
  if (!process.env.DATABASE_URL) throw new Error("Falta la conexión.");
  const db = getDb(); const controller = new AbortController();
  process.once("SIGINT", () => controller.abort()); process.once("SIGTERM", () => controller.abort());
  console.log("Proceso de vencimientos iniciado. Revisión cada 60 segundos; Ctrl+C para detener.");
  try {
    while (!controller.signal.aborted) {
      try { const expired = await monitoredExpiry(db, "worker"); if (expired) console.log(`Reservas liberadas: ${expired}`); }
      catch (error) {
        const code = safeErrorCode(error);
        console.error(`No se pudo revisar el vencimiento (${error instanceof Error ? error.name : "Error"}, ${code}). Se reintentará en el próximo ciclo.`);
      }
      await setTimeout(60000, undefined, { signal: controller.signal }).catch(() => {});
    }
  } finally { await db.$disconnect(); }
}
main().catch(() => { console.error("No se pudo iniciar el proceso de reservas. Revisá la configuración local."); process.exitCode = 1; });
