import "server-only";
import { createHash } from "node:crypto";

export function imageStorageConfigured() {
  return !!(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);
}

export async function uploadProductImage(data: Buffer, id: string) {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const secret = process.env.CLOUDINARY_API_SECRET;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  if (!cloud || !secret || !apiKey || !/^[a-zA-Z0-9_-]+$/.test(cloud))
    throw new Error("Almacenamiento sin configurar.");
  const publicId = `orbita/products/${id}`;
  const params = { overwrite: "false", public_id: publicId, timestamp: String(Math.floor(Date.now() / 1000)) };
  const signature = createHash("sha256")
    .update(Object.entries(params).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join("&") + secret)
    .digest("hex");
  const form = new FormData();
  for (const [key, value] of Object.entries(params)) form.set(key, value);
  form.set("api_key", apiKey);
  form.set("signature", signature);
  form.set("file", new Blob([new Uint8Array(data)], { type: "image/webp" }), `${id}.webp`);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, {
    method: "POST", body: form, signal: AbortSignal.timeout(25000),
  });
  if (!response.ok) throw new Error("No se pudo subir la foto al almacenamiento.");
  const result: unknown = await response.json();
  if (!result || typeof result !== "object" || !("secure_url" in result) ||
    typeof result.secure_url !== "string" || !("public_id" in result) || result.public_id !== publicId)
    throw new Error("Respuesta de almacenamiento inválida.");
  const url = new URL(result.secure_url);
  if (url.protocol !== "https:" || url.hostname !== "res.cloudinary.com" ||
    !url.pathname.startsWith(`/${cloud}/image/upload/`) || url.search || url.hash)
    throw new Error("Dirección de almacenamiento inválida.");
  return { url: url.href, publicId };
}
