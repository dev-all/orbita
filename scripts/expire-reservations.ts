import { config } from "dotenv";
import { getDb } from "../src/lib/db";
import { expireReservations } from "../src/lib/order-service";
config({ path: ".env.local", quiet: true }); config({ quiet: true });
async function main() {
  if (!process.env.DATABASE_URL) throw new Error("Falta la conexión.");
  const db = getDb();
  try { console.log(`Reservas liberadas: ${await expireReservations(db, 100)}`); }
  finally { await db.$disconnect(); }
}
main().catch(() => { console.error("No se pudieron procesar las reservas. No se imprimen datos de clientes ni credenciales."); process.exitCode = 1; });
