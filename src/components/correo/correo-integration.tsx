"use client";
import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { CheckCircle2, CircleHelp, FlaskConical, LoaderCircle, MapPin, Package, Plus, Radio, Route, Truck, X } from "lucide-react";
import { correoOperationAction } from "@/app/admin/configuracion/correo/actions";
import { correoProvinces, correoQuoteInputSchema, type CorreoAgency, type CorreoDimensions, type CorreoQuotation, type CorreoQuoteInput, type CorreoTracking, type miCorreoConfigurationStatus } from "@/lib/correo/contracts";
import { miCorreoExampleInput } from "@/lib/correo/example-data";
import { shippingOrigins } from "@/lib/shipping";
import { AdminPageHeader } from "../admin/admin-page-header";
import { CorreoRates } from "./correo-rates";
import { CorreoAgencies } from "./correo-agencies";
import { CorreoTrackingResult } from "./correo-tracking";

type Status = ReturnType<typeof miCorreoConfigurationStatus>;
const blankInput = (): CorreoQuoteInput => ({ shippingOriginId: "san-miguel", postalCode: "", deliveryType: "D", dimensions: [{ quantity: 1, weight: 0, height: 0, width: 0, length: 0 }] });
export function CorreoIntegration({ status }: { status: Status }) {
  const [tab,setTab] = useState<"quote" | "agencies" | "tracking">("quote");
  const [simulation,setSimulation] = useState(!status.configured);
  const [input,setInput] = useState<CorreoQuoteInput>(() => status.configured ? blankInput() : structuredClone(miCorreoExampleInput));
  const [province,setProvince] = useState("B");
  const [shippingId,setShippingId] = useState(status.configured ? "" : "EXAMPLE-ONLY");
  const [quote,setQuote] = useState<CorreoQuotation | null>(null);
  const [packing,setPacking] = useState<CorreoDimensions | null>(null);
  const [agencies,setAgencies] = useState<CorreoAgency[] | null>(null);
  const [tracking,setTracking] = useState<CorreoTracking[] | null>(null);
  const [message,setMessage] = useState("");
  const [connection,setConnection] = useState("");
  const [busy,start] = useTransition();
  const realUnavailable = !simulation && !status.configured;
  function clear() { setQuote(null); setPacking(null); setAgencies(null); setTracking(null); setMessage(""); }
  function edit(value: Partial<CorreoQuoteInput>) { clear(); setInput((previous) => ({ ...previous,...value })); }
  function source(value: boolean) {
    clear(); setSimulation(value); setInput(value ? structuredClone(miCorreoExampleInput) : blankInput()); setShippingId(value ? "EXAMPLE-ONLY" : "");
  }
  function run(payload: unknown) {
    setMessage("");
    start(async () => {
      try {
        const result = await correoOperationAction(payload);
        if (!result.ok) { setMessage(result.message); return; }
        switch(result.operation) {
          case "connection": setConnection(`Acceso autenticado en ${result.data.environment === "qa" ? "pruebas" : "producción"}. Falta contrastar cobertura, sucursal e importes para completar la homologación.`); break;
          case "quote": setQuote(result.data); break;
          case "calculate": setPacking(result.data.dimensions); break;
          case "agencies": setAgencies(result.data); break;
          case "tracking": setTracking(result.data); break;
        }
      } catch { setMessage("No pudimos completar la consulta. Revisá la conexión e intentá nuevamente."); }
    });
  }
  function quoteOperation(operation: "quote" | "calculate") {
    const checked = correoQuoteInputSchema.safeParse(input);
    if (!checked.success) { setMessage(checked.error.issues[0]?.message ?? "Revisá los datos del envío."); return; }
    setQuote(null); setPacking(null); run({ operation,simulation,input: checked.data });
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy || realUnavailable) return;
    if (tab === "quote") quoteOperation("quote");
    else if (tab === "agencies") { setAgencies(null); run({ operation: "agencies",simulation,province }); }
    else { setTracking(null); run({ operation: "tracking",simulation,shippingId }); }
  }
  return <main id="contenido" className="adm-page correo-integration">
    <AdminPageHeader title="Correo Argentino" section="Configuración / Integraciones" description="Conectá los envíos y probá cada consulta desde un mismo lugar."><Link className="adm-secondary-button" href="/admin/configuracion">Volver a Configuración</Link></AdminPageHeader>
    <section className="adm-card correo-connection"><div><span className="correo-icon"><Radio size={22}/></span><div><h2>{status.configured ? "Conexión configurada" : "Pendiente de acceso"}</h2><p>{status.configured ? `Ambiente: ${status.environment === "qa" ? "pruebas de Correo" : "producción"}. La configuración no reemplaza la prueba de conexión.` : "Podés recorrer los ejemplos mientras recibís los accesos de MiCorreo."}</p></div></div><button className="adm-secondary-button" type="button" disabled={!status.configured || busy} onClick={() => { setConnection(""); run({ operation: "connection",simulation: false }); }}><CheckCircle2 size={16}/> Comprobar acceso</button>
      {connection && <p className="correo-connection-result" role="status">{connection}</p>}
      <details><summary>Datos para conectar</summary><p>Las credenciales se completan de forma privada en el servidor y en Vercel. No se pegan en el chat ni en formularios de clientes.</p><ul><li>Ambiente: <code>CORREO_API_ENV</code> — disabled, qa o production.</li><li>Usuario de integración: <code>CORREO_API_USERNAME</code></li><li>Contraseña de integración: <code>CORREO_API_PASSWORD</code></li><li>Identificador de cliente: <code>CORREO_CUSTOMER_ID</code></li></ul>{!!status.missing.length && <p>Falta completar: {status.missing.join(", ")}.</p>}<p>Estos accesos corresponden a MiCorreo; una API-Key de PAQ.AR pertenece a otra integración.</p></details>
    </section>
    <div className="correo-source"><div><FlaskConical size={19}/><div><strong>Ejemplo sin conexión</strong><p>Recorré las consultas sin claves y sin contactar a Correo.</p></div></div><button type="button" className="adm-switch" role="switch" aria-label="Ejemplo sin conexión" aria-checked={simulation} disabled={busy} onClick={() => source(!simulation)}><span/></button></div>
    {simulation && <p className="correo-example-note"><strong>Estás trabajando con ejemplos.</strong> Los precios, sucursales y eventos son ilustrativos. Ninguna consulta crea pedidos, aplica tarifas ni emite envíos.</p>}
    {realUnavailable && <p className="order-warning" role="status">Completá la configuración para consultar al proveedor o activá Ejemplo sin conexión.</p>}
    <nav className="adm-tabs correo-tabs" aria-label="Consultas de Correo">{([{ id: "quote",label: "Cotizar envío",Icon: Truck },{ id: "agencies",label: "Sucursales",Icon: MapPin },{ id: "tracking",label: "Seguimiento",Icon: Route }] as const).map(({id,label,Icon}) => <button key={id} type="button" disabled={busy} aria-pressed={tab === id} onClick={() => { clear(); setTab(id); }}><Icon size={16}/>{label}</button>)}</nav>
    <div className="correo-workbench"><section className="adm-card correo-input-card"><header><div><h2>{tab === "quote" ? "Datos del envío" : tab === "agencies" ? "Buscar sucursales" : "Consultar seguimiento"}</h2><p>{tab === "quote" ? "Medidas del paquete cerrado, con protección." : tab === "agencies" ? "Consultá los servicios disponibles por provincia." : "Usá el identificador del envío importado en MiCorreo."}</p></div></header>
      <form onSubmit={submit} noValidate><fieldset disabled={busy}>
        {tab === "quote" && <>
          <div className="correo-field-grid"><label>Despachar desde<select value={input.shippingOriginId} onChange={(event) => edit({ shippingOriginId: event.target.value as CorreoQuoteInput["shippingOriginId"] })}>{shippingOrigins.map((origin) => <option key={origin.id} value={origin.id}>{origin.name} · {origin.postalLabel}</option>)}</select></label><label>Código postal de destino<input value={input.postalCode} onChange={(event) => edit({ postalCode: event.target.value })} maxLength={8} autoComplete="off" placeholder="1663 o B1663ABC"/></label></div>
          <label>Modalidad<select value={input.deliveryType} onChange={(event) => edit({ deliveryType: event.target.value as "D" | "S" })}><option value="D">A domicilio</option><option value="S">A sucursal</option></select></label>
          <p className="correo-help">Hasta 50 kg totales, 200 cm por lado y 300 cm sumando alto, ancho y largo. El código postal orienta la cotización; no certifica el domicilio.</p>
          <div className="correo-packages">{input.dimensions.map((parcel,index) => <fieldset key={index} className="correo-parcel"><legend>Presentación {index+1}</legend>{input.dimensions.length > 1 && <button type="button" className="adm-icon-button correo-remove" aria-label={`Quitar presentación ${index+1}`} onClick={() => edit({ dimensions: input.dimensions.filter((_,i) => i !== index) })}><X size={15}/></button>}
            <div className="correo-dimensions">{([['quantity','Cantidad'],['weight','Peso (g)'],['height','Alto (cm)'],['width','Ancho (cm)'],['length','Largo (cm)']] as const).map(([key,label]) => <label key={key}>{label}<input type="number" inputMode="numeric" min="1" step="1" value={parcel[key] || ""} onChange={(event) => edit({ dimensions: input.dimensions.map((item,i) => i === index ? { ...item,[key]: Number(event.target.value) } : item) })}/></label>)}</div>
          </fieldset>)}</div>
          <button type="button" className="text-button" disabled={input.dimensions.length >= 20} onClick={() => edit({ dimensions: [...input.dimensions,{ quantity: 1,weight: 0,height: 0,width: 0,length: 0 }] })}><Plus size={16}/> Agregar otra presentación</button>
          <p className="correo-help">Varias presentaciones se agrupan mediante el apilamiento lógico de MiCorreo. No equivalen a despachar varios bultos físicos.</p>
        </>}
        {tab === "agencies" && <label>Provincia<select value={province} onChange={(event) => { clear(); setProvince(event.target.value); }}>{correoProvinces.map(([code,label]) => <option key={code} value={code}>{label}</option>)}</select></label>}
        {tab === "tracking" && <><label>Identificador del envío<input value={shippingId} onChange={(event) => { clear(); setShippingId(event.target.value); }} maxLength={60} autoComplete="off" placeholder="Identificador informado por MiCorreo"/></label><p className="correo-help">Para pedidos ya despachados también podés consultar los movimientos desde su detalle.</p></>}
        <div className="correo-form-actions"><button type="submit" className="button" disabled={busy || realUnavailable}>{busy && <LoaderCircle size={16} className="admin-save-spinner"/>}{busy ? "Consultando…" : tab === "quote" ? "Consultar cotización" : tab === "agencies" ? "Consultar sucursales" : "Consultar seguimiento"}</button>{tab === "quote" && <button type="button" className="adm-secondary-button" disabled={busy || realUnavailable} onClick={() => quoteOperation("calculate")}><Package size={16}/> Calcular paquete lógico</button>}</div>
      </fieldset></form>
    </section><section className="adm-card correo-output-card" aria-label="Resultado de la consulta" aria-busy={busy}><header><h2>Resultado</h2><span className="adm-soft-badge">{simulation ? "Ejemplo" : status.environment === "qa" ? "Prueba" : "Proveedor"}</span></header>
      <div aria-live="polite">{message && <p className="order-warning" role="alert">{message}</p>}{busy && <p className="correo-loading" role="status"><LoaderCircle size={20} className="admin-save-spinner"/> Consultando…</p>}
        {quote && <CorreoRates quote={quote} simulation={simulation} deliveryType={quote.deliveryType} logicalPackage={quote.logicalPackage}/>}
        {packing && <div className="correo-packing"><Package size={30}/><h3>Propuesta de paquete lógico</h3><p>{packing.weight} g · {packing.height} × {packing.width} × {packing.length} cm</p><p className="correo-help">{simulation ? "Medidas ilustrativas del ejemplo." : "Revisá la protección y la disposición real de los artículos antes de usar estas medidas."}</p><button type="button" className="adm-secondary-button" onClick={() => edit({ dimensions: [{ ...packing,quantity: 1 }] })}>Usar medidas en esta consulta</button></div>}
        {agencies && <CorreoAgencies agencies={agencies} simulation={simulation}/>}{tracking && <CorreoTrackingResult shipments={tracking} simulation={simulation}/>}
        {!busy && !message && !quote && !packing && !agencies && !tracking && <div className="adm-empty"><CircleHelp size={30}/><h2>Tu consulta, con claridad.</h2><p>Completá los datos y elegí una consulta. Los resultados aparecerán acá.</p></div>}
      </div></section></div>
    <p className="adm-report-note">Estas herramientas consultan información. Para un pedido comercial, revisá el embalaje, el domicilio y el costo acordado en Pedidos → Confirmar envío. Las consultas no habilitan un cobro ni cambian reservas, pagos o estados.</p>
  </main>;
}
