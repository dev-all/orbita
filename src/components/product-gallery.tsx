"use client";

import Image from "next/image";
import { useState } from "react";
import type { Product } from "@/lib/types";
import { ProductArt } from "./product-art";

export function ProductGallery({ product, variantId }: { product: Product; variantId: string }) {
  const images = (product.images ?? []).filter((image) => !image.variantId || image.variantId === variantId);
  const [selected, setSelected] = useState(0);
  const photo = images[selected] ?? images[0];
  return <div className="product-gallery">
    <div className="detail-image">
      {photo ? <Image className="detail-photo" src={photo.url} alt={photo.alt}
        width={photo.width} height={photo.height} loading="eager" sizes="(max-width: 760px) 100vw, 50vw" />
        : <><ProductArt kind={product.artwork} tone={product.tone} label={`Ilustración de ${product.name}`} />
          <span>Fotografía del producto pendiente</span></>}
    </div>
    {images.length > 1 && <div className="gallery-thumbnails" role="group" aria-label="Fotos del producto">
      {images.map((image, index) => <button key={image.id} type="button" aria-label={`Ver foto ${index + 1}: ${image.alt}`}
        aria-pressed={index === selected} onClick={() => setSelected(index)}>
        <Image src={image.url} alt="" width={80} height={70} sizes="80px" />
      </button>)}
    </div>}
  </div>;
}
