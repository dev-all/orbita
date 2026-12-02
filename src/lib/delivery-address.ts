import { z } from "zod";

// INDEC province identifiers, used by Georef. This reference list works offline.
export const argentinaProvinces = [
  ["02", "Ciudad Autónoma de Buenos Aires"], ["06", "Buenos Aires"], ["10", "Catamarca"],
  ["22", "Chaco"], ["26", "Chubut"], ["14", "Córdoba"], ["18", "Corrientes"],
  ["30", "Entre Ríos"], ["34", "Formosa"], ["38", "Jujuy"], ["42", "La Pampa"],
  ["46", "La Rioja"], ["50", "Mendoza"], ["54", "Misiones"], ["58", "Neuquén"],
  ["62", "Río Negro"], ["66", "Salta"], ["70", "San Juan"], ["74", "San Luis"],
  ["78", "Santa Cruz"], ["82", "Santa Fe"], ["86", "Santiago del Estero"],
  ["94", "Tierra del Fuego, Antártida e Islas del Atlántico Sur"], ["90", "Tucumán"],
] as const;
export const provinceIdSchema = z.string().refine((id) => argentinaProvinces.some(([value]) => value === id), "Elegí una provincia.");
export const addressPartsSchema = z.object({
  streetName: z.string().trim().min(2, "Ingresá la calle.").max(120),
  streetNumber: z.string().trim().regex(/^(?:\d{1,6}|S\/N)$/i, "Ingresá la altura o S/N si no tiene número."),
  floor: z.string().trim().max(20).default(""), apartment: z.string().trim().max(20).default(""),
  provinceId: provinceIdSchema,
  localityId: z.string().regex(/^\d{8,10}$/).optional(),
}).strict();
export type AddressParts = z.infer<typeof addressPartsSchema>;
export const addressReviewSchema = z.enum(["CUSTOMER_ENTERED", "CUSTOMER_CONFIRMED", "MANUAL_REVIEW"], { error: "Revisá los datos del domicilio de entrega." });
export function formatDeliveryAddress(parts: Pick<AddressParts, "streetName" | "streetNumber" | "floor" | "apartment">) {
  return [ `${parts.streetName.trim()} ${parts.streetNumber.trim()}`, parts.floor.trim() && `Piso ${parts.floor.trim()}`, parts.apartment.trim() && `Depto. ${parts.apartment.trim()}` ].filter(Boolean).join(", ");
}
