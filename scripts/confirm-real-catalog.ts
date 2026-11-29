import { config } from "dotenv";
import { getDb } from "../src/lib/db";
config({ path: ".env.local", quiet: true }); config({ quiet: true });
async function main() {
  if (process.env.CATALOG_SOURCE !== "database") throw new Error("Se requiere el catálogo conectado.");
  const db = getDb();
  try {
    const records = await db.product.findMany({ select: { id: true, isDemo: true, badge: true, description: true } });
    const previousNotice = /\s*Producto ilustrativo del catálogo de demostración: medidas, composición, precios y disponibilidad deben confirmarse antes de vender\./g;
    const candidates = records.filter((record) => record.isDemo || record.description.includes("Producto ilustrativo del catálogo de demostración:") || (record.badge && /muestra|demo|fictici/i.test(record.badge)));
    if (!process.argv.includes("--apply")) { console.log(`Productos: ${records.length}; pendientes de quitar marca anterior: ${candidates.length}.`); return; }
    await db.$transaction(async (tx) => {
      for (const record of candidates) {
        const description = record.description.replace(previousNotice, "").trim();
        await tx.product.update({ where: { id: record.id }, data: { isDemo: false, description, badge: record.badge && /muestra|demo|fictici/i.test(record.badge) ? null : record.badge } });
        await tx.adminAudit.create({ data: { actorId: "SYSTEM:OWNER_CONFIRMED_REAL_CATALOG", productId: record.id, action: "CONFIRM_REAL_PRODUCT", before: { isDemo: record.isDemo, description: record.description }, after: { isDemo: false, description } } });
      }
    }, { timeout: 60000 });
    console.log(`Productos actualizados: ${candidates.length}. Solo marca anterior, aviso de demostración y etiquetas equivalentes; precios, existencias, fotos y publicación conservados.`);
  } finally { await db.$disconnect(); }
}
main().catch(() => { console.error("No se completó la confirmación del catálogo."); process.exitCode = 1; });
