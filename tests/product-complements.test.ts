import { test } from "node:test";
import assert from "node:assert/strict";
import { productComplements } from "../src/lib/product-complements";
import { productEditSchema } from "../src/lib/admin-schema";
import { demoProducts } from "../src/lib/catalog-data";
import type { Product } from "../src/lib/types";

const base = demoProducts[0];
function candidate(id: string, category: Product["category"] = base.category, stock = 2): Product {
  return { ...base, id, category, variants: [{ ...base.variants[0], active: true, priceCents: 100, stock, sourcing: "STOCK" }] };
}
test("selección manual respeta orden, cruza categorías y excluye la ficha actual y productos no comprables", () => {
  const catalog = [candidate("a"), candidate("b", "cocina"), candidate("empty", base.category, 0), base];
  const product: Product = { ...base, relatedMode: "MANUAL", relatedProductIds: ["b", "missing", "a", "empty"] };
  assert.deepEqual(productComplements(product, catalog).map((p) => p.id), ["b", "a"]);
  assert.deepEqual(productComplements({ ...product, relatedProductIds: [base.id, "a", "a"] }, catalog).map((p) => p.id), ["a"]);
});
test("modo automático conserva categoría y límite; manual vacío y oculto no muestran sugerencias", () => {
  const catalog = [base, ...["a", "b", "c", "d", "e"].map((id) => candidate(id)), candidate("other", base.category === "mesa" ? "cocina" : "mesa")];
  assert.deepEqual(productComplements({ ...base, relatedMode: "AUTO" }, catalog).map((p) => p.id), ["a", "b", "c", "d"]);
  assert.deepEqual(productComplements({ ...base, relatedMode: "HIDDEN", relatedProductIds: ["a"] }, catalog), []);
  assert.deepEqual(productComplements({ ...base, relatedMode: "MANUAL", relatedProductIds: [] }, catalog), []);
});
test("editor valida límite, duplicados, autorreferencia y modo; los datos anteriores mantienen automático", () => {
  const input = { id: base.id, version: new Date().toISOString(), name: base.name, description: base.description,
    category: base.category, active: false, featured: false, variants: base.variants };
  assert.equal(productEditSchema.parse(input).relatedMode, "AUTO");
  for (const delta of [
    { relatedProductIds: [base.id] }, { relatedProductIds: ["a", "a"] },
    { relatedProductIds: ["a", "b", "c", "d", "e"] }, { relatedMode: "INVALID" },
  ]) assert.equal(productEditSchema.safeParse({ ...input, ...delta }).success, false);
  assert.deepEqual(productEditSchema.parse({ ...input, relatedMode: "MANUAL", relatedProductIds: ["b", "a"] }).relatedProductIds, ["b", "a"]);
});
