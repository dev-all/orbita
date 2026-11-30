export const shippingOriginIds = ["san-miguel", "caba-retiro"] as const;
export type ShippingOriginId = typeof shippingOriginIds[number];

export const shippingOrigins: { id: ShippingOriginId; name: string; postalCode: string; postalLabel: string; location: string }[] = [
  { id: "san-miguel", name: "San Miguel", postalCode: "1663", postalLabel: "B1663", location: "Correo Argentino · Sucursal San Miguel" },
  { id: "caba-retiro", name: "Ciudad de Buenos Aires", postalCode: "1104", postalLabel: "C1104", location: "Correo Argentino · Av. Antártida Argentina 1100" },
];

export function shippingOriginName(id: string | undefined) {
  return shippingOrigins.find((origin) => origin.id === id)?.name ?? "A confirmar";
}
