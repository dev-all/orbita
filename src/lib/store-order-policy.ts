import { z } from "zod";
import { createOrderSchema } from "./order-policy";
export const accessTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export const storeOrderSchema = z.object({
  requestKey: z.uuid(), accessToken: accessTokenSchema,
  customer: createOrderSchema.shape.customer,
  delivery: createOrderSchema.shape.delivery.omit({ shippingConfirmed: true }),
  expectedSubtotalCents: z.number().int().min(1).max(999999999),
  items: createOrderSchema.shape.items.refine((items) => items.every((item) => item.quantity <= 20), "Hasta 20 unidades por variante."),
}).strict().superRefine((data, ctx) => {
  if (new Set(data.items.map((item) => item.variantId)).size !== data.items.length)
    ctx.addIssue({ code: "custom", message: "Revisá las variantes del carrito.", path: ["items"] });
});
export type StoreOrder = z.infer<typeof storeOrderSchema>;
