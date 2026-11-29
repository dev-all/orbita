import sharp from "sharp";
import { MAX_IMAGE_BYTES } from "./media";

export async function prepareProductImage(bytes: Buffer, mime: string) {
  if (!bytes.length || bytes.length > MAX_IMAGE_BYTES)
    throw new Error("Cada foto debe pesar hasta 3 MB.");
  const formats: Record<string, string> = { "image/jpeg": "jpeg", "image/png": "png", "image/webp": "webp" };
  const expected = formats[mime];
  if (!expected) throw new Error("Elegí una foto JPG, PNG o WebP.");
  const pipeline = sharp(bytes, { limitInputPixels: 40000000, animated: false });
  const metadata = await pipeline.metadata();
  if (metadata.format !== expected || (metadata.pages ?? 1) > 1)
    throw new Error("El archivo no es una foto válida o está animado.");
  // Re-encode to remove EXIF/GPS metadata and normalize orientation and dimensions.
  const { data, info } = await pipeline.rotate()
    .resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 85 }).toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}
