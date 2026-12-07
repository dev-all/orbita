import { z } from "zod";
import { postalCodeSchema } from "./postal-code";
import { shippingOriginIds } from "./shipping";

// Operational limits for recording parcels, not a promise of carrier acceptance.
export const parcelSchema = z.object({
  weightGrams: z.number().int().min(1).max(99999),
  heightCm: z.number().int().min(1).max(999),
  widthCm: z.number().int().min(1).max(999),
  lengthCm: z.number().int().min(1).max(999),
}).strict();
export const shipmentPreparationSchema = z.object({
  parcelSource: z.enum(["MANUAL", "ORDER_SNAPSHOT", "CURRENT_CATALOG"]).optional(),
  shippingOriginId: z.enum(shippingOriginIds),
  postalCode: postalCodeSchema,
  postalCodeReviewed: z.literal(true, { error: "Revisá el código postal con el domicilio de entrega." }),
  parcels: z.array(parcelSchema).min(1).max(10),
  notes: z.string().trim().max(500),
  measurementsConfirmed: z.literal(true, { error: "Confirmá los datos del paquete, incluyendo el embalaje." }),
}).strict();
export type ShipmentPreparation = z.infer<typeof shipmentPreparationSchema>;
export type Parcel = z.infer<typeof parcelSchema>;
const storedPreparationSchema = shipmentPreparationSchema.extend({ preparedAt: z.iso.datetime() });
export function readShipmentPreparation(delivery: unknown) {
  if (!delivery || typeof delivery !== "object" || !("shipmentPreparation" in delivery)) return null;
  const parsed = storedPreparationSchema.safeParse(delivery.shipmentPreparation);
  return parsed.success ? parsed.data : null;
}
