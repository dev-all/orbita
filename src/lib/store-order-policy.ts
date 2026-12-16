import { z } from "zod";
import { createOrderSchema } from "./order-policy";
import { checkoutNameSchema, checkoutDniSchema, checkoutEmailSchema } from "./checkout-customer";
import { argentinaProvinces, formatDeliveryAddress, addressReviewSchema } from "./delivery-address";
import { postalCodeSchema } from "./postal-code";
export const checkoutCustomerSchema = createOrderSchema.shape.customer.extend({
  name: checkoutNameSchema, dni: checkoutDniSchema, email: checkoutEmailSchema,
});
export const accessTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export const checkoutDeliverySchema = createOrderSchema.shape.delivery.omit({ shippingConfirmed: true, method: true, shippingOriginId: true, shippingService: true }).extend({
  postalCode: z.string().trim().toUpperCase().max(8), postalCodePending: z.boolean().default(false),
  addressReview: z.preprocess((value) => value === "" || value == null ? undefined : value, addressReviewSchema.default("CUSTOMER_ENTERED")),
}).superRefine((delivery, ctx) => {
  if (delivery.postalCodePending) {
    if (delivery.postalCode) ctx.addIssue({ code: "custom", message: "Completá el código postal o dejalo pendiente para revisión.", path: ["postalCode"] });
  } else {
    const postal = postalCodeSchema.safeParse(delivery.postalCode);
    if (!postal.success) for (const issue of postal.error.issues) ctx.addIssue({ ...issue, path: ["postalCode"] });
  }
  const parts = delivery.addressParts;
  if (parts) {
    if (delivery.address !== formatDeliveryAddress(parts)) ctx.addIssue({ code: "custom", message: "Revisá la calle y la altura de entrega.", path: ["address"] });
    if (argentinaProvinces.find(([id]) => id === parts.provinceId)?.[1] !== delivery.province || (parts.localityId && !parts.localityId.startsWith(parts.provinceId)))
      ctx.addIssue({ code: "custom", message: "La provincia y la localidad no coinciden. Revisá tu selección.", path: ["addressParts", "provinceId"] });
  }
});
export const storeOrderSchema = z.object({
  requestKey: z.uuid(), accessToken: accessTokenSchema,
  customer: checkoutCustomerSchema, delivery: checkoutDeliverySchema,
  expectedSubtotalCents: z.number().int().min(1).max(999999999),
  items: createOrderSchema.shape.items.refine((items) => items.every((item) => item.quantity <= 20), "Hasta 20 unidades por variante."),
}).strict().superRefine((data, ctx) => {
  if (new Set(data.items.map((item) => item.variantId)).size !== data.items.length)
    ctx.addIssue({ code: "custom", message: "Revisá las variantes del carrito.", path: ["items"] });
});
export type StoreOrder = z.infer<typeof storeOrderSchema>;
