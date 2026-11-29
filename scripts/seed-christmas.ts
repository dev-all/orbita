import { config } from "dotenv";
import { mkdirSync, writeFileSync } from "node:fs";
import pg from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { configureDatabaseNetwork } from "../src/lib/database-network";
import { christmasDrafts } from "../src/lib/christmas-catalog";
config({ path: ".env.local", quiet: true }); config({ quiet: true });

async function main() {
  if (process.env.APP_ENV !== "development" || process.env.SEED_CHRISTMAS !== "CONFIRM_DEVELOPMENT")
    throw new Error("Requiere entorno de desarrollo y confirmación de carga.");
  if (!process.env.DATABASE_URL) throw new Error("Falta la conexión.");
  configureDatabaseNetwork();
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1, connectionTimeoutMillis: 10000 });
  const db = new PrismaClient({ adapter: new PrismaPg(pool) });
  try {
    await db.$connect();
    let created = 0;
    await db.$transaction(async (tx) => {
      for (const draft of christmasDrafts) {
        if (await tx.product.findUnique({ where: { id: draft.id }, select: { id: true } })) continue;
        await tx.product.create({ data: {
          id: draft.id, slug: draft.slug, name: draft.name, description: draft.description, category: draft.category,
          artwork: draft.artwork, tone: "#e8e0d3", active: false, featured: false, isDemo: false,
          weightGrams: 0, widthCm: 0, heightCm: 0, depthCm: 0,
          variants: { create: { id: `${draft.id}-01`, sku: draft.sku, active: true,
            label: "Presentación a confirmar", color: "A confirmar", priceCents: 0, stock: 0,
            sourcing: "STOCK", supplierConfirmed: false, supplierAvailable: 0, leadDays: 2 } },
        } });
        await tx.adminAudit.create({ data: { actorId: "SYSTEM:CHRISTMAS_DRAFT_SEED", productId: draft.id,
          action: "CREATE_CHRISTMAS_DRAFT", before: {}, after: { name: draft.name, active: false, priceCents: 0, stock: 0 } } });
        created++;
      }
    }, { maxWait: 20000, timeout: 120000 });
    const header = ["sku", "producto", "categoria", "descripcion", "precio_ars_pendiente", "stock_a_confirmar", "color_a_confirmar", "presentacion_a_confirmar", "peso_embalado_g", "ancho_cm", "alto_cm", "largo_cm"];
    const rows = christmasDrafts.map((draft) => [draft.sku, draft.name, draft.category, draft.description, "", "", "", "", "", "", "", ""]);
    mkdirSync("data", { recursive: true });
    writeFileSync("data/catalogo-navidad-50.csv", "\uFEFF" + [header, ...rows].map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(";")).join("\r\n") + "\r\n");
    console.log(`Navidad: ${created} productos creados; ${christmasDrafts.length - created} existentes conservados. Ocultos, sin precio comercial ni existencias. CSV disponible en data/.`);
  } finally { await db.$disconnect(); await pool.end(); }
}
main().catch(() => { console.error("No se completó la carga navideña. Revisá conexión, migraciones y duplicados; no se imprimen secretos."); process.exitCode = 1; });
