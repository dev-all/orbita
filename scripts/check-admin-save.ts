import { config } from "dotenv";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { getDb } from "../src/lib/db";
import { editableProduct } from "../src/lib/admin-products";
import { productEditSchema } from "../src/lib/admin-schema";
import { EditConflict, persistProduct } from "../src/lib/admin-persistence";
import type { Prisma, PrismaClient } from "../src/generated/prisma/client";
config({ path: ".env.local", quiet: true }); config({ quiet: true });
async function main() {
  if (process.env.APP_ENV !== "development") throw new Error("Development required");
  const db = getDb(); const id = `SAVE-CHECK-${randomUUID()}`;
  try {
    const record = await db.product.create({ data: {
      id, slug: id.toLowerCase(), name: "Fixture temporal de guardado", description: "Registro exclusivo de prueba, retirado al finalizar.",
      category: "mesa", artwork: "bowl", tone: "#fff", active: false, isDemo: false, weightGrams: 100, widthCm: 10, heightCm: 10, depthCm: 10,
      variants: { create: [0, 1].map((n) => ({ id: `${id}-${n}`, sku: `${id}-${n}`, color: "Prueba", label: "Unidad", priceCents: 10000, stock: 2 })) },
      images: { create: [0, 1].map((n) => ({ id: `${id}-image-${n}`, publicId: `${id}-image-${n}`, url: "https://example.test/fixture.webp", width: 100, height: 100, alt: "Foto de verificación", published: false, position: n })) },
    }, include: { variants: true, images: true } });
    const input = productEditSchema.strip().parse({ ...editableProduct(record), name: "Nombre actualizado del fixture", active: true,
      variants: record.variants.map((variant, n) => ({ ...editableProduct(record).variants[n], stock: n ? 2 : 3 })),
      images: record.images.map((image) => ({ id: image.id, alt: "Foto seleccionada", variantId: null })),
    });
    // A pause inside a real transaction reproduces a slow connection while
    // retaining the production function's own transaction configuration.
    const slow = { $transaction: <T>(fn: (tx: Prisma.TransactionClient) => Promise<T>, options?: { maxWait?: number; timeout?: number }) =>
      db.$transaction(async (tx) => { await new Promise((resolve) => setTimeout(resolve, 5200)); return fn(tx); }, options),
    } as unknown as PrismaClient;
    const started = Date.now();

      const version = await persistProduct(slow, input, "TEST:SAVE");
      const updated = await db.product.findUniqueOrThrow({ where: { id }, include: { variants: true, images: true } });
      assert.equal(updated.name, input.name); assert.equal(updated.active, true); assert.equal(updated.updatedAt.toISOString(), version);
      assert.equal(updated.images.filter((image) => image.published).length, 2);
      assert.equal(updated.variants.find((variant) => variant.id === record.variants[0].id)?.stock, 3);
      assert.equal(await db.adminAudit.count({ where: { productId: id } }), 1);
      assert.equal(await db.stockMovement.count({ where: { variantId: record.variants[0].id, quantity: 1 } }), 1);
      await assert.rejects(persistProduct(db, input, "TEST:SAVE"), EditConflict);
      const renamed = productEditSchema.strip().parse({ ...editableProduct(updated), name: "Nombre final del fixture" });
      await persistProduct(db, renamed, "TEST:SAVE");
      assert.equal(await db.adminAudit.count({ where: { productId: id } }), 2);
      assert.equal(await db.stockMovement.count({ where: { variantId: record.variants[0].id } }), 1);
      assert.equal(await db.productImage.count({ where: { productId: id, published: true } }), 2);
      console.log(`Guardado lento aprobado en ${Date.now() - started} ms: nombre, publicación, fotos, stock, auditoría y conflicto de versión correctos.`);
  } finally {
    await db.$transaction(async (tx) => {
      await tx.adminAudit.deleteMany({ where: { productId: id } });
      await tx.productImage.deleteMany({ where: { productId: id } });
      await tx.stockMovement.deleteMany({ where: { variant: { productId: id } } });
      await tx.variant.deleteMany({ where: { productId: id } });
      await tx.product.deleteMany({ where: { id } });
    }, { timeout: 20000 });
    await db.$disconnect(); console.log("Registro de prueba propio retirado.");
  }
}
main().catch((error) => { console.error("Verificación de guardado fallida:", error instanceof Error ? error.name : "Error", error && typeof error === "object" && "code" in error ? error.code : ""); process.exitCode = 1; });
