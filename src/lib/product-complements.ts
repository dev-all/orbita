import type { Product } from "./types";
import { availableQuantity } from "./commerce";

// El catálogo público ya excluye productos ocultos. Solo recomendamos opciones comprables.
export function productComplements(product: Product, catalog: Product[]): Product[] {
  if (product.relatedMode === "HIDDEN") return [];
  const candidates = catalog.filter((candidate) => candidate.id !== product.id &&
    candidate.variants.some((variant) => variant.priceCents > 0 && availableQuantity(variant) > 0));
  if (product.relatedMode === "MANUAL") {
    const byId = new Map(candidates.map((candidate) => [candidate.id, candidate]));
    return [...new Set(product.relatedProductIds ?? [])].slice(0, 4)
      .flatMap((id) => { const candidate = byId.get(id); return candidate ? [candidate] : []; });
  }
  return candidates.filter((candidate) => candidate.category === product.category).slice(0, 4);
}
