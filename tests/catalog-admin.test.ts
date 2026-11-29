import { test } from "node:test";
import assert from "node:assert/strict";
import { newProductSchema, productEditSchema, productSlug } from "../src/lib/admin-schema";
import { christmasDrafts } from "../src/lib/christmas-catalog";

const variant = { id: "VAR-11111111-1111-4111-8111-111111111111", sku: "REGALO-01", active: true,
  color: "Verde", label: "Una unidad", priceCents: 10000, stock: 0, sourcing: "STOCK",
  supplierConfirmed: false, supplierAvailable: 0, leadDays: 2 };
const product = { id: "PRD-ONE", version: new Date().toISOString(), name: "Fuente para servir",
  description: "Fuente para servir la mesa, características revisadas por el comercio.", category: "mesa",
  isDemo: false, active: false, featured: false, variants: [variant], images: [], instagramUrl: null };

test("crear producto no admite publicación ni identidad inyectada", () => {
  const data = { name: product.name, description: product.description, category: product.category,
    variant: { sku: variant.sku, color: variant.color, label: variant.label, priceCents: 0, stock: 0,
      sourcing: "STOCK", supplierConfirmed: false, supplierAvailable: 0, leadDays: 2 } };
  assert.equal(newProductSchema.safeParse(data).success, true);
  for (const extra of [{ active: true }, { actorId: "another-user" }, { id: "existing-product" }])
    assert.equal(newProductSchema.safeParse({ ...data, ...extra }).success, false);
});

test("borrador permite datos de precio y paquete pendientes; publicación real los exige", () => {
  assert.equal(productEditSchema.safeParse({ ...product, variants: [{ ...variant, priceCents: 0 }] }).success, true);
  assert.equal(productEditSchema.safeParse({ ...product, active: true }).success, false);
  const complete = { ...product, active: true, weightGrams: 500, widthCm: 30, heightCm: 10, depthCm: 20,
    images: [{ id: "photo", alt: "Foto de la fuente", variantId: null }] };
  assert.equal(productEditSchema.safeParse(complete).success, true);
  assert.equal(productEditSchema.safeParse({ ...complete, variants: [{ ...variant, priceCents: 0 }] }).success, false);
  assert.equal(productEditSchema.safeParse({ ...complete, description: "Borrador de surtido: completar características." }).success, false);
  assert.equal(productEditSchema.safeParse({ ...complete, variants: [{ ...variant, color: "A confirmar" }] }).success, false);
});

test("SKU se normaliza y variantes repetidas por SKU se rechazan", () => {
  const parsed = productEditSchema.parse({ ...product, variants: [{ ...variant, sku: " regalo-01 " }] });
  assert.equal(parsed.variants[0].sku, "REGALO-01");
  assert.equal(productEditSchema.safeParse({ ...product, variants: [variant, { ...variant, id: "other", sku: "regalo-01" }] }).success, false);
  assert.equal(productEditSchema.safeParse({ ...product, variants: [{ ...variant, sku: "con espacios" }] }).success, false);
});

test("publicación necesita una variante visible y no admite fotos de variantes ocultas", () => {
  assert.equal(productEditSchema.safeParse({ ...product, active: true, isDemo: true, variants: [{ ...variant, active: false }] }).success, false);
  assert.equal(productEditSchema.safeParse({ ...product, active: true, isDemo: true,
    images: [{ id: "photo", alt: "Foto de otra variante", variantId: "hidden" }] }).success, false);
});

test("carga navideña contiene cincuenta propuestas con SKU y slug únicos", () => {
  assert.equal(christmasDrafts.length, 50);
  for (const key of ["id", "sku", "slug"] as const)
    assert.equal(new Set(christmasDrafts.map((draft) => draft[key])).size, 50);
  assert.equal(productSlug("  Tazón de café & té  "), "tazon-de-cafe-te");
});
