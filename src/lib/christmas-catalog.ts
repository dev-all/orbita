import type { Artwork, Category } from "./types";
import { productSlug } from "./admin-schema";

// Proposed assortment, not a sales ranking. Specifications must be supplied by the merchant.
const groups: { category: Category; artwork: Artwork; names: string[] }[] = [
  { category: "vajilla", artwork: "plates", names: [
    "Taza con motivo navideño", "Taza con tapa para regalo", "Juego de tazas de café",
    "Tazón para desayuno", "Juego de platos playos", "Juego de platos de postre",
    "Copas para brindis", "Juego de vasos altos", "Juego de vasos bajos",
    "Jarra para la mesa", "Ensaladera para compartir", "Juego de compoteras",
  ] },
  { category: "mesa", artwork: "textile", names: [
    "Mantel con diseño navideño", "Camino de mesa navideño", "Juego de individuales",
    "Juego de posavasos", "Servilletas de tela", "Servilletas de papel navideñas",
    "Aros para servilletas", "Portaservilletas para la mesa", "Centro de mesa navideño",
    "Portavelas para la mesa", "Candelabro decorativo", "Bandeja para pan dulce",
    "Tabla para picada", "Bandeja para servir", "Fuente para bocaditos",
  ] },
  { category: "cocina", artwork: "board", names: [
    "Molde para budín", "Molde para pan dulce", "Molde para muffins",
    "Cortantes de galletitas navideñas", "Palo de amasar", "Espátulas de repostería",
    "Manga con picos de repostería", "Tazas y cucharas medidoras", "Batidor de mano",
    "Rejilla para enfriar repostería", "Placa para galletitas", "Delantal de cocina para regalo",
    "Repasadores con diseño navideño", "Guante y agarradera de cocina", "Set para servir ensalada",
  ] },
  { category: "organizacion", artwork: "jar", names: [
    "Frasco para galletitas", "Frascos para golosinas de regalo", "Caja para guardar pan dulce",
    "Lata para guardar galletitas", "Contenedores para conservar alimentos", "Organizador de condimentos",
    "Canasta para armar regalos", "Caja organizadora de adornos navideños",
  ] },
];

export const christmasDrafts = groups.flatMap((group) => group.names.map((name) => ({
  name, category: group.category, artwork: group.artwork,
}))).map((item, index) => {
  const id = `NAV-2026-${String(index + 1).padStart(3, "0")}`;
  return {
    ...item, id, slug: `${productSlug(item.name)}-navidad-2026`, sku: `${id}-01`,
    description: `Borrador de surtido: ${item.name.toLowerCase()}. Confirmar características, materiales, medidas, proveedor y precio antes de publicar.`,
  };
});
