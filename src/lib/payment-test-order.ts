export const paymentTestMarker = { version: 1, environment: "test", inventory: "virtual" } as const;
export function paymentTestOrdersEnabled(env: Record<string, string | undefined> = process.env) {
  return env.MERCADOPAGO_ENV === "test" && env.MERCADOPAGO_TEST_ORDERS_ENABLED === "true";
}
export function isPaymentTestOrder(order: { id: string; isDemo: boolean; deliveryAddress: unknown }) {
  if (!order.isDemo || !/^TEST-[a-f0-9-]{36}$/.test(order.id) || !order.deliveryAddress || typeof order.deliveryAddress !== "object") return false;
  const value = (order.deliveryAddress as { paymentTest?: unknown }).paymentTest;
  if (!value || typeof value !== "object") return false;
  const marker = value as Record<string, unknown>;
  return marker.version === 1 && marker.environment === "test" && marker.inventory === "virtual";
}
