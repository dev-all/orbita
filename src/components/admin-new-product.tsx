"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { LoaderCircle } from "lucide-react";
import { createProduct } from "@/app/admin/actions";
import { newProductSchema, priceToCents, type EditableProduct } from "@/lib/admin-schema";
import { categories } from "@/lib/types";
import { useUnsavedForm } from "./unsaved-changes";
import { useFormFeedback } from "./form-feedback";
import type { Notice } from "./notification";
const subscribe = () => () => {};

export function AdminNewProduct({ onCreated, onCancel, notify }: {
  onCreated: (product: EditableProduct) => void;
  onCancel: () => void;
  notify: (notice: Notice | null) => void;
}) {
  const guard = useUnsavedForm();
  const feedback = useFormFeedback();
  const [busy, setBusy] = useState(false);
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || busy) return;
    feedback.clear();
    const element = event.currentTarget;
    const form = new FormData(element);
    const parsed = newProductSchema.safeParse({
      name: form.get("name"), description: form.get("description"), category: form.get("category"),
      variant: { sku: form.get("sku"), color: form.get("color"), label: form.get("label"),
        priceCents: form.get("price") ? priceToCents(String(form.get("price"))) : 0,
        stock: Number(form.get("stock")), sourcing: "STOCK", supplierConfirmed: false, supplierAvailable: 0, leadDays: 2 },
    });
    if (!parsed.success) {
      feedback.report(element, parsed.error.issues, (path) => path[0] === "variant" ? path[1] === "priceCents" ? "price" : String(path[1]) : String(path[0]));
      notify({ tone: "error", title: "Revisá los datos", description: "Completá o corregí los campos señalados en el formulario." });
      return;
    }
    setBusy(true);
    notify(null);
    try {
      const result = await createProduct(parsed.data);
      if (result.ok && result.product) { guard.reset(); onCreated(result.product); }
      else notify({ tone: "error", title: "No se creó el producto", description: result.message });
    } catch {
      notify({ tone: "error", title: "No pudimos confirmar la creación", description: "Revisá la lista antes de volver a intentarlo, para evitar crear el producto dos veces." });
    } finally { setBusy(false); }
  }
  return <form method="post" className="admin-product-form admin-new-product" noValidate onChangeCapture={guard.markDirty} onSubmit={submit} aria-busy={busy}>
    <span className="eyebrow">NUEVO PRODUCTO</span>
    <h2>Sumá una nueva propuesta.</h2>{feedback.summary}
    <p className="admin-form-hint">Se creará oculto. Después podés cargar fotos, agregar variantes y completar los datos de envío.</p>
    <fieldset disabled={busy}>
      <legend>Datos principales</legend>
      <label>Nombre<input name="name" {...feedback.attributes("name")} minLength={3} maxLength={120} required placeholder="Ej. Fuente para servir" /></label>
      <label>Descripción<textarea name="description" {...feedback.attributes("description")} minLength={10} maxLength={4000} rows={4} required /></label>
      <label>Categoría<select name="category" {...feedback.attributes("category")}>{categories.map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}</select></label>
    </fieldset>
    <fieldset disabled={busy}>
      <legend>Primera variante</legend>
      <div className="admin-fields">
        <label>SKU<input name="sku" {...feedback.attributes("sku")} required minLength={2} maxLength={60} placeholder="Ej. FUENTE-ROJA-01" autoCapitalize="characters" /></label>
        <label>Presentación, tamaño o capacidad<input name="label" {...feedback.attributes("label")} required maxLength={120} placeholder="Ej. Una unidad · 30 cm" /></label>
        <label>Color<input name="color" {...feedback.attributes("color")} required maxLength={60} placeholder="Ej. Rojo" /></label>
        <label>Precio ARS<input name="price" {...feedback.attributes("price")} inputMode="decimal" pattern="[0-9]+([.,][0-9]{1,2})?" placeholder="Pendiente" /></label>
        <label>Stock físico<input type="number" name="stock" {...feedback.attributes("stock")} min={0} max={1000000} defaultValue={0} required /></label>
      </div>
      <p className="admin-form-hint">Si aún no definiste el precio, dejalo vacío. El producto seguirá oculto hasta completar sus datos.</p>
    </fieldset>
    <div className="admin-form-actions">
      <button className="button" disabled={!ready || busy}>{busy && <LoaderCircle className="admin-save-spinner" size={18} aria-hidden="true" />}{!ready ? "Cargando formulario…" : busy ? "Creando…" : "Crear producto oculto"}</button>
      <button type="button" className="text-button" disabled={busy} onClick={() => guard.navigate(onCancel)}>Cancelar</button>
    </div>
  </form>;
}
