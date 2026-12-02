"use client";
import { useEffect, useRef, useState } from "react";
import { argentinaProvinces, formatDeliveryAddress } from "@/lib/delivery-address";
import { exactDeliveryLocality, canSuggestDeliveryAddress, type DeliveryLocality } from "@/lib/delivery-locality";
import { postalCodeLookupUrl } from "@/lib/postal-code";
import type { useFormFeedback } from "./form-feedback";

type Suggestion = { label: string; streetName: string; streetNumber: string };
export function DeliveryAddressFields({ feedback }: { feedback: ReturnType<typeof useFormFeedback> }) {
  const [values, setValues] = useState({ provinceId: "", city: "", localityId: "", streetName: "", streetNumber: "", floor: "", apartment: "", postalCode: "" });
  const [localities, setLocalities] = useState<DeliveryLocality[]>([]);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [postalCodePending, setPostalCodePending] = useState(false);
  const [confirmed, setConfirmed] = useState("");
  const active = useRef<AbortController | null>(null);
  const version = useRef(0);
  const fieldsRef = useRef<HTMLDivElement>(null);
  useEffect(() => () => active.current?.abort(), []);
  const signature = JSON.stringify(values);
  const selected = localities.find((city) => city.id === values.localityId);
  const review = confirmed === signature ? "CUSTOMER_CONFIRMED" : "CUSTOMER_ENTERED";
  function edit(field: keyof typeof values, value: string) {
    active.current?.abort(); version.current++; setBusy(false); setNotice(""); setSuggestions([]); setConfirmed("");
    setValues((previous) => ({ ...previous, [field]: value,
      ...(field === "provinceId" ? { city: "", localityId: "" } : {}), ...(field === "city" ? { localityId: "" } : {}),
    }));
    if (field === "provinceId" || field === "city") setLocalities([]);
  }
  async function search(kind: "localities" | "addresses") {
    active.current?.abort(); const controller = new AbortController(); active.current = controller;
    const current = ++version.current; setBusy(true); setNotice(""); setSuggestions([]);
    const canApply = () => current === version.current && !!fieldsRef.current && !fieldsRef.current.closest("fieldset")?.hidden;
    try {
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]);
      const request = async (body: object) => {
        const response = await fetch("/api/delivery/georef", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal });
        const data = await response.json();
        if (!response.ok) throw new Error();
        return data;
      };
      let locality = selected;
      if (kind === "localities" || !locality) {
        const data = await request({ action: "localities", provinceId: values.provinceId, query: values.city.trim() });
        if (!canApply()) return;
        const matches: DeliveryLocality[] = data.localities ?? [];
        setLocalities(matches);
        locality = exactDeliveryLocality(values.city, matches);
        if (locality) {
          const match = locality;
          setValues((previous) => ({ ...previous, localityId: match.id, city: match.name }));
          setConfirmed("");
          setNotice(kind === "localities" ? "Localidad encontrada. Ya podés buscar la dirección sugerida." : "Localidad encontrada. Buscando coincidencias para tu dirección…");
        } else {
          setNotice(matches.length ? "Encontramos nombres similares. Elegí tu localidad para buscar sugerencias, o continuá con los datos que escribiste." : "No encontramos la localidad. Podés continuar con los datos que escribiste.");
        }
        if (kind === "localities" || !locality) return;
      }
      if (!locality?.censusId) { setNotice("No hay sugerencias disponibles para esta localidad. Podés continuar con tu dirección."); return; }
      const data = await request({ action: "addresses", provinceId: values.provinceId, localityId: locality.censusId, streetName: values.streetName.trim(), streetNumber: values.streetNumber.trim() });
      if (!canApply()) return;
      setSuggestions(data.addresses ?? []);
      setNotice(data.addresses?.length ? "Elegí una sugerencia si querés aplicarla. También podés continuar con la dirección que escribiste." : "No encontramos una coincidencia. Podés continuar con la dirección que escribiste.");
    } catch {
      if (!controller.signal.aborted && canApply()) setNotice("Las sugerencias no están disponibles. Podés continuar con la dirección que escribiste.");
    } finally { if (current === version.current) setBusy(false); }
  }
  return <div ref={fieldsRef} className="delivery-address-fields">
    <input type="hidden" name="province" value={argentinaProvinces.find(([id]) => id === values.provinceId)?.[1] ?? ""} />
    <input type="hidden" name="localityId" value={values.localityId} />
    <input type="hidden" name="address" value={formatDeliveryAddress(values)} />
    <input type="hidden" name="addressReview" value={review} />
    <label>Provincia<select name="provinceId" value={values.provinceId} {...feedback.attributes("provinceId")} required onChange={(event) => edit("provinceId", event.target.value)}>
      <option value="">Elegí una provincia</option>{argentinaProvinces.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
    </select></label>
    <label>Localidad<input name="city" value={values.city} {...feedback.attributes("city")} autoComplete="address-level2" required minLength={2} maxLength={100} placeholder="Ej.: San Miguel" onChange={(event) => edit("city", event.target.value)} /></label>
    <div className="delivery-address-row">
      <label>Calle<input name="streetName" value={values.streetName} {...feedback.attributes("streetName")} autoComplete="address-line1" required maxLength={120} placeholder="Ej.: Belgrano" onChange={(event) => edit("streetName", event.target.value)} /></label>
      <label>Altura<input name="streetNumber" value={values.streetNumber} {...feedback.attributes("streetNumber")} required maxLength={6} placeholder="Ej.: 1398 o S/N" onChange={(event) => edit("streetNumber", event.target.value)} /></label>
    </div>
    <details className="checkout-optional-address checkout-address-suggestions"><summary>Buscar dirección sugerida (opcional)</summary><div className="checkout-address-assistance">
      <p className="address-hint">Si tu dirección está bien escrita, podés continuar sin buscar sugerencias.</p>
      <button type="button" className="button address-search" disabled={busy || !canSuggestDeliveryAddress(values)} onClick={() => void search("addresses")}>{busy ? "Buscando…" : "Buscar coincidencias"}</button>
      <p className="address-hint">{values.streetNumber.trim().toUpperCase() === "S/N" ? "Las sugerencias requieren una altura numérica. Podés continuar con S/N si tu domicilio no tiene número." : "Completá provincia, localidad, calle y altura para buscar."}</p>
      <button className="text-button address-search" type="button" disabled={busy || !values.provinceId || values.city.trim().length < 3} onClick={() => void search("localities")}>Buscar localidad</button>
      {localities.length > 0 && <label>Localidades encontradas<select value={values.localityId} onChange={(event) => {
        active.current?.abort(); version.current++; setBusy(false);
        const city = localities.find((item) => item.id === event.target.value);
        setValues((previous) => ({ ...previous, localityId: city?.id ?? "", city: city?.name ?? previous.city }));
        setSuggestions([]); setConfirmed(""); setNotice("");
      }}><option value="">Seleccioná tu localidad</option>{localities.map((city) => <option key={city.id} value={city.id}>{city.name}{city.department ? ` · ${city.department}` : ""}</option>)}</select></label>}
      <div className="address-status" role="status">{notice}</div>
      {suggestions.length > 0 && <ul className="address-suggestions">{suggestions.map((suggestion, index) => <li key={`${suggestion.label}-${index}`}><span>{suggestion.label}</span>
        <button type="button" className="text-button" onClick={() => {
          const next = { ...values, streetName: suggestion.streetName, streetNumber: suggestion.streetNumber };
          setValues(next); setConfirmed(JSON.stringify(next)); setSuggestions([]); setNotice("Aplicaste la dirección sugerida. Revisá también piso, departamento y código postal.");
        }}>Usar esta dirección</button></li>)}</ul>}
      {review === "CUSTOMER_CONFIRMED" && <p className="address-confirmed">Dirección sugerida aplicada.</p>}
      <p className="address-hint">Las sugerencias no certifican la entrega ni el código postal. Solo reemplazan tus datos cuando elegís usarlas.</p>
      <a className="address-attribution" href="https://www.argentina.gob.ar/georef" target="_blank" rel="noopener noreferrer">Fuente: Servicio Georef – argentina.gob.ar/georef</a>
    </div></details>
    <details className="checkout-optional-address"><summary>Agregar piso o departamento (opcional)</summary><div className="delivery-address-row">
      <label>Piso<input name="floor" value={values.floor} maxLength={20} onChange={(event) => edit("floor", event.target.value)} /></label>
      <label>Departamento<input name="apartment" value={values.apartment} maxLength={20} onChange={(event) => edit("apartment", event.target.value)} /></label>
    </div></details>
    <div className="checkout-postal-code">
      <label>Código postal<input name="postalCode" value={postalCodePending ? "" : values.postalCode} disabled={postalCodePending} {...feedback.attributes("postalCode")} autoComplete="postal-code" required={!postalCodePending} maxLength={8} placeholder={postalCodePending ? "Pendiente de revisión" : "Ej.: 1663 o B1663ABC"} onChange={(event) => edit("postalCode", event.target.value.toUpperCase())} /><small>4 números o el CPA completo. Las sugerencias no confirman el código postal.</small></label>
      {postalCodePending && <input type="hidden" name="postalCode" value="" />}
      <a className="text-button postal-code-lookup" href={postalCodeLookupUrl} target="_blank" rel="noopener noreferrer">Consultar mi código postal <span className="sr-only">en Correo Argentino (abre otra pestaña)</span><span aria-hidden="true">↗</span></a>
      <label className="check-label address-manual"><input type="checkbox" name="postalCodePending" checked={postalCodePending} onChange={(event) => setPostalCodePending(event.target.checked)} />No conozco mi código postal</label>
      {postalCodePending && <p className="address-hint" role="status">Podés continuar con tu domicilio completo. Nuestro equipo revisará el código postal antes de confirmar el envío y coordinar el pago.</p>}
    </div>
  </div>;
}
