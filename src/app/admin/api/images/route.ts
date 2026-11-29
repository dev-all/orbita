import { randomUUID } from "node:crypto";
import { adminAccess } from "@/lib/admin-access";
import { getDb } from "@/lib/db";
import { prepareProductImage } from "@/lib/image-processing";
import { allowedRequestOrigin } from "@/lib/request-origin";
import { imageStorageConfigured, uploadProductImage } from "@/lib/image-storage";

export const runtime = "nodejs";
export const maxDuration = 60;
const fail = (message: string, status: number) => Response.json({ message }, { status });

export async function POST(request: Request) {
  // This endpoint sits under /admin so Clerk's proxy also runs for uploads.
  if (!allowedRequestOrigin(request))
    return fail("Solicitud no permitida.", 403);
  const access = await adminAccess();
  if (access.status !== "allowed") return fail("Iniciá sesión con una cuenta administradora.", 403);
  if (process.env.CATALOG_SOURCE !== "database") return fail("La carga de fotos no está disponible en la vista de prueba.", 409);
  if (!imageStorageConfigured()) return fail("La carga de fotos no está disponible. Contactá al responsable de la tienda.", 503);
  // Limit the actual streamed body too; Content-Length alone is not trusted.
  const reader = request.body?.getReader();
  if (!reader) return fail("Elegí una foto.", 400);
  let bytes = 0;
  const chunks: Uint8Array[] = [];
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.length;
      if (bytes > 4 * 1024 * 1024) {
        await reader.cancel();
        return fail("Cada foto debe pesar hasta 3 MB.", 413);
      }
      chunks.push(chunk.value);
    }
    const form = await new Response(Buffer.concat(chunks), {
      headers: { "content-type": request.headers.get("content-type") ?? "" },
    }).formData();
    const productId = form.get("productId");
    const file = form.get("file");
    if (typeof productId !== "string" || productId.length > 100 || !(file instanceof File))
      return fail("Elegí un producto y una foto válida.", 400);
    const db = getDb();
    const product = await db.product.findUnique({ where: { id: productId }, select: { name: true } });
    if (!product) return fail("El producto no existe.", 404);
    const pending = await db.productImage.count({ where: { productId, published: false } });
    if (pending >= 40) return fail("Hay muchas fotos sin publicar. Revisá la biblioteca antes de continuar.", 409);
    let prepared;
    try { prepared = await prepareProductImage(Buffer.from(await file.arrayBuffer()), file.type); }
    catch { return fail("Foto inválida. Usá JPG, PNG o WebP sin animación, hasta 3 MB y 40 megapíxeles.", 400); }
    const id = randomUUID();
    const stored = await uploadProductImage(prepared.data, id);
    const image = await db.$transaction(async (tx) => {
      const record = await tx.productImage.create({ data: {
        id, productId, ...stored, width: prepared.width, height: prepared.height, alt: product.name,
      } });
      await tx.adminAudit.create({ data: {
        actorId: access.userId, productId, action: "UPLOAD_IMAGE",
        before: {}, after: { id, publicId: stored.publicId },
      } });
      return record;
    });
    return Response.json({ image: {
      id: image.id, url: image.url, width: image.width, height: image.height,
      alt: image.alt, variantId: image.variantId,
    } }, { status: 201 });
  } catch {
    return fail("No pudimos completar la carga. Intentá nuevamente en unos momentos.", 502);
  } finally { reader.releaseLock(); }
}
