import "server-only";
import { createHash } from "node:crypto";
import type { PrismaClient } from "@/generated/prisma/client";
import { createManagedOrder, OrderError } from "./order-service";
import { type StoreOrder, accessTokenSchema } from "./store-order-policy";
import { initialReservationMinutes } from "./reservation-config";
import { onlinePaymentsEnabled } from "./mercadopago-config";
import { mercadoPagoPayerEmail } from "./mercadopago";
export const accessHash = (value: string) => createHash("sha256").update(value).digest("hex");
export async function createStoreOrder(db: PrismaClient, data: StoreOrder) {
  return createManagedOrder(db, { requestKey: data.requestKey, isDemo: false,
    customer: data.customer, delivery: { ...data.delivery, shippingConfirmed: true },
    shippingCents: 0, expectedSubtotalCents: data.expectedSubtotalCents, reservationMinutes: initialReservationMinutes(),
    notes: "Solicitud desde la tienda. El envío debe cotizarse y confirmarse con el cliente.", items: data.items,
  }, "SYSTEM:WEB_CHECKOUT", new Date(), { channel: "WEB", tokenHash: accessHash(data.accessToken) });
}
export async function storeOrderReceipt(db: PrismaClient, token: string) {
  if (!accessTokenSchema.safeParse(token).success) return null;
  const order = await db.order.findUnique({ where: { publicTokenHash: accessHash(token) }, select: {
    number: true, status: true, shippingQuoted: true, subtotalCents: true, shippingCents: true, totalCents: true,
    reservationExpiresAt: true, reservationStatus: true, carrier: true, trackingCode: true,
    deliveryAddress: true, customerEmail: true, payments: { where: { status: { in: ["APPROVED", "REFUNDED"] } }, select: { status: true } },
    items: { select: { productName: true, color: true, variantLabel: true, quantity: true, unitPriceCents: true } },
  } });
  if (!order) return null;
  const { deliveryAddress, payments, customerEmail, ...publicOrder } = order;
  const attention = (deliveryAddress as { mercadoPagoAttention?: { active?: boolean } } | null)?.mercadoPagoAttention;
  return { ...publicOrder, reservationExpiresAt: order.reservationExpiresAt?.toISOString() ?? null,
    canPayOnline: onlinePaymentsEnabled() && !!mercadoPagoPayerEmail(customerEmail) && order.status === "PENDING" && order.shippingQuoted && order.reservationStatus === "ACTIVE" &&
      !attention?.active && payments.length === 0 && !!order.reservationExpiresAt && order.reservationExpiresAt.getTime() > Date.now() + 120000 };
}
export type StoreReceipt = NonNullable<Awaited<ReturnType<typeof storeOrderReceipt>>>;
export async function limitCheckout(db: PrismaClient, key: string, now = new Date(), maximum = 5) {
  const cutoff = new Date(now.getTime() - 15 * 60000);
  const result = await db.$queryRaw<{ attempts: number }[]>`
    INSERT INTO "CheckoutThrottle" (id, "windowStart", attempts) VALUES (${accessHash(key)}, ${now}, 1)
    ON CONFLICT (id) DO UPDATE SET attempts = CASE WHEN "CheckoutThrottle"."windowStart" <= ${cutoff} THEN 1 ELSE "CheckoutThrottle".attempts + 1 END,
      "windowStart" = CASE WHEN "CheckoutThrottle"."windowStart" <= ${cutoff} THEN ${now} ELSE "CheckoutThrottle"."windowStart" END
    RETURNING attempts`;
  if (result[0].attempts > maximum) throw new OrderError("Alcanzaste el límite de solicitudes. Esperá unos minutos antes de volver a intentarlo.");
  await db.checkoutThrottle.deleteMany({ where: { windowStart: { lt: new Date(now.getTime() - 86400000) } } });
}
