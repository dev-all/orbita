"use client";
import { useState } from "react";
import type { EditableProduct } from "@/lib/admin-schema";

export function AdminComplements({ productId, products, mode = "AUTO", selected: savedSelection, disabled, onChange }: {
  productId: string;
  products: EditableProduct[];
  mode?: EditableProduct["relatedMode"];
  selected?: string[] | null;
  disabled: boolean;
  onChange: (mode: EditableProduct["relatedMode"], ids: string[]) => void;
}) {
  const [query, setQuery] = useState("");
  const selected = savedSelection ?? [];
  const candidates = products.filter((product) => product.id !== productId && !selected.includes(product.id) &&
    `${product.name} ${product.variants.map((variant) => variant.sku).join(" ")}`.toLowerCase().includes(query.toLowerCase()));
  function move(index: number, direction: number) {
    const next = [...selected];
    [next[index], next[index + direction]] = [next[index + direction], next[index]];
    onChange(mode, next);
  }
  return <fieldset className="admin-complements" disabled={disabled}>
    <legend>Quedan bien juntos</legend>
    <p className="admin-form-hint">Ofrecé complementos que ayuden a completar la compra de este producto.</p>
    <label>Cómo se eligen los complementos
      <select name="relatedMode" value={mode} onChange={(event) => onChange(event.target.value as typeof mode, selected)}>
        <option value="AUTO">Automáticamente por categoría</option>
        <option value="MANUAL">Elegir y ordenar los productos</option>
        <option value="HIDDEN">Ocultar esta sección</option>
      </select>
    </label>
    {mode === "AUTO" && <p className="admin-form-hint">Se muestran hasta cuatro productos disponibles de la misma categoría.</p>}
    {mode === "HIDDEN" && <p className="admin-form-hint">La sección no aparecerá en esta ficha. Tu selección manual se conserva.</p>}
    {mode === "MANUAL" && <>
      <p className="admin-form-hint">Elegí hasta cuatro productos de cualquier categoría. Se muestran en este orden. Los ocultos o sin disponibilidad no aparecen en la tienda; no se reemplazan automáticamente.</p>
      <ol className="admin-complement-list" aria-label="Complementos seleccionados">
        {selected.map((id, index) => {
          const product = products.find((candidate) => candidate.id === id);
          return <li key={id}>
            <div><strong>{product?.name ?? "Producto no encontrado"}</strong><small>{product ? product.active ? "Publicado" : "Oculto · no se mostrará" : "Quitalo antes de guardar"}</small></div>
            <div className="admin-complement-actions">
              <button type="button" className="text-button" disabled={index === 0} onClick={() => move(index, -1)} aria-label={`Subir ${product?.name ?? id}`}>Subir</button>
              <button type="button" className="text-button" disabled={index === selected.length - 1} onClick={() => move(index, 1)} aria-label={`Bajar ${product?.name ?? id}`}>Bajar</button>
              <button type="button" className="text-button" onClick={() => onChange(mode, selected.filter((value) => value !== id))} aria-label={`Quitar ${product?.name ?? id}`}>Quitar</button>
            </div>
          </li>;
        })}
      </ol>
      <p className="admin-form-hint" role="status">{selected.length} de 4 seleccionados{!selected.length && ". Sin selección, la sección no aparece."}</p>
      {selected.length < 4 && <>
        <label>Buscar complemento por nombre o SKU<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nombre o SKU" /></label>
        <label>Agregar complemento
          <select name="relatedProductIds" value="" onChange={(event) => { if (event.target.value) { onChange(mode, [...selected, event.target.value]); setQuery(""); } }}>
            <option value="">{candidates.length ? "Elegí un producto" : "Sin productos que coincidan"}</option>
            {candidates.map((product) => <option key={product.id} value={product.id}>{product.name}{product.active ? "" : " (oculto)"}</option>)}
          </select>
        </label>
      </>}
    </>}
  </fieldset>;
}
