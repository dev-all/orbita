import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { EditableProduct } from "./admin-schema";

export function editableProduct(product: Prisma.ProductGetPayload<{ include: { variants: true; images: true } }>): EditableProduct {
  return {
    id: product.id, slug: product.slug, name: product.name, description: product.description,
    category: product.category as EditableProduct["category"], active: product.active, isDemo: product.isDemo,
    featured: product.featured, weightGrams: product.weightGrams, widthCm: product.widthCm,
    heightCm: product.heightCm, depthCm: product.depthCm, instagramUrl: product.instagramUrl,
    version: product.updatedAt.toISOString(),
    relatedMode: (product.relatedMode ?? "AUTO") as EditableProduct["relatedMode"], relatedProductIds: product.relatedProductIds ?? [],
    reserved: Object.fromEntries(product.variants.map((variant) => [variant.id, variant.reserved])),
    variants: product.variants.map(({ id, sku, active, color, label, priceCents, stock, sourcing, supplierConfirmed, supplierAvailable, leadDays }) =>
      ({ id, sku, active, color, label, priceCents, stock, sourcing, supplierConfirmed, supplierAvailable, leadDays })),
    images: product.images.filter((image) => image.published).map(({ id, alt, variantId }) => ({ id, alt, variantId })),
    imageLibrary: product.images.map(({ id, url, width, height, alt, variantId }) => ({ id, url, width, height, alt, variantId })),
  };
}
