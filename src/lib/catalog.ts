import "server-only";
import { cache } from "react";
import { demoProducts } from "./catalog-data";
import type { Artwork, Category, Product } from "./types";
import { readWithConnectionRetry } from "./database-read";

export function isDemo() {
  return (process.env.CATALOG_SOURCE || "demo") === "demo";
}
export const getProducts = cache(async (variantIds?: string[]): Promise<Product[]> => {
  if (isDemo()) return variantIds ? demoProducts.filter((product) => product.variants.some((variant) => variantIds.includes(variant.id))) : demoProducts;
  if (process.env.CATALOG_SOURCE !== "database")
    throw new Error("CATALOG_SOURCE debe ser demo o database.");
  const { getDb } = await import("./db");
  const records = await readWithConnectionRetry(() => getDb().product.findMany({
    where: { active: true, variants: { some: { active: true, priceCents: { gt: 0 }, ...(variantIds ? { id: { in: variantIds } } : {}) } } },
    include: {
      variants: { where: { active: true, priceCents: { gt: 0 } }, orderBy: { sku: "asc" } },
      images: { where: { published: true }, orderBy: { position: "asc" } },
    },
    orderBy: { id: "asc" },
  }));
  return records.map((p) => ({
    id: p.id, slug: p.slug, name: p.name, description: p.description, category: p.category as Category,
    artwork: p.artwork as Artwork, tone: p.tone, featured: p.featured, badge: p.badge, isDemo: p.isDemo,
    weightGrams: p.weightGrams, widthCm: p.widthCm, heightCm: p.heightCm, depthCm: p.depthCm, instagramUrl: p.instagramUrl,
    images: p.images.map(({ id, url, width, height, alt, variantId }) => ({ id, url, width, height, alt, variantId })),
    relatedMode: p.relatedMode as Product["relatedMode"], relatedProductIds: p.relatedProductIds,
    variants: p.variants.map((v) => ({
      id: v.id, sku: v.sku, active: v.active, label: v.label, color: v.color, priceCents: v.priceCents,
      sourcing: v.sourcing, supplierConfirmed: v.supplierConfirmed, supplierAvailable: v.supplierAvailable, leadDays: v.leadDays,
      stock: Math.max(0, v.stock - v.reserved),
    })),
  }));
});
