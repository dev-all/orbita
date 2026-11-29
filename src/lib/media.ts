import { z } from "zod";

export const MAX_PRODUCT_IMAGES = 8;
export const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
export function normalizeInstagramUrl(value: string): string | null {
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      !["instagram.com", "www.instagram.com"].includes(url.hostname) ||
      url.username || url.password || url.port ||
      !/^\/(reel|p|tv)\/[A-Za-z0-9_-]{1,100}\/?$/.test(url.pathname)
    ) return null;
    return `https://www.instagram.com${url.pathname.replace(/\/$/, "")}/`;
  } catch { return null; }
}

export const instagramSchema = z.string().trim().max(500)
  .refine((value) => !value || !!normalizeInstagramUrl(value), "Usá un enlace https de un reel o una publicación de Instagram.")
  .transform((value) => value ? normalizeInstagramUrl(value)! : null)
  .nullable().default(null);

export const imageSelectionSchema = z.object({
  id: z.string().min(1).max(100),
  alt: z.string().trim().min(3, "Describí cada foto en al menos 3 caracteres.").max(180),
  variantId: z.string().min(1).max(100).nullable(),
}).strict();

export function validateImageSelection(
  images: { id: string; variantId: string | null }[],
  available: { id: string }[],
  variants: { id: string }[],
): boolean {
  return images.length <= MAX_PRODUCT_IMAGES &&
    new Set(images.map((image) => image.id)).size === images.length &&
    images.every((image) => available.some((asset) => asset.id === image.id) &&
      (!image.variantId || variants.some((variant) => variant.id === image.variantId)));
}
