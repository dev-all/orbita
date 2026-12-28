"use client";
import { useState } from "react";
import { MapPin } from "lucide-react";
import type { CorreoAgency } from "@/lib/correo/contracts";

export function CorreoAgencies({ agencies, simulation = false }: { agencies: CorreoAgency[]; simulation?: boolean }) {
  const [search,setSearch] = useState("");
  const matches = agencies.filter((agency) => [agency.name,agency.code,agency.locality,agency.postalCode].join(" ").toLocaleLowerCase("es").includes(search.toLocaleLowerCase("es")));
  return <section className="correo-agencies" aria-label="Sucursales de Correo">
    {simulation && <p className="correo-example-note">Directorio de ejemplo sin conexión. No usar sus datos para despachar.</p>}
    <label>Filtrar por nombre, localidad o código postal<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Sucursal o localidad"/></label>
    <p className="correo-help">{matches.length} de {agencies.length} sucursales informadas. La recepción y el retiro dependen de los servicios habilitados.</p>
    <ul>{matches.map((agency) => <li key={agency.code}><MapPin size={19} aria-hidden="true"/><div><strong>{agency.name}</strong><small>{agency.code} · {agency.active ? "Activa" : "No activa"}</small><p>{agency.address} · {agency.locality} · {agency.postalCode}</p><div className="correo-agency-services">{agency.packageReception && <span>Recibe paquetes</span>}{agency.pickupAvailability && <span>Permite retiro</span>}</div></div></li>)}</ul>
    {!matches.length && <p className="adm-empty-copy">No hay sucursales con estos filtros.</p>}
  </section>;
}
