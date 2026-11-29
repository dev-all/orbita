import Image from "next/image";
import type { Product } from "@/lib/types";
import { ProductArt } from "./product-art";

export function ProductPhoto({ product, variantId }: { product: Product; variantId?: string }) {
  const photo = product.images?.find((image) => !variantId || !image.variantId || image.variantId === variantId);
  if (!photo) return <ProductArt kind={product.artwork} tone={product.tone} label={`Ilustración de ${product.name}`} />;
  return <Image className="product-photo" src={photo.url} alt={photo.alt}
    width={photo.width} height={photo.height} sizes="(max-width: 600px) 50vw, (max-width: 1000px) 33vw, 25vw" />;
}
