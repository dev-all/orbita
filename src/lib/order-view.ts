import type { OrderState } from "./order-policy";
import type { readShipmentPreparation } from "./shipment-preparation";
import type { ProductPackageSuggestion } from "./product-package";
export interface OrderSummary {
  id: string; number: string; status: OrderState; customerName: string; totalCents: number;
  createdAt: string; shippedAt?: string | null; deliveredAt?: string | null; reservationExpiresAt: string | null; reservationStatus: string;
  refundPending: boolean; isDemo: boolean; version: number; managed: boolean; paymentTest?: boolean;
  shippingQuoted: boolean; channel: string;
}
export interface OrderDetail extends OrderSummary {
  shipmentPreparation?: ReturnType<typeof readShipmentPreparation>;
  packageSuggestion?: ProductPackageSuggestion | null;
  customerPhone: string; customerEmail: string | null; notes: string | null;
  subtotalCents: number; shippingCents: number; carrier: string | null; trackingCode: string | null;
  delivery: { mercadoPagoAttention?: { active: boolean; message: string }; method?: string; shippingService?: string; zeroShippingReason?: string; deliveryConfirmation?: { receivedBy: string; note: string }; postalCode?: string; postalCodePending?: boolean; postalCodeReviewed?: boolean; address?: string; city?: string; province?: string; shippingOriginId?: string; recipientDni?: string; addressReview?: "CUSTOMER_ENTERED" | "CUSTOMER_CONFIRMED" | "MANUAL_REVIEW" } | null;
  items: { id: string; productName: string; sku: string; color: string; variantLabel: string | null; quantity: number; unitPriceCents: number; leadDays: number }[];
  payments: { provider: string; reference: string; status: string; amountCents: number }[];
  events: { id: string; action: string; toStatus: OrderState; note: string; createdAt: string; system: boolean }[];
}
export interface OrderVariantOption {
  id: string; name: string; sku: string; color: string; label: string; priceCents: number; available: number; isDemo: boolean;
}
export const orderMoney = (cents: number) => new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(cents / 100);
export const orderDate = (value: string) => new Intl.DateTimeFormat("es-AR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Buenos_Aires" }).format(new Date(value));
export function orderWhatsappMessage(order: OrderDetail) {
  const greeting = `Hola ${order.customerName}, te contactamos de Órbita por tu pedido ${order.number}. `;
  if (order.status === "DELIVERED") return greeting + "Esperamos que disfrutes tu compra. ¿Cómo fue tu experiencia con la entrega?";
  if (order.status === "SHIPPED") return greeting + "Tu pedido está en camino. Podemos ayudarte con el seguimiento de la entrega.";
  if (order.status === "PAID" || order.status === "PREPARING") return greeting + "Estamos preparando tu compra y coordinaremos la entrega con vos.";
  return greeting + (order.shippingQuoted ? `El total acordado es ${orderMoney(order.totalCents)}. Coordinamos el pago y la entrega con vos.` : "Queremos coordinar la entrega y confirmar el costo de envío con vos.");
}
