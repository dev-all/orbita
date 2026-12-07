"use client";
import { useState } from "react";
import { miCorreoPackageNotice } from "@/lib/shipping-package-policy";
import type { ProductEdit } from "@/lib/admin-schema";
import type { useFormFeedback } from "./form-feedback";

type PackageFields = Pick<ProductEdit, "weightGrams" | "widthCm" | "heightCm" | "depthCm">;
export function AdminPackageFields({ initial, disabled, feedback }: {
  initial: PackageFields; disabled: boolean; feedback: ReturnType<typeof useFormFeedback>;
}) {
  const [values, setValues] = useState(() => Object.fromEntries(Object.entries({ weightGrams: initial.weightGrams, widthCm: initial.widthCm,
    heightCm: initial.heightCm, depthCm: initial.depthCm }).map(([key, value]) => [key, String(value)])));
  const complete = Object.values(values).every((value) => Number.isFinite(Number(value)) && Number(value) > 0);
  const notice = complete ? miCorreoPackageNotice([{ weightGrams: Number(values.weightGrams), heightCm: Number(values.heightCm),
    widthCm: Number(values.widthCm), lengthCm: Number(values.depthCm) }]) : null;
  return <fieldset className="admin-package" disabled={disabled}>
    <legend>Paquete para envío</legend>
    <p className="admin-form-hint">Medí una unidad lista para despachar, con su protección. El pedido reutiliza estos datos automáticamente cuando lleva una sola unidad. Cero significa pendiente.</p>
    <div className="admin-fields">{[
      ["weightGrams", "Peso embalado (gramos)", 1000000], ["widthCm", "Ancho del paquete (cm)", 500],
      ["heightCm", "Alto del paquete (cm)", 500], ["depthCm", "Largo del paquete (cm)", 500],
    ].map(([name, label, max]) => <label key={String(name)}>{label}<input type="number" name={String(name)} {...feedback.attributes(String(name))} min={0} max={Number(max)} step={1} value={values[String(name)]} required
      onChange={(event) => setValues((all) => ({ ...all, [String(name)]: event.target.value }))} /></label>)}</div>
    {notice && <p className="order-warning">{notice}</p>}
  </fieldset>;
}
