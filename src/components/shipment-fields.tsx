"use client";
import { useState } from "react";
import { shippingOrigins } from "@/lib/shipping";
import { postalCodeLookupUrl } from "@/lib/postal-code";
import type { OrderDetail } from "@/lib/order-view";
import type { Parcel } from "@/lib/shipment-preparation";
import type { useFormFeedback } from "./form-feedback";

export function ShipmentFields({ order, feedback, markDirty }: {
  order: OrderDetail; feedback: ReturnType<typeof useFormFeedback>; markDirty: () => void;
}) {
  const saved = order.shipmentPreparation;
  const [rows, setRows] = useState<{ id: string; parcel: Parcel | null }[]>(() => saved?.parcels.map((parcel, index) => ({ id: `saved-${index}`, parcel })) ?? [{ id: "initial", parcel: null }]);
  const fields = [{ key: "weightGrams", label: "Peso (g)", max: 99999 }, { key: "heightCm", label: "Alto (cm)", max: 999 },
    { key: "widthCm", label: "Ancho (cm)", max: 999 }, { key: "lengthCm", label: "Largo (cm)", max: 999 }] as const;
  return <>
    <p>Pesá y medí los bultos cerrados, incluyendo caja y protección. Las medidas de los artículos no reemplazan las del paquete.</p>
    <label>Punto de despacho<select name="shippingOriginId" {...feedback.attributes("shippingOriginId")} defaultValue={saved?.shippingOriginId ?? ""} required>
      <option value="">Elegí un punto de despacho</option>{shippingOrigins.map((origin) => <option key={origin.id} value={origin.id}>{origin.name} · {origin.postalLabel}</option>)}
    </select></label>
    <label>Código postal de entrega<input name="postalCode" {...feedback.attributes("postalCode")} defaultValue={saved?.postalCode ?? order.delivery?.postalCode ?? ""} required maxLength={8} autoCapitalize="characters" placeholder="Ej.: 1663 o B1663ABC" /></label>
    <a className="text-button postal-code-lookup" href={postalCodeLookupUrl} target="_blank" rel="noopener noreferrer">Consultar CPA en Correo Argentino ↗</a>
    <label className="order-check"><input name="postalCodeReviewed" {...feedback.attributes("postalCodeReviewed")} type="checkbox" required /> Revisé el código postal con el domicilio de entrega.</label>
    <input type="hidden" name="parcelCount" value={rows.length} />
    {rows.map((row, index) => <fieldset className="shipment-parcel" key={row.id}><legend>Bulto {index + 1}</legend>
      <div className="shipment-dimensions">{fields.map((field) => <label key={field.key}>{field.label}
        <input name={`parcel-${index}-${field.key}`} {...feedback.attributes(`parcel-${index}-${field.key}`)} type="number" inputMode="numeric" min={1} max={field.max} step={1} required defaultValue={row.parcel?.[field.key] ?? ""} />
      </label>)}</div>
      {rows.length > 1 && <button type="button" className="text-button" onClick={() => { markDirty(); setRows((all) => all.filter((candidate) => candidate.id !== row.id)); }}>Quitar bulto {index + 1}</button>}
    </fieldset>)}
    {rows.length < 10 && <button type="button" className="text-button" onClick={() => { markDirty(); setRows((all) => [...all, { id: crypto.randomUUID(), parcel: null }]); }}>+ Agregar otro bulto</button>}
    <label>Indicaciones de embalaje (opcional)<textarea name="packingNotes" {...feedback.attributes("packingNotes")} maxLength={500} rows={2} defaultValue={saved?.notes ?? ""} /></label>
    <label className="order-check"><input type="checkbox" name="measurementsConfirmed" {...feedback.attributes("measurementsConfirmed")} required /> Verifiqué el peso y las medidas con el embalaje incluido.</label>
    <p>Guardar conserva la reserva y los importes actuales. El envío se confirma por separado.</p>
  </>;
}
