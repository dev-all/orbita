export type DeliveryLocality = { id: string; name: string; department: string; censusId: string | null };
const normalize = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").trim().replace(/\s+/g, " ").toLocaleLowerCase("es-AR");

// A partial match must never silently route a buyer to another locality.
export function exactDeliveryLocality(query: string, localities: DeliveryLocality[]) {
  const matches = localities.filter((item) => normalize(item.name) === normalize(query) && /^\d{8}$/.test(item.censusId ?? ""));
  return new Set(matches.map((item) => item.censusId)).size === 1 ? matches[0] : undefined;
}
export function canSuggestDeliveryAddress(values: { provinceId: string; city: string; streetName: string; streetNumber: string }) {
  return !!values.provinceId && values.city.trim().length >= 3 && values.streetName.trim().length >= 2 && /^\d{1,6}$/.test(values.streetNumber.trim());
}
