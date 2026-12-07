"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { shippingOrigins } from "@/lib/shipping";
import { postalCodeLookupUrl } from "@/lib/postal-code";
import { parcelSchema, type Parcel } from "@/lib/shipment-preparation";
import { miCorreoPackageNotice } from "@/lib/shipping-package-policy";
import type { refreshProductPackageAction } from "@/app/admin/pedidos/actions";
import type { OrderDetail } from "@/lib/order-view";
import type { useFormFeedback } from "./form-feedback";

type Row = { id: string; weightGrams: string; heightCm: string; widthCm: string; lengthCm: string };
function row(id: string, parcel?: Parcel): Row {
  return { id, weightGrams: parcel ? String(parcel.weightGrams) : "", heightCm: parcel ? String(parcel.heightCm) : "",
    widthCm: parcel ? String(parcel.widthCm) : "", lengthCm: parcel ? String(parcel.lengthCm) : "" };
}
const fields = [{ key: "weightGrams", label: "Peso (g)", max: 99999 }, { key: "heightCm", label: "Alto (cm)", max: 999 },
  { key: "widthCm", label: "Ancho (cm)", max: 999 }, { key: "lengthCm", label: "Largo (cm)", max: 999 }] as const;

export function ShipmentFields({ order, feedback, markDirty, refreshPackage, onRefreshingChange, confirming = false }: {
  order: OrderDetail; feedback: ReturnType<typeof useFormFeedback>; markDirty: () => void;
  refreshPackage: typeof refreshProductPackageAction; onRefreshingChange: (busy: boolean) => void;
  confirming?: boolean;
}) {
  const saved = order.shipmentPreparation;
  const suggestion = order.packageSuggestion;
  const initial = saved?.parcels ?? (suggestion ? [suggestion.parcel] : []);
  const [rows, setRows] = useState<Row[]>(() => initial.length ? initial.map((parcel, index) => row(`initial-${index}`, parcel)) : [row("empty")]);
  const [source, setSource] = useState(saved?.parcelSource ?? (!saved && suggestion ? suggestion.source : "MANUAL"));
  const [confirmed, setConfirmed] = useState(!!saved || (!!suggestion && !miCorreoPackageNotice(initial)));
  const [refreshing, startRefresh] = useTransition();
  const [message, setMessage] = useState("");
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const parsed = rows.map((item) => parcelSchema.safeParse(Object.fromEntries(fields.map(({ key }) => [key, Number(item[key])]))));
  const notice = parsed.every((item) => item.success) ? miCorreoPackageNotice(parsed.map((item) => item.data!)) : null;
  const singleUnit = order.items.length === 1 && order.items[0].quantity === 1;
  function adjust() { setSource("MANUAL"); setConfirmed(false); markDirty(); }
  function refresh() {
    if (refreshing) return;
    setMessage(""); onRefreshingChange(true);
    startRefresh(async () => {
      try {
        const result = await refreshPackage({ orderId: order.id, version: order.version });
        if (!mounted.current) return;
        if (!result.ok) { setMessage(result.message); return; }
        setRows([row("refreshed", result.suggestion.parcel)]); setSource(result.suggestion.source);
        setConfirmed(!miCorreoPackageNotice([result.suggestion.parcel])); markDirty();
        feedback.clear();
        setMessage("Paquete actualizado desde el producto. Guardá la preparación para aplicarlo al pedido.");
      } catch { if (mounted.current) setMessage("No pudimos actualizar el paquete. Revisá la conexión e intentá nuevamente."); }
      finally { if (mounted.current) onRefreshingChange(false); }
    });
  }
  return <>
    <p>{source === "ORDER_SNAPSHOT" ? "Completamos el bulto con el paquete registrado al realizar la compra."
      : source === "CURRENT_CATALOG" ? "Completamos el bulto con el paquete cargado en el producto."
      : "Registrá las medidas exteriores del paquete cerrado, incluyendo caja y protección."}</p>
    {singleUnit && <button type="button" className="text-button" disabled={refreshing} onClick={refresh}>{refreshing ? "Consultando producto…" : "Actualizar desde el producto"}</button>}
    <p role="status" aria-live="polite">{message}</p>
    <input type="hidden" name="parcelSource" value={source} />
    <label>Punto de despacho<select name="shippingOriginId" {...feedback.attributes("shippingOriginId")} defaultValue={saved?.shippingOriginId ?? ""} required>
      <option value="">Elegí un punto de despacho</option>{shippingOrigins.map((origin) => <option key={origin.id} value={origin.id}>{origin.name} · {origin.postalLabel}</option>)}
    </select></label>
    <label>Código postal de entrega<input name="postalCode" {...feedback.attributes("postalCode")} defaultValue={saved?.postalCode ?? order.delivery?.postalCode ?? ""} required maxLength={8} autoCapitalize="characters" placeholder="Ej.: 1663 o B1663ABC" /></label>
    <a className="text-button postal-code-lookup" href={postalCodeLookupUrl} target="_blank" rel="noopener noreferrer">Consultar CPA en Correo Argentino ↗</a>
    <label className="order-check"><input name="postalCodeReviewed" {...feedback.attributes("postalCodeReviewed")} type="checkbox" required /> Revisé el código postal con el domicilio de entrega.</label>
    <input type="hidden" name="parcelCount" value={rows.length} />
    {rows.map((item, index) => <fieldset className="shipment-parcel" key={item.id}><legend>Bulto {index + 1}</legend>
      <div className="shipment-dimensions">{fields.map((field) => <label key={field.key}>{field.label}
        <input name={`parcel-${index}-${field.key}`} {...feedback.attributes(`parcel-${index}-${field.key}`)} type="number" inputMode="numeric" min={1} max={field.max} step={1} required disabled={refreshing} value={item[field.key]}
          onChange={(event) => { adjust(); setRows((all) => all.map((candidate) => candidate.id === item.id ? { ...candidate, [field.key]: event.target.value } : candidate)); }} />
      </label>)}</div>
      {rows.length > 1 && <button type="button" className="text-button" disabled={refreshing} onClick={() => { adjust(); setRows((all) => all.filter((candidate) => candidate.id !== item.id)); }}>Quitar bulto {index + 1}</button>}
    </fieldset>)}
    {rows.length < 10 && <button type="button" className="text-button" disabled={refreshing} onClick={() => { adjust(); setRows((all) => [...all, row(crypto.randomUUID())]); }}>+ Agregar otro bulto</button>}
    {notice && <p className="order-warning">{notice}</p>}
    <label>Indicaciones de embalaje (opcional)<textarea name="packingNotes" {...feedback.attributes("packingNotes")} maxLength={500} rows={2} defaultValue={saved?.notes ?? ""} /></label>
    <label className="order-check"><input type="checkbox" name="measurementsConfirmed" {...feedback.attributes("measurementsConfirmed")} required checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /> Confirmo que estos datos corresponden al paquete del envío.</label>
    <p>{confirming ? "El paquete y el costo se guardan juntos al confirmar el envío." : "Guardar conserva la reserva y los importes actuales. El envío se confirma por separado."}</p>
  </>;
}
