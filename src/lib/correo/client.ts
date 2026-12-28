import { z } from "zod";
import { buildCorreoQuoteRequest, correoDimensionsSchema, correoQuoteInputSchema, miCorreoHosts, provinceCodeSchema, ratePriceToCents, ShippingQuoteError,
  type CorreoAgency, type CorreoQuotation, type CorreoQuoteInput, type CorreoTracking, type MiCorreoConfig, type QuoteTransport } from "./contracts";

const text = z.string().trim().max(250);
const optionalText = text.nullish();
const responseDimensions = correoDimensionsSchema.strip();
const tokenSchema = z.object({ token: z.string().min(1).max(16384).regex(/^[^\s\r\n]+$/) });
const transitDays = z.union([z.string().regex(/^\d{1,3}$/).transform(Number), z.number().int().min(0).max(999)]).nullish();
const ratesSchema = z.object({ customerId: z.string().max(50), validTo: z.iso.datetime({ offset: true }),
  dimensions: responseDimensions.optional(), erroMessage: z.string().nullish(),
  rates: z.array(z.object({ deliveredType: z.enum(["D", "S"]), productType: z.string().trim().min(1).max(40), productName: z.string().trim().min(1).max(120),
    price: z.number().finite().positive().max(9999999.99), deliveryTimeMin: transitDays, deliveryTimeMax: transitDays })).max(30),
});
const agenciesSchema = z.array(z.object({ code: z.string().min(1).max(30), name: text.min(1), status: z.string().max(30),
  services: z.object({ packageReception: z.boolean(), pickupAvailability: z.boolean() }),
  location: z.object({ address: z.object({ streetName: optionalText, streetNumber: z.union([text, z.number().int()]).nullish(), locality: optionalText, city: optionalText, postalCode: text, provinceCode: provinceCodeSchema }) }),
})).max(1000);
const trackingSchema = z.array(z.object({ trackingNumber: z.string().min(1).max(60),
  events: z.array(z.object({ event: text.min(1), date: text.min(1), branch: optionalText, status: optionalText })).max(500),
})).min(1).max(10);
export const trackingIdSchema = z.string().trim().min(6).max(60).regex(/^[A-Za-z0-9-]+$/).transform((value) => value.toUpperCase());
const invalidResponse = () => new ShippingQuoteError("RESPONSE", "Correo devolvió una respuesta que requiere revisión. Podés continuar manualmente.");

