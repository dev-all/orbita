import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { instagramSchema, normalizeInstagramUrl, validateImageSelection, MAX_IMAGE_BYTES } from "../src/lib/media";
import { prepareProductImage } from "../src/lib/image-processing";
import { productEditSchema } from "../src/lib/admin-schema";

test("Instagram normaliza reels y publicaciones, elimina parámetros de seguimiento", () => {
  assert.equal(normalizeInstagramUrl("https://instagram.com/reel/AbC_123-/?igsh=tracker#video"), "https://www.instagram.com/reel/AbC_123-/");
  assert.equal(instagramSchema.parse(""), null);
  assert.equal(instagramSchema.parse(null), null);
  for (const value of ["javascript:alert(1)", "http://instagram.com/p/a", "https://instagram.com.evil.test/reel/a", "https://instagram.com@evil.test/p/a", "https://www.instagram.com:444/p/a", "https://www.instagram.com/stories/user/1", "https://www.instagram.com/perfil/", "https://www.instagram.com/reel/a/embed"])
    assert.equal(instagramSchema.safeParse(value).success, false, value);
});

test("selección rechaza fotos ajenas, variantes ajenas, duplicados y más de ocho fotos", () => {
  const available = [{ id: "mine" }];
  const variants = [{ id: "red" }];
  assert.equal(validateImageSelection([{ id: "mine", variantId: "red" }], available, variants), true);
  assert.equal(validateImageSelection([{ id: "mine", variantId: null }], available, variants), true);
  assert.equal(validateImageSelection([{ id: "other", variantId: null }], available, variants), false);
  assert.equal(validateImageSelection([{ id: "mine", variantId: "blue" }], available, variants), false);
  assert.equal(validateImageSelection([{ id: "mine", variantId: null }, { id: "mine", variantId: null }], available, variants), false);
  assert.equal(validateImageSelection(Array.from({ length: 9 }, (_, i) => ({ id: String(i), variantId: null })), Array.from({ length: 9 }, (_, i) => ({ id: String(i) })), []), false);
});

test("subida decodifica fotos reales, limita dimensiones y elimina EXIF", async () => {
  const source = await sharp({ create: { width: 2400, height: 1200, channels: 3, background: "#17594f" } }).withMetadata().png().toBuffer();
  const result = await prepareProductImage(source, "image/png");
  const metadata = await sharp(result.data).metadata();
  assert.equal(result.width, 2000);
  assert.equal(result.height, 1000);
  assert.equal(metadata.format, "webp");
  assert.equal(metadata.exif, undefined);
  await assert.rejects(prepareProductImage(source, "image/jpeg"));
  await assert.rejects(prepareProductImage(Buffer.from("<svg/>"), "image/svg+xml"));
  await assert.rejects(prepareProductImage(Buffer.from("not a png"), "image/png"));
  await assert.rejects(prepareProductImage(Buffer.alloc(MAX_IMAGE_BYTES + 1), "image/jpeg"));
});

test("formulario admite referencias de fotos sin aceptar URLs inyectadas", () => {
  const product = { id: "one", version: new Date().toISOString(), name: "Producto", description: "Una descripción válida", category: "mesa", active: true, featured: false,
    weightGrams: 500, widthCm: 20, heightCm: 10, depthCm: 20,
    images: [{ id: "image", alt: "Foto de frente", variantId: null }], instagramUrl: "https://instagram.com/reel/abc/",
    variants: [{ id: "red", sku: "TEST-RED", color: "Rojo", label: "Una unidad", priceCents: 100, stock: 1, sourcing: "STOCK", supplierConfirmed: false, supplierAvailable: 0, leadDays: 2 }] };
  assert.equal(productEditSchema.safeParse(product).success, true);
  assert.equal(productEditSchema.safeParse({ ...product, images: [{ ...product.images[0], url: "https://evil.test/img" }] }).success, false);
  assert.equal(productEditSchema.safeParse({ ...product, images: [product.images[0], product.images[0]] }).success, false);
});
