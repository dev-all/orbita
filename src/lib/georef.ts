import { z } from "zod";
import { provinceIdSchema } from "./delivery-address";

export const georefQuerySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("localities"), provinceId: provinceIdSchema, query: z.string().trim().min(3).max(80) }).strict(),
  z.object({ action: z.literal("addresses"), provinceId: provinceIdSchema,
    localityId: z.string().regex(/^\d{8}$/), streetName: z.string().trim().min(2).max(120),
    streetNumber: z.string().regex(/^\d{1,6}$/),
  }).strict(),
]);
const localityResponse = z.object({ localidades: z.array(z.object({ id: z.string(), nombre: z.string(),
  provincia: z.object({ id: z.string() }), departamento: z.object({ nombre: z.string().nullable() }).optional(),
  localidad_censal: z.object({ id: z.string().nullable() }).optional(),
})) });
const addressResponse = z.object({ direcciones: z.array(z.object({
  nomenclatura: z.string(), calle: z.object({ nombre: z.string().nullable() }),
  altura: z.object({ valor: z.number().nullable() }), provincia: z.object({ id: z.string() }),
  localidad_censal: z.object({ id: z.string().nullable() }),
})) });
export async function queryGeoref(input: z.infer<typeof georefQuerySchema>, transport: typeof fetch = fetch) {
  const url = new URL(`https://apis.datos.gob.ar/georef/api/v2.0/${input.action === "localities" ? "localidades" : "direcciones"}`);
  url.searchParams.set("provincia", input.provinceId);
  url.searchParams.set("max", "10");
  if (input.action === "localities") url.searchParams.set("nombre", input.query);
  else {
    url.searchParams.set("direccion", `${input.streetName} ${input.streetNumber}`);
    url.searchParams.set("localidad_censal", input.localityId);
  }
  const response = await transport(url, { signal: AbortSignal.timeout(8000), cache: "no-store", redirect: "error" });
  if (!response.ok) throw new Error("Georef no disponible");
  const data: unknown = await response.json();
  if (input.action === "localities") return { localities: localityResponse.parse(data).localidades
    .filter((item) => item.provincia.id === input.provinceId)
    .map((item) => ({ id: item.id, name: item.nombre, department: item.departamento?.nombre ?? "", censusId: item.localidad_censal?.id ?? null })) };
  return { addresses: addressResponse.parse(data).direcciones
    .filter((item) => item.provincia.id === input.provinceId && item.localidad_censal.id === input.localityId && item.calle.nombre && item.altura.valor === Number(input.streetNumber))
    .map((item) => ({ label: item.nomenclatura, streetName: item.calle.nombre!, streetNumber: String(item.altura.valor) })) };
}
