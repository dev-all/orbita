import type { Parcel } from "./shipment-preparation";

// Constraints of the currently implemented MiCorreo /rates contract.
export const miCorreoPackageLimits = { weightGrams: 25000, sideCm: 150 } as const;
export function miCorreoPackageNotice(parcels: Parcel[]): string | null {
  if (parcels.length !== 1) return "La consulta automática admite un bulto. Para varios bultos, cotizá el envío manualmente.";
  const parcel = parcels[0];
  if (parcel.weightGrams > miCorreoPackageLimits.weightGrams || [parcel.heightCm, parcel.widthCm, parcel.lengthCm].some((side) => side > miCorreoPackageLimits.sideCm))
    return "Estas medidas superan los límites del cotizador MiCorreo (25 kg y 150 cm por lado). Revisá que correspondan al paquete cerrado; si son correctas, coordiná otra alternativa de envío.";
  return null;
}
