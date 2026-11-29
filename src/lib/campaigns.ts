import type { Artwork } from "./types";

export interface CampaignSlide {
  id: string;
  eyebrow: string;
  title: string;
  emphasis: string;
  description: string;
  buttonText: string;
  href: string;
  caption: string;
  tag: string;
  palette: "forest" | "clay" | "sage";
  scene: [Artwork, Artwork, Artwork, Artwork];
  enabled: boolean;
  position: number;
  startsAt: string | null;
  endsAt: string | null;
}

// Campaigns describe collections; they do not create discounts or alter prices.
export const homeCampaigns: CampaignSlide[] = [
  {
    id: "navidad-2026", eyebrow: "UNA NAVIDAD PARA COMPARTIR", title: "La magia está en los", emphasis: "detalles.",
    description: "Una mesa que reúne. Un regalo que acompaña. Elegí esas pequeñas cosas que hacen grande cada encuentro.",
    buttonText: "Descubrir la colección", href: "/#catalogo", caption: "Bazar y hogar · Colección 2026", tag: "Para brindar, regalar y volver a encontrarnos.",
    palette: "forest", scene: ["textile", "plates", "glass", "cutlery"], enabled: true, position: 0,
    startsAt: "2026-11-01T03:00:00.000Z", endsAt: "2026-12-26T03:00:00.000Z",
  },
  {
    id: "mesa-compartida", eyebrow: "HAY LUGAR PARA UNO MÁS", title: "Tu mesa, a tu", emphasis: "manera.",
    description: "Vajilla y vasos para las comidas de todos los días y los encuentros que querés celebrar.",
    buttonText: "Elegir vajilla y vasos", href: "/?category=vajilla#catalogo", caption: "Elegidos para compartir", tag: "Pequeños detalles que hacen sentir en casa.",
    palette: "clay", scene: ["textile", "bowl", "jug", "glass"], enabled: true, position: 1, startsAt: null, endsAt: null,
  },
  {
    id: "cocina-cotidiana", eyebrow: "LO COTIDIANO TAMBIÉN SE DISFRUTA", title: "Ideas para crear buenos", emphasis: "momentos.",
    description: "Tablas, fuentes y utensilios para preparar, servir y disfrutar tus recetas favoritas.",
    buttonText: "Explorar la cocina", href: "/?category=cocina#catalogo", caption: "Cocinar también es compartir", tag: "De tu receta favorita a una mesa compartida.",
    palette: "sage", scene: ["textile", "board", "jar", "cutlery"], enabled: true, position: 2, startsAt: null, endsAt: null,
  },
];

export function liveCampaigns(campaigns: CampaignSlide[], now = new Date()) {
  const time = now.getTime();
  return campaigns.filter((campaign) => campaign.enabled && (!campaign.startsAt || Date.parse(campaign.startsAt) <= time) && (!campaign.endsAt || time < Date.parse(campaign.endsAt)))
    .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
}
export function campaignIndex(index: number, direction: number, count: number) {
  return count > 0 ? ((index + direction) % count + count) % count : 0;
}
