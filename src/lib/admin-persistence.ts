import "server-only";
import type { PrismaClient } from "@/generated/prisma/client";
import { productSlug, type ProductEdit, type NewProduct } from "./admin-schema";
import { randomUUID } from "node:crypto";
import { editableProduct } from "./admin-products";
import { validateImageSelection } from "./media";
export class EditConflict extends Error {}
// Uso interno: el llamador debe validar identidad, permisos y datos antes de invocar.
export async function persistProduct(
  db: PrismaClient,
  data: ProductEdit,
  actorId: string,
) {
  if (!actorId) throw new EditConflict("Falta la identidad del administrador.");
  return db.$transaction(async (tx) => {
    const current = await tx.product.findUnique({
      where: { id: data.id },
      include: { variants: true, images: true },
    });
    if (!current || current.updatedAt.toISOString() !== data.version)
      throw new EditConflict(
        "El producto cambió. Recargá el panel antes de guardar.",
      );
    if (!validateImageSelection(data.images, current.images, data.variants))
      throw new EditConflict("Las fotos o sus variantes no corresponden a este producto.");
    if (data.relatedProductIds.length) {
      const complements = await tx.product.findMany({ where: { id: { in: data.relatedProductIds } }, select: { id: true } });
      if (complements.length !== data.relatedProductIds.length)
        throw new EditConflict("Uno de los complementos ya no existe. Revisá la selección antes de guardar.");
    }
    if (current.variants.some((original) => !data.variants.some((variant) => variant.id === original.id)))
      throw new EditConflict("No se pueden eliminar variantes con historial. Ocultalas desde el editor.");
    for (const variant of data.variants) {
      const original = current.variants.find((item) => item.id === variant.id);
      if (!original && !/^VAR-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(variant.id))
        throw new EditConflict("La nueva variante no es válida. Recargá el panel.");
      if (variant.stock < (original?.reserved ?? 0))
        throw new EditConflict("El stock no puede ser menor a las unidades reservadas.");
    }
    const updatedAt = new Date(
      Math.max(Date.now(), current.updatedAt.getTime() + 1),
    );
    const result = await tx.product.updateMany({
      where: { id: data.id, updatedAt: new Date(data.version) },
      data: {
        name: data.name,
        description: data.description,
        category: data.category,
        active: data.active,
        isDemo: data.isDemo,
        weightGrams: data.weightGrams,
        widthCm: data.widthCm,
        heightCm: data.heightCm,
        depthCm: data.depthCm,
        badge: current.isDemo && !data.isDemo ? null : current.badge,
        featured: data.featured,
        instagramUrl: data.instagramUrl,
        relatedMode: data.relatedMode,
        relatedProductIds: data.relatedProductIds,
        updatedAt,
      },
    });
    if (result.count !== 1)
      throw new EditConflict(
        "Otra edición se guardó primero. Recargá el panel.",
      );
    const selectedImageIds = new Set(data.images.map((image) => image.id));
    if (current.images.some((image) => image.published && !selectedImageIds.has(image.id)))
      await tx.productImage.updateMany({ where: { productId: data.id, published: true, ...(selectedImageIds.size ? { id: { notIn: [...selectedImageIds] } } : {}) }, data: { published: false } });
    for (const [position, image] of data.images.entries()) {
      const original = current.images.find((asset) => asset.id === image.id)!;
      if (original.published && original.position === position && original.alt === image.alt && original.variantId === image.variantId) continue;
      await tx.productImage.update({
        where: { id: image.id },
        data: { alt: image.alt, variantId: image.variantId, position, published: true },
      });
    }
    for (const v of data.variants) {
      const original = current.variants.find((c) => c.id === v.id);
      if (!original) {
        await tx.variant.create({ data: { ...v, productId: data.id, supplierConfirmedAt: v.supplierConfirmed ? new Date() : null } });
        if (v.stock > 0) await tx.stockMovement.create({ data: {
          variantId: v.id, quantity: v.stock, reason: `ADMIN_INITIAL:${actorId}`, reference: randomUUID(),
        } });
        continue;
      }
      if (Object.entries(v).every(([key, value]) => original[key as keyof typeof v] === value)) continue;
      // La condición se vuelve a evaluar en la escritura, incluso ante reservas concurrentes.
      const changed = await tx.variant.updateMany({
        where: { id: v.id, stock: original.stock, reserved: original.reserved },
        data: {
          ...v,
          supplierConfirmedAt: v.supplierConfirmed ? (original.supplierConfirmedAt ?? new Date()) : null,
        },
      });
      if (changed.count !== 1)
        throw new EditConflict(
          "Cambió el inventario reservado. Recargá el panel.",
        );
      if (v.stock !== original.stock)
        await tx.stockMovement.create({
          data: {
            variantId: v.id,
            quantity: v.stock - original.stock,
            reason: `ADMIN:${actorId}`,
            reference: randomUUID(),
          },
        });
    }
    await tx.adminAudit.create({
      data: {
        actorId: actorId,
        productId: data.id,
        action: "UPDATE_PRODUCT",
        before: JSON.parse(JSON.stringify(current)),
        after: JSON.parse(JSON.stringify(data)),
      },
    });
    return updatedAt.toISOString();
  }, { maxWait: 10000, timeout: 30000 });
}


export async function persistNewProduct(db: PrismaClient, data: NewProduct, actorId: string) {
  if (!actorId) throw new EditConflict("Falta la identidad del administrador.");
  const id = `PRD-${randomUUID()}`;
  const variantId = `VAR-${randomUUID()}`;
  return db.$transaction(async (tx) => {
    const record = await tx.product.create({ data: {
      id, slug: `${productSlug(data.name)}-${randomUUID().slice(0, 8)}`,
      name: data.name, description: data.description, category: data.category,
      active: false, isDemo: false, artwork: "bowl", tone: "#e8e0d3",
      weightGrams: 0, widthCm: 0, heightCm: 0, depthCm: 0,
      variants: { create: { ...data.variant, id: variantId,
        supplierConfirmedAt: data.variant.supplierConfirmed ? new Date() : null } },
    }, include: { variants: true, images: true } });
    if (data.variant.stock > 0) await tx.stockMovement.create({ data: {
      variantId, quantity: data.variant.stock, reason: `ADMIN_INITIAL:${actorId}`, reference: randomUUID(),
    } });
    await tx.adminAudit.create({ data: {
      actorId, productId: id, action: "CREATE_PRODUCT", before: {}, after: JSON.parse(JSON.stringify(record)),
    } });
    return editableProduct(record);
  }, { maxWait: 10000, timeout: 30000 });
}
