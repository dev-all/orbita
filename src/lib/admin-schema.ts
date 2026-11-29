import { z } from "zod";
import { imageSelectionSchema, instagramSchema, MAX_PRODUCT_IMAGES } from "./media";
import type { ProductImage } from "./types";
const count = z.number().int().min(0).max(1000000);
export const skuSchema = z.string().trim().toUpperCase().min(2).max(60)
  .regex(/^[A-Z0-9][A-Z0-9._-]+$/, "El SKU admite letras, números, puntos, guiones y guiones bajos.");
export const variantEditSchema = z.object({
  id: z.string().min(1).max(80),
  sku: skuSchema,
  active: z.boolean().default(true),
  color: z.string().trim().min(1).max(60),
  label: z.string().trim().min(1).max(120),
  priceCents: z.number().int().min(0).max(999999999),
  stock: count,
  sourcing: z.enum(["STOCK", "ON_REQUEST"]),
  supplierConfirmed: z.boolean(),
  supplierAvailable: count,
  leadDays: z.number().int().min(1).max(120),
}).strict();
const productFields = {
  name: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(4000),
  category: z.enum(["vajilla", "mesa", "cocina", "organizacion"]),
};
export const newProductSchema = z.object({
  ...productFields,
  variant: variantEditSchema.omit({ id: true, active: true }),
}).strict();
export type NewProduct = z.infer<typeof newProductSchema>;
export const productEditSchema = z.object({
  ...productFields,
  id: z.string().min(1).max(100),
  version: z.string().datetime(),
  active: z.boolean(),
  isDemo: z.boolean().default(false),
  featured: z.boolean(),
  weightGrams: count.default(0),
  widthCm: z.number().int().min(0).max(500).default(0),
  heightCm: z.number().int().min(0).max(500).default(0),
  depthCm: z.number().int().min(0).max(500).default(0),
  instagramUrl: instagramSchema,
  relatedMode: z.enum(["AUTO", "MANUAL", "HIDDEN"]).default("AUTO"),
  relatedProductIds: z.array(z.string().trim().min(1).max(100)).max(4).default([]),
  images: z.array(imageSelectionSchema).max(MAX_PRODUCT_IMAGES).default([]),
  variants: z.array(variantEditSchema).min(1).max(100),
}).strict().superRefine((value, ctx) => {
  const issue = (message: string, path: string) => ctx.addIssue({ code: "custom", message, path: [path] });
  if (new Set(value.relatedProductIds).size !== value.relatedProductIds.length)
    issue("Elegí cada complemento una sola vez.", "relatedProductIds");
  if (value.relatedProductIds.includes(value.id))
    issue("Un producto no puede ser su propio complemento.", "relatedProductIds");
  if (new Set(value.images.map((image) => image.id)).size !== value.images.length)
    issue("Hay fotos repetidas.", "images");
  if (new Set(value.variants.map((variant) => variant.id)).size !== value.variants.length)
    issue("Hay variantes duplicadas.", "variants");
  if (new Set(value.variants.map((variant) => variant.sku)).size !== value.variants.length)
    issue("Cada variante debe tener un SKU diferente.", "variants");
  if (value.active) {
    const active = value.variants.filter((variant) => variant.active);
    if (!active.length) issue("Para publicar, activá al menos una variante.", "variants");
    if (active.some((variant) => variant.priceCents <= 0)) issue("Completá el precio de las variantes visibles antes de publicar.", "variants");
    if (![value.weightGrams, value.widthCm, value.heightCm, value.depthCm].every((size) => size > 0))
      issue("Completá el peso y las tres medidas del paquete antes de publicar.", "weightGrams");
    if (value.images.some((image) => image.variantId && !active.some((variant) => variant.id === image.variantId)))
      issue("Hay fotos de variantes ocultas. Asignalas a una variante visible o a todas.", "images");
    if (!value.isDemo) {
      if (/borrador de surtido|catálogo de demostración|producto ilustrativo/i.test(value.description))
        issue("Completá las características del producto antes de publicar.", "description");
      if (!value.images.length) issue("Agregá al menos una foto antes de publicar un producto real.", "images");
      if (active.some((variant) => /a (definir|confirmar)/i.test(variant.label + " " + variant.color)))
        issue("Reemplazá los datos a confirmar de las variantes antes de publicar.", "variants");
    }
  }
});
export type ProductEdit = z.infer<typeof productEditSchema>;
export interface EditableProduct extends ProductEdit {
  imageLibrary: ProductImage[];
  slug: string;
  reserved: Record<string, number>;
}
export function productSlug(name: string) {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80).replace(/-$/, "") || "producto";
}
export function priceToCents(value: string): number {
  if (!/^\d{1,7}(?:[.,]\d{1,2})?$/.test(value)) return NaN;
  const [whole, decimal = ""] = value.replace(",", ".").split(".");
  return Number(whole) * 100 + Number(decimal.padEnd(2, "0"));
}