/** A fresh authorization for each operation, one deadline, and no automatic retries. */
export function createMiCorreoClient(config: MiCorreoConfig, transport: QuoteTransport, now: () => number = Date.now) {
  const host = miCorreoHosts[config.environment];
  if (!host || !config.username.trim() || !config.password.trim() || !config.customerId.trim()) throw new ShippingQuoteError("DISABLED", "La conexión con Correo está pendiente de configuración.");

  async function operation<T>(work: (send: (method: "GET" | "POST", path: string, payload?: unknown, maxBytes?: number) => Promise<unknown>) => Promise<T>): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    async function request(method: "GET" | "POST", path: string, authorization: string, payload?: unknown, maxBytes = 65536) {
      try {
        if (controller.signal.aborted) throw new Error("timeout");
        const response = await transport(host + path, { method, headers: { Authorization: authorization, "Content-Type": "application/json", Accept: "application/json" },
          body: payload === undefined ? undefined : JSON.stringify(payload), cache: "no-store", redirect: "error", signal: controller.signal });
        if (response.status === 401 || response.status === 403) throw new ShippingQuoteError("AUTH", "Correo no autorizó la consulta. Revisá la habilitación de la cuenta de envíos.");
        if (response.status === 429) throw new ShippingQuoteError("LIMIT", "Correo está recibiendo muchas consultas. Esperá un momento o cotizá manualmente.");
        if (!response.ok) throw new ShippingQuoteError("UNAVAILABLE", "No pudimos consultar Correo en este momento. Podés continuar manualmente.");
        const reader = response.body?.getReader(); if (!reader) throw invalidResponse();
        const chunks: Uint8Array[] = []; let bytes = 0;
        try {
          while (true) {
            const { done, value } = await reader.read(); if (done) break;
            bytes += value.byteLength;
            if (bytes > maxBytes) { await reader.cancel(); throw invalidResponse(); }
            if (controller.signal.aborted) { await reader.cancel(); throw new Error("timeout"); }
            chunks.push(value);
          }
        } finally { reader.releaseLock(); }
        return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
      } catch (error) {
        if (error instanceof ShippingQuoteError) throw error;
        throw new ShippingQuoteError("UNAVAILABLE", "No pudimos consultar Correo en este momento. Podés continuar manualmente.");
      }
    }
    try {
      const token = tokenSchema.safeParse(await request("POST", "/token", `Basic ${Buffer.from(`${config.username}:${config.password}`).toString("base64")}`));
      if (!token.success) throw invalidResponse();
      return await work((method, path, payload, maxBytes) => request(method, path, `Bearer ${token.data.token}`, payload, maxBytes));
    } finally { clearTimeout(timeout); }
  }

  return {
    async checkConnection() { return operation(async () => ({ authenticated: true as const, environment: config.environment, checkedAt: new Date(now()).toISOString() })); },
    async validateAccount(input: { email: string; password: string }) {
      const checked = z.object({ email: z.email().max(254), password: z.string().min(1).max(500) }).strict().safeParse(input);
      if (!checked.success) throw new ShippingQuoteError("INPUT", "Revisá los datos de la cuenta MiCorreo.");
      return operation(async (send) => {
        const result = z.object({ customerId: z.string().min(1).max(50) }).safeParse(await send("POST", "/users/validate", checked.data));
        if (!result.success) throw invalidResponse();
        return result.data;
      });
    },
    async quote(input: CorreoQuoteInput): Promise<CorreoQuotation> {
      const request = buildCorreoQuoteRequest(input, config.customerId);
      return operation(async (send) => {
        const result = ratesSchema.safeParse(await send("POST", request.mode === "grouped" ? "/rates/packages" : "/rates", request.body));
        if (!result.success || result.data.customerId !== config.customerId.trim() || result.data.erroMessage || (request.mode === "grouped" && !result.data.dimensions)) throw invalidResponse();
        const inputWeight = input.dimensions.reduce((sum, item) => sum + item.quantity * item.weight, 0);
        if (result.data.dimensions && result.data.dimensions.weight < inputWeight) throw invalidResponse();
        if (new Date(result.data.validTo).getTime() <= now()) throw new ShippingQuoteError("EXPIRED", "La cotización recibida venció. Consultá nuevamente.");
        const rates = result.data.rates.filter((rate) => rate.deliveredType === input.deliveryType).map((rate) => {
          if (rate.deliveryTimeMin != null && rate.deliveryTimeMax != null && rate.deliveryTimeMin > rate.deliveryTimeMax) throw invalidResponse();
          return { service: rate.productName, productType: rate.productType, priceCents: ratePriceToCents(rate.price),
            ...(rate.deliveryTimeMin == null ? {} : { deliveryTimeMin: rate.deliveryTimeMin }), ...(rate.deliveryTimeMax == null ? {} : { deliveryTimeMax: rate.deliveryTimeMax }) };
        });
        if (!rates.length) throw new ShippingQuoteError("RESPONSE", "Correo no ofreció una tarifa para esta modalidad. Cotizalo manualmente.");
        return { environment: config.environment, validTo: result.data.validTo, rates, mode: request.mode, deliveryType: input.deliveryType,
          ...(result.data.dimensions ? { logicalPackage: result.data.dimensions } : {}) };
      });
    },
    async agencies(provinceCode: string): Promise<CorreoAgency[]> {
      const province = provinceCodeSchema.safeParse(provinceCode);
      if (!province.success) throw new ShippingQuoteError("INPUT", "Elegí una provincia válida.");
      const query = new URLSearchParams({ customerId: config.customerId, provinceCode: province.data });
      return operation(async (send) => {
        const result = agenciesSchema.safeParse(await send("GET", `/agencies?${query}`, undefined, 524288));
        if (!result.success) throw invalidResponse();
        return result.data.filter((agency) => agency.location.address.provinceCode === province.data).map((agency) => ({
          code: agency.code, name: agency.name, address: [agency.location.address.streetName, agency.location.address.streetNumber].filter((value) => value != null && value !== "").join(" "),
          locality: agency.location.address.locality ?? agency.location.address.city ?? "", postalCode: agency.location.address.postalCode, provinceCode: province.data,
          packageReception: agency.services.packageReception, pickupAvailability: agency.services.pickupAvailability, active: agency.status === "ACTIVE",
        }));
      });
    },
    async calculatePackage(input: CorreoQuoteInput) {
      const checked = correoQuoteInputSchema.safeParse(input);
      if (!checked.success) throw new ShippingQuoteError("INPUT", "Revisá cantidades, peso y medidas antes de calcular el paquete.");
      return operation(async (send) => {
        const result = z.array(z.object({ id: z.literal(1), dimensions: responseDimensions })).length(1).safeParse(await send("POST", "/rates/calculate", { orders: [{ id: 1, dimensions: checked.data.dimensions }] }));
        if (!result.success) throw invalidResponse();
        if (result.data[0].dimensions.weight < checked.data.dimensions.reduce((sum, item) => sum + item.quantity * item.weight, 0)) throw invalidResponse();
        return { environment: config.environment, dimensions: result.data[0].dimensions };
      });
    },
    async tracking(shippingId: string): Promise<CorreoTracking[]> {
      const checked = trackingIdSchema.safeParse(shippingId);
      if (!checked.success) throw new ShippingQuoteError("INPUT", "Ingresá el identificador del envío importado en MiCorreo.");
      return operation(async (send) => {
        // The supplied manual documents GET + JSON body, not a query parameter.
        const result = trackingSchema.safeParse(await send("GET", "/shipping/tracking", { shippingId: checked.data }, 262144));
        if (!result.success || result.data.some((shipment) => shipment.trackingNumber.toUpperCase() !== checked.data)) throw invalidResponse();
        return result.data.map((shipment) => ({ trackingNumber: shipment.trackingNumber, events: shipment.events.map((event) => ({ event: event.event, date: event.date, branch: event.branch ?? "", status: event.status ?? "" })) }));
      });
    },
  };
}
