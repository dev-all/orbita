import { z } from "zod";
import { shippingOriginIds } from "./shipping";
import { checkoutDniSchema } from "./checkout-customer";
import { addressPartsSchema, addressReviewSchema } from "./delivery-address";
import { postalCodeSchema } from "./postal-code";
import { shipmentPreparationSchema } from "./shipment-preparation";

export const orderStatuses = ["AWAITING_SHIPPING", "PENDING", "PAID", "PREPARING", "SHIPPED", "DELIVERED", "CANCELLED", "REVIEW", "EXPIRED"] as const;
export type OrderState = typeof orderStatuses[number];
export const orderLabels: Record<OrderState, string> = {
  AWAITING_SHIPPING: "Envío a cotizar",
  PENDING: "Pendiente de pago", PAID: "Pago registrado", PREPARING: "En preparación", SHIPPED: "Despachado",
  DELIVERED: "Entregado", CANCELLED: "Cancelado", REVIEW: "Requiere revisión", EXPIRED: "Reserva vencida",
};
const money = z.number().int().min(0).max(999999999);
const phone = z.string().trim().regex(/^[+\d ()-]{10,25}$/, "Revisá el teléfono del cliente.")
  .transform((value) => value.replace(/\D/g, ""))
  .refine((value) => value.length >= 10 && value.length <= 15, "Ingresá entre 10 y 15 dígitos, con código de país.");
export const createOrderSchema = z.object({
  requestKey: z.uuid(),
  isDemo: z.boolean().default(false),
  customer: z.object({ name: z.string().trim().min(3).max(120), phone,
    dni: checkoutDniSchema.optional(),
    email: z.union([z.email().max(254), z.literal("")]).nullable().transform((value) => value?.toLowerCase() || null) }).strict(),
  delivery: z.object({ method: z.enum(["LOCAL", "NATIONAL"]),
    shippingOriginId: z.enum(shippingOriginIds).optional(),
    addressParts: addressPartsSchema.optional(), addressReview: addressReviewSchema.optional(),
    postalCode: postalCodeSchema,
    address: z.string().trim().min(5).max(250), city: z.string().trim().min(2).max(100),
    province: z.string().trim().min(2).max(100), shippingConfirmed: z.literal(true, { error: "Confirmá el costo de entrega acordado con el cliente." }),
  }).strict(),
  shippingCents: money,
  expectedSubtotalCents: money,
  reservationMinutes: z.number().int().min(15).max(1440),
  notes: z.string().trim().max(1000),
  items: z.array(z.object({ variantId: z.string().min(1).max(80), quantity: z.number().int().min(1).max(100) }).strict()).min(1).max(40),
}).strict().superRefine((value, ctx) => {
  if (new Set(value.items.map((item) => item.variantId)).size !== value.items.length)
    ctx.addIssue({ code: "custom", message: "Cada variante debe aparecer una sola vez.", path: ["items"] });
});
export type CreateOrder = z.infer<typeof createOrderSchema>;

const commandBase = { orderId: z.string().min(1).max(100), version: z.number().int().min(0), requestKey: z.uuid() };
const reference = z.string().trim().min(6).max(80).regex(/^[A-Za-z0-9._:-]+$/, "Revisá la referencia de la operación.");
export const orderCommandSchema = z.discriminatedUnion("action", [
  z.object({ ...commandBase, action: z.literal("PACK"), preparation: shipmentPreparationSchema }).strict(),
  z.object({ ...commandBase, action: z.literal("REOPEN"), confirmed: z.literal(true, { error: "Confirmá que el cliente quiere retomar la solicitud." }) }).strict(),
  z.object({ ...commandBase, action: z.literal("QUOTE"), shippingCents: money,
    method: z.enum(["LOCAL", "NATIONAL"]), shippingOriginId: z.enum(shippingOriginIds),
    postalCode: postalCodeSchema, postalCodeReviewed: z.literal(true, { error: "Revisá el código postal con el domicilio antes de confirmar el envío." }),
    confirmed: z.literal(true, { error: "Confirmá la modalidad y el costo de envío con el cliente." }) }).strict(),
  z.object({ ...commandBase, action: z.literal("PAY"), reference, amountCents: money,
    verified: z.literal(true, { error: "Confirmá que verificaste la acreditación en Mercado Pago." }) }).strict(),
  z.object({ ...commandBase, action: z.literal("REFUND"), reference, amountCents: money,
    verified: z.literal(true, { error: "Confirmá que verificaste la devolución en Mercado Pago." }) }).strict(),
  z.object({ ...commandBase, action: z.literal("CANCEL"), note: z.string().trim().min(5).max(500) }).strict(),
  z.object({ ...commandBase, action: z.literal("SHIP"), carrier: z.string().trim().min(2).max(80), trackingCode: z.string().trim().max(100) }).strict(),
  z.object({ ...commandBase, action: z.enum(["PREPARE", "DELIVER", "REASSIGN"]) }).strict(),
]);
export type OrderCommand = z.infer<typeof orderCommandSchema>;
export function reservationExpired(expiresAt: Date | null, now = new Date()) {
  return !!expiresAt && expiresAt.getTime() <= now.getTime();
}
export function mayTransition(state: OrderState, action: OrderCommand["action"]) {
  if (action === "PACK") return state === "AWAITING_SHIPPING";
  if (action === "REOPEN") return state === "EXPIRED";
  if (action === "QUOTE") return state === "AWAITING_SHIPPING";
  if (action === "PAY") return ["PENDING", "EXPIRED", "CANCELLED"].includes(state);
  if (action === "CANCEL") return ["AWAITING_SHIPPING", "PENDING", "PAID", "PREPARING", "REVIEW"].includes(state);
  if (action === "PREPARE") return state === "PAID";
  if (action === "SHIP") return state === "PREPARING";
  if (action === "DELIVER") return state === "SHIPPED";
  if (action === "REASSIGN") return state === "REVIEW";
  return state === "CANCELLED";
}
