import type { Parcel } from "./shipment-preparation";

// MiCorreo manual supplied by the owner, 2026-05-18, page 8.
export const miCorreoPackageLimits = { weightGrams: 50000, sideCm: 200, sumCm: 300 } as const;
export function miCorreoPackageNotice(parcels: Parcel[]): string | null {
  if (parcels.length !== 1) return "La consulta automática admite un bulto. Para varios bultos, cotizá el envío manualmente.";
  const parcel = parcels[0];
  const sides = [parcel.heightCm, parcel.widthCm, parcel.lengthCm];
  if (parcel.weightGrams > miCorreoPackageLimits.weightGrams || sides.some((side) => side > miCorreoPackageLimits.sideCm) || sides.reduce((sum, side) => sum + side, 0) > miCorreoPackageLimits.sumCm)
    return "Estas medidas superan los límites del cotizador MiCorreo (50 kg, 200 cm por lado y 300 cm sumando los lados). Revisá que correspondan al paquete cerrado; si son correctas, coordiná otra alternativa de envío.";
  return null;
}
