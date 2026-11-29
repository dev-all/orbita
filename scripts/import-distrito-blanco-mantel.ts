import { config } from "dotenv";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { getDb } from "../src/lib/db";
import { uploadProductImage } from "../src/lib/image-storage";

config({ path: ".env.local", quiet: true });

async function main() {
  if (process.env.APP_ENV !== "development") throw new Error("Carga autorizada solo en desarrollo.");
  const source = JSON.parse(readFileSync(process.argv[2] ?? "data/mantel-gasa-negro-distrito-blanco.json", "utf8")) as {
    name: string; description: string; sourceUrl: string; checkedAt: string;
    slug?: string;
    imageUrl: string; supplier: string;
    variants: { sku: string; label: string; color: string; supplierPriceCents: number; supplierObservedStock: number }[];
  };
  const db = getDb();
  try {
    const slug = source.slug ?? "mantel-gasa-algodon-negro";
    const existing = await db.product.findFirst({ where: {
      OR: [{ slug }, { variants: { some: { sku: { in: source.variants.map((v) => v.sku) } } } }],
    }, select: { id: true, name: true, active: true } });
    if (existing) {
      console.log(JSON.stringify({ result: "EXISTING_UNCHANGED", ...existing }));
      return;
    }
    const response = await fetch(source.imageUrl, { signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw new Error("No se pudo descargar la foto del proveedor.");
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > 5 * 1024 * 1024) throw new Error("La foto supera el límite de carga.");
    const { data, info } = await sharp(bytes, { limitInputPixels: 40000000 })
      .rotate().resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 88 }).toBuffer({ resolveWithObject: true });
    const imageId = randomUUID();
    const image = await uploadProductImage(data, imageId);
    const id = `PRD-${randomUUID()}`;
    const created = await db.$transaction(async (tx) => {
      const supplier = await tx.supplier.findFirst({ where: { name: source.supplier } })
        ?? await tx.supplier.create({ data: { name: source.supplier, isDemo: false } });
      const product = await tx.product.create({ data: {
        id, slug, name: source.name, description: source.description, category: "mesa",
        artwork: "textile", tone: "#dcd8d2", active: false, isDemo: false,
        weightGrams: 0, widthCm: 0, heightCm: 0, depthCm: 0,
        variants: { create: source.variants.map((variant) => ({
          id: `VAR-${randomUUID()}`, sku: variant.sku, label: variant.label, color: variant.color,
          active: true, priceCents: 0, stock: 0, sourcing: "ON_REQUEST",
          supplierId: supplier.id, supplierConfirmed: false, supplierAvailable: 0,
          leadDays: 2,
        })) },
        images: { create: {
          id: imageId, ...image, width: info.width, height: info.height,
          alt: `${source.name} de Distrito Blanco`, published: true, position: 0,
        } },
      }, include: { variants: true, images: true } });
      await tx.adminAudit.create({ data: {
        actorId: "SYSTEM:AUTHORIZED_SUPPLIER_IMPORT", productId: id,
        action: "CREATE_SUPPLIER_PRODUCT_DRAFT", before: {},
        after: JSON.parse(JSON.stringify({ source, product, pending: [
          "Precio de venta", "Disponibilidad y plazo confirmados", "Peso y medidas del paquete",
        ] })),
      } });
      return product;
    }, { maxWait: 10000, timeout: 30000 });
    const verified = await db.product.findUniqueOrThrow({ where: { id: created.id }, include: { variants: true, images: true } });
    if (verified.active || verified.variants.length !== 3 || verified.images.length !== 1 ||
      verified.variants.some((v) => v.priceCents !== 0 || v.stock !== 0 || v.supplierConfirmed))
      throw new Error("La comprobación del registro requiere revisión.");
    console.log(JSON.stringify({ result: "CREATED_VERIFIED", id, name: verified.name,
      slug, active: verified.active, variants: verified.variants.map((v) => v.label), images: verified.images.length }));
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("Importación sin confirmar. Revisar antes de reintentar.", error instanceof Error ? error.message.replace(/postgres(?:ql)?:\/\/\S+/gi, "[conexión oculta]") : "Error desconocido");
  process.exitCode = 1;
});
