import { config } from "dotenv";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { getDb } from "../src/lib/db";
import { EditConflict, persistNewProduct, persistProduct } from "../src/lib/admin-persistence";
import { newProductSchema, productEditSchema } from "../src/lib/admin-schema";
import type { Prisma, PrismaClient } from "../src/generated/prisma/client";
config({ path: ".env.local", quiet: true }); config({ quiet: true });
class RollbackCheck extends Error {}

async function main() {
  if (process.env.APP_ENV !== "development") throw new Error("Development required");
  const db = getDb();
  const sku = `CHECK-${randomUUID()}`;
  let fixtureId = "";
  try {
    try {
      await db.$transaction(async (tx) => {
        const bridge = { $transaction: <T>(fn: (client: Prisma.TransactionClient) => Promise<T>) => fn(tx) } as unknown as PrismaClient;
        const input = newProductSchema.parse({ name: "Fuente de verificación", description: "Descripción revisada de la fuente de verificación.", category: "mesa",
          variant: { sku, color: "Verde", label: "Una unidad", priceCents: 10000, stock: 3, sourcing: "STOCK", supplierConfirmed: false, supplierAvailable: 0, leadDays: 2 } });
        const created = await persistNewProduct(bridge, input, "catalog-check");
        fixtureId = created.id;
        assert.equal(created.active, false);
        assert.equal(created.isDemo, false);
        assert.equal(created.variants.length, 1);
        assert.equal(await tx.stockMovement.count({ where: { variantId: created.variants[0].id } }), 1);
        assert.equal(await tx.adminAudit.count({ where: { productId: created.id, action: "CREATE_PRODUCT" } }), 1);
        const complements = await Promise.all([1, 2].map((index) => persistNewProduct(bridge,
          { ...input, name: `Complemento de verificación ${index}`, variant: { ...input.variant, sku: `${sku}-COMP-${index}` } }, "catalog-check")));
        await tx.productImage.create({ data: { id: `${sku}-image`, publicId: `${sku}-image`, productId: created.id,
          url: "https://example.test/fixture.webp", width: 100, height: 100, alt: "Foto temporal" } });
        const second = { ...created.variants[0], id: `VAR-${randomUUID()}`, sku: `${sku}-2`, color: "Rojo", stock: 2 };
        const published = productEditSchema.strip().parse({ ...created, active: true,
          relatedMode: "MANUAL", relatedProductIds: [complements[1].id, complements[0].id],
          weightGrams: 500, widthCm: 20, heightCm: 10, depthCm: 20,
          images: [{ id: `${sku}-image`, alt: "Vista de frente", variantId: null }], variants: [...created.variants, second] });
        const version = await persistProduct(bridge, published, "catalog-check");
        const saved = await tx.product.findUniqueOrThrow({ where: { id: created.id } });
        assert.equal(saved.relatedMode, "MANUAL");
        assert.deepEqual(saved.relatedProductIds, [complements[1].id, complements[0].id]);
        await assert.rejects(persistProduct(bridge, { ...published, version, relatedProductIds: ["MISSING-COMPLEMENT"] }, "catalog-check"), EditConflict);
        assert.equal(await tx.variant.count({ where: { productId: created.id } }), 2);
        assert.equal(await tx.stockMovement.count({ where: { variantId: second.id, quantity: 2 } }), 1);
        assert.equal(await tx.product.count({ where: { id: created.id, active: true, variants: { some: { active: true } } } }), 1);
        const archive = { ...published, version, variants: published.variants.map((variant, index) => ({ ...variant, active: index === 1 })) };
        const nextVersion = await persistProduct(bridge, archive, "catalog-check");
        assert.equal(await tx.variant.count({ where: { productId: created.id, active: true } }), 1);
        assert.equal(await tx.variant.count({ where: { productId: created.id } }), 2);
        await assert.rejects(persistProduct(bridge, published, "catalog-check"), EditConflict);
        await assert.rejects(persistProduct(bridge, { ...archive, version: nextVersion, variants: [second] }, "catalog-check"), EditConflict);
        await tx.variant.update({ where: { id: created.variants[0].id }, data: { reserved: 2 } });
        await assert.rejects(persistProduct(bridge, { ...archive, version: nextVersion,
          variants: archive.variants.map((variant, index) => ({ ...variant, stock: index === 0 ? 1 : variant.stock })) }, "catalog-check"), EditConflict);
        await persistProduct(bridge, { ...archive, version: nextVersion, active: false }, "catalog-check");
        assert.equal(await tx.product.count({ where: { id: created.id, active: true } }), 0);
        assert.equal((await tx.variant.findUniqueOrThrow({ where: { id: created.variants[0].id } })).reserved, 2);
        // Test the database uniqueness guarantee without poisoning the outer rollback-only transaction.
        await tx.$executeRawUnsafe("SAVEPOINT duplicate_sku");
        await assert.rejects(persistNewProduct(bridge, { ...input, variant: { ...input.variant, sku: input.variant.sku.toLowerCase() } }, "catalog-check"),
          (error: unknown) => !!error && typeof error === "object" && "code" in error && error.code === "P2002");
        await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT duplicate_sku");
        assert.equal(await tx.product.count({ where: { id: created.id } }), 1);
        throw new RollbackCheck();
      }, { maxWait: 20000, timeout: 60000 });
    } catch (error) { if (!(error instanceof RollbackCheck)) throw error; }
    assert.equal(await db.product.count({ where: { id: fixtureId } }), 0);
    console.log("Catálogo: creación oculta, variantes, publicación, complementos en orden, rechazo de referencias inexistentes, SKU único, reservas, ocultamiento y auditoría aprobados. Fixtures revertidos.");
  } finally { await db.$disconnect(); }
}
main().catch((error) => { console.error("Falló la verificación del catálogo:", error instanceof Error ? error.name : "unknown"); process.exitCode = 1; });
