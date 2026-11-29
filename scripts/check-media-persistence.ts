// Development-only integration check: every fixture and edit is rolled back.
import { config } from "dotenv";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { getDb } from "../src/lib/db";
import { persistProduct, EditConflict } from "../src/lib/admin-persistence";
import { productEditSchema } from "../src/lib/admin-schema";
import type { PrismaClient, Prisma } from "../src/generated/prisma/client";
config({ path: ".env.local", quiet: true });
config({ quiet: true });
class RollbackCheck extends Error {}

async function main() {
  if (process.env.APP_ENV !== "development") throw new Error("Development required");
  const db = getDb();
  const prefix = `MEDIA-CHECK-${randomUUID()}`;
  try {
    try {
      await db.$transaction(async (tx) => {
        const productId = prefix;
        const variantId = `${prefix}-variant`;
        const product = await tx.product.create({ data: {
          id: productId, slug: prefix.toLowerCase(), name: "Producto de verificación",
          description: "Fixture temporal que se revierte al terminar.", category: "mesa", artwork: "bowl",
          tone: "#fff", weightGrams: 100, widthCm: 10, heightCm: 10, depthCm: 10, isDemo: true,
          variants: { create: { id: variantId, sku: variantId, label: "Unidad", color: "Verde", priceCents: 100, stock: 1 } },
        }, include: { variants: true } });
        await tx.product.create({ data: {
          id: `${prefix}-other`, slug: `${prefix.toLowerCase()}-other`, name: "Otro fixture",
          description: "Fixture temporal.", category: "mesa", artwork: "bowl", tone: "#fff",
          weightGrams: 100, widthCm: 10, heightCm: 10, depthCm: 10, isDemo: true,
        } });
        for (const [suffix, owner] of [["a", productId], ["b", productId], ["foreign", `${prefix}-other`]])
          await tx.productImage.create({ data: {
            id: `${prefix}-${suffix}`, productId: owner, publicId: `${prefix}-${suffix}`,
            url: "https://example.test/fixture.webp", width: 100, height: 100, alt: "Foto de prueba",
          } });
        // Forward the production persistence function into this rollback-only transaction.
        const bridge = { $transaction: (fn: (client: Prisma.TransactionClient) => Promise<string>) => fn(tx) } as unknown as PrismaClient;
        const data = productEditSchema.strip().parse({
          ...product, version: product.updatedAt.toISOString(),
          variants: product.variants.map(({ id, sku, active, color, label, priceCents, stock, sourcing, supplierConfirmed, supplierAvailable, leadDays }) =>
            ({ id, sku, active, color, label, priceCents, stock, sourcing, supplierConfirmed, supplierAvailable, leadDays })),
          images: [{ id: `${prefix}-b`, alt: "Foto de portada", variantId }, { id: `${prefix}-a`, alt: "Otra foto", variantId: null }],
          instagramUrl: "https://instagram.com/reel/fixture/?igsh=tracker",
        });
        const version = await persistProduct(bridge, data, "media-check");
        const published = await tx.productImage.findMany({ where: { productId, published: true }, orderBy: { position: "asc" } });
        assert.deepEqual(published.map((image) => image.id), [`${prefix}-b`, `${prefix}-a`]);
        assert.equal(published[0].variantId, variantId);
        assert.equal((await tx.product.findUniqueOrThrow({ where: { id: productId } })).instagramUrl, "https://www.instagram.com/reel/fixture/");
        await assert.rejects(persistProduct(bridge, { ...data, version, images: [{ id: `${prefix}-foreign`, alt: "Ajena", variantId: null }] }, "media-check"), EditConflict);
        await assert.rejects(persistProduct(bridge, { ...data, version, images: [{ id: `${prefix}-a`, alt: "Variante ajena", variantId: "not-owned" }] }, "media-check"), EditConflict);
        await assert.rejects(persistProduct(bridge, data, "media-check"), EditConflict);
        await persistProduct(bridge, { ...data, version, images: [], instagramUrl: null }, "media-check");
        assert.equal(await tx.productImage.count({ where: { productId, published: true } }), 0);
        assert.equal(await tx.productImage.count({ where: { productId } }), 2);
        assert.equal(await tx.adminAudit.count({ where: { productId } }), 2);
        throw new RollbackCheck();
      }, { maxWait: 10000, timeout: 60000 });
    } catch (error) {
      if (!(error instanceof RollbackCheck)) throw error;
    }
    assert.equal(await db.product.count({ where: { id: { startsWith: prefix } } }), 0);
    assert.equal(await db.productImage.count({ where: { productId: { startsWith: prefix } } }), 0);
    console.log("Persistencia de medios: portada, orden, variante, Instagram, autorización de pertenencia, conflicto, retiro y auditoría correctos. Fixtures revertidos.");
  } finally { await db.$disconnect(); }
}
main().catch(() => { console.error("Falló la verificación de medios. No se imprimen datos ni credenciales."); process.exitCode = 1; });
