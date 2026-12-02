import { z } from "zod";

export const postalCodeSchema = z.string().trim().toUpperCase().regex(/^(?:\d{4}|[A-Z]\d{4}[A-Z]{3})$/, "Ingresá 4 números o el CPA completo, por ejemplo B1663ABC.");
export const postalCodeLookupUrl = "https://www.correoargentino.com.ar/formularios/cpa";
