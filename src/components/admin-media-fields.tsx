"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, ImagePlus, LoaderCircle, Star, X, Video } from "lucide-react";
import type { ProductImage } from "@/lib/types";
import { MAX_IMAGE_BYTES, MAX_PRODUCT_IMAGES } from "@/lib/media";
import type { Notice } from "./notification";

export function AdminMediaFields({
  productId, productName, variants, images, onChange, library, onAssetUploaded,
  demo, enabled, disabled, notify, onBusyChange,
}: {
  productId: string;
  productName: string;
  variants: { id: string; color: string; label: string }[];
  images: ProductImage[];
  onChange: (images: ProductImage[]) => void;
  library: ProductImage[];
  onAssetUploaded: (image: ProductImage) => void;
  demo: boolean;
  enabled: boolean;
  disabled: boolean;
  notify: (notice: Notice | null) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const spare = library.filter((image) => !images.some((selected) => selected.id === image.id));
  function move(index: number, direction: number) {
    const next = [...images];
    [next[index], next[index + direction]] = [next[index + direction], next[index]];
    onChange(next);
  }
  async function upload(files: FileList | null) {
    if (!files?.length || uploading || disabled) return;
    if (files.length + images.length > MAX_PRODUCT_IMAGES) {
      notify({ tone: "error", title: "Hasta 8 fotos por producto", description: "Quitá alguna foto o seleccioná menos archivos." });
      return;
    }
    if (Array.from(files).some((file) => file.size > MAX_IMAGE_BYTES || !["image/jpeg", "image/png", "image/webp"].includes(file.type))) {
      notify({ tone: "error", title: "Revisá las fotos", description: "Elegí archivos JPG, PNG o WebP de hasta 3 MB cada uno." });
      return;
    }
    setUploading(true);
    onBusyChange(true);
    let added = [...images];
    try {
      for (const file of Array.from(files)) {
        const form = new FormData();
        form.set("file", file);
        form.set("productId", productId);
        const response = await fetch("/admin/api/images", { method: "POST", body: form, signal: AbortSignal.timeout(60000) });
        const result = await response.json().catch(() => null);
        if (!response.ok || !result?.image) throw new Error(result?.message || "No se pudo subir la foto. Revisá tu sesión e intentá nuevamente.");
        const image: ProductImage = { ...result.image, alt: productName };
        added = [...added, image];
        onAssetUploaded(image);
        onChange(added);
      }
      notify({ tone: "info", title: "Fotos listas", description: "Elegí la portada y guardá los cambios para publicarlas." });
    } catch (error) {
      notify({ tone: "error", title: "La carga no se completó", description: error instanceof DOMException || error instanceof TypeError
        ? "Revisá tu conexión e intentá nuevamente. Las fotos ya cargadas se conservan."
        : error instanceof Error ? error.message : "Intentá nuevamente. Las fotos ya cargadas se conservan." });
    } finally {
      setUploading(false);
      onBusyChange(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }
  return (
    <fieldset className="admin-media" disabled={disabled || uploading}>
      <legend>Fotos del producto</legend>
      <div className="admin-media-heading">
        <div><h3>Mostrá cada detalle.</h3><p>La primera foto será la portada. Hasta 8 fotos por producto.</p></div>
        <span className="media-count">{images.length} / {MAX_PRODUCT_IMAGES}</span>
      </div>
      {(!enabled || demo) && <p className="media-setup-note">{demo
        ? "La carga de fotos no está disponible en la vista de prueba."
        : "La carga de fotos no está disponible por el momento. Contactá al responsable de la tienda. Podés seguir editando los enlaces de Instagram."}</p>}
      <label className={`media-upload ${!enabled || demo ? "media-upload-disabled" : ""}`}>
        {uploading ? <LoaderCircle size={26} className="admin-save-spinner" aria-hidden="true" /> : <ImagePlus size={26} aria-hidden="true" />}
        <strong>{uploading ? "Subiendo fotos…" : "Seleccionar fotos"}</strong>
        <span>JPG, PNG o WebP · Hasta 3 MB por archivo</span>
        <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" multiple
          disabled={!enabled || demo || images.length >= MAX_PRODUCT_IMAGES}
          onChange={(event) => void upload(event.target.files)} />
      </label>
      <div className="admin-media-list">
        {images.map((image, index) => (
          <div className="admin-media-card" key={image.id}>
            <div className="admin-media-preview">
              <Image src={image.url} alt={image.alt} width={image.width} height={image.height} sizes="120px" />
              {index === 0 && <span><Star size={12} aria-hidden="true" /> Portada</span>}
            </div>
            <div className="admin-media-meta">
              <label>Descripción de la foto<input value={image.alt} maxLength={180} minLength={3} required
                onChange={(event) => onChange(images.map((item) => item.id === image.id ? { ...item, alt: event.target.value } : item))} /></label>
              <label>Mostrar para<select value={image.variantId ?? ""}
                onChange={(event) => onChange(images.map((item) => item.id === image.id ? { ...item, variantId: event.target.value || null } : item))}>
                <option value="">Todas las variantes</option>
                {variants.map((variant) => <option key={variant.id} value={variant.id}>{variant.color} · {variant.label}</option>)}
              </select></label>
            </div>
            <div className="admin-media-actions">
              <button type="button" aria-label={`Subir foto ${index + 1}`} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp size={17} /></button>
              <button type="button" aria-label={`Bajar foto ${index + 1}`} disabled={index === images.length - 1} onClick={() => move(index, 1)}><ArrowDown size={17} /></button>
              <button type="button" aria-label={`Quitar foto ${index + 1} del producto`} onClick={() => onChange(images.filter((item) => item.id !== image.id))}><X size={17} /></button>
            </div>
          </div>
        ))}
      </div>
      {!!spare.length && <details className="media-library"><summary>Fotos disponibles ({spare.length})</summary>
        <p>Recuperá una foto cargada antes, sin volver a subirla.</p>
        <div>{spare.map((image) => <button type="button" key={image.id} disabled={images.length >= MAX_PRODUCT_IMAGES}
          aria-label={`Agregar ${image.alt}`} onClick={() => onChange([...images, image])}>
          <Image src={image.url} alt={image.alt} width={80} height={70} sizes="80px" />
          <span>Agregar</span>
        </button>)}</div>
      </details>}
      <p className="admin-form-hint">Quitar una foto la retira de la tienda al guardar. El archivo queda disponible para recuperarlo.</p>
    </fieldset>
  );
}

export function InstagramField({ defaultValue }: { defaultValue: string | null }) {
  return <div className="admin-instagram">
    <h3><Video size={20} aria-hidden="true" /> Video en Instagram</h3>
    <label>Enlace a un reel o publicación<input type="url" name="instagramUrl" defaultValue={defaultValue ?? ""}
      maxLength={500} placeholder="https://www.instagram.com/reel/…/" /></label>
    <p className="admin-form-hint">Se mostrará un botón para abrir Instagram en otra pestaña. Dejalo vacío para quitarlo.</p>
  </div>;
}
