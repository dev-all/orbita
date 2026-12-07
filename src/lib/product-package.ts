import { z } from "zod";
import { parcelSchema, type Parcel } from "./shipment-preparation";

export const packageProductSelect = { id: true, updatedAt: true, weightGrams: true, widthCm: true, heightCm: true, depthCm: true } as const;
export interface PackageOrderLine {
  variantId: string; sku: string; productName: string; quantity: number;
  variant?: { product: { id: string; updatedAt: Date; weightGrams: number; widthCm: number; heightCm: number; depthCm: number } } | null;
}
const snapshotSchema = z.object({ version: z.literal(1), variantId: z.string().min(1), sku: z.string().min(1),
  productId: z.string().min(1), productVersion: z.iso.datetime(), capturedAt: z.iso.datetime(), parcel: parcelSchema.nullable() }).strict();
export interface ProductPackageSuggestion {
  source: "ORDER_SNAPSHOT" | "CURRENT_CATALOG";
  parcel: Parcel; sku: string; productName: string;
}
export function captureProductPackage(items: PackageOrderLine[], now = new Date()) {
  if (items.length !== 1 || items[0].quantity !== 1) return null;
  const item = items[0]; const product = item.variant?.product;
  if (!product) return null;
  const parcel = parcelSchema.safeParse({ weightGrams: product.weightGrams, heightCm: product.heightCm,
    widthCm: product.widthCm, lengthCm: product.depthCm });
  // Persist even an unavailable package: later catalogue changes must not
  // silently replace the information captured when the customer ordered.
  return snapshotSchema.parse({ version: 1, variantId: item.variantId, sku: item.sku, productId: product.id,
    productVersion: product.updatedAt.toISOString(), capturedAt: now.toISOString(), parcel: parcel.success ? parcel.data : null });
}
export function currentProductPackage(items: PackageOrderLine[]): ProductPackageSuggestion | null {
  const captured = captureProductPackage(items);
  return captured?.parcel ? { source: "CURRENT_CATALOG", parcel: captured.parcel, sku: items[0].sku, productName: items[0].productName } : null;
}
export function resolveProductPackage(delivery: unknown, items: PackageOrderLine[]): ProductPackageSuggestion | null {
  if (items.length !== 1 || items[0].quantity !== 1) return null;
  if (delivery && typeof delivery === "object" && "productPackageSnapshot" in delivery) {
    const parsed = snapshotSchema.safeParse(delivery.productPackageSnapshot);
    if (!parsed.success || !parsed.data.parcel || parsed.data.variantId !== items[0].variantId || parsed.data.sku !== items[0].sku) return null;
    return { source: "ORDER_SNAPSHOT", parcel: parsed.data.parcel, sku: items[0].sku, productName: items[0].productName };
  }
  // Historical orders have no snapshot; suggest the current package, without
  // writing to an order during rendering or overriding a preparation already saved.
  return currentProductPackage(items);
}
export function sameParcel(a: Parcel, b: Parcel) {
  return a.weightGrams === b.weightGrams && a.heightCm === b.heightCm && a.widthCm === b.widthCm && a.lengthCm === b.lengthCm;
}
