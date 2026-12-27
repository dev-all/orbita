export const shippingServices = ["CORREO_ARGENTINO", "LOCAL_COURIER", "OTHER"] as const;
export type ShippingService = typeof shippingServices[number];
export const shippingServiceLabels: Record<ShippingService, string> = {
  CORREO_ARGENTINO: "Correo Argentino", LOCAL_COURIER: "Reparto local", OTHER: "Otro transportista",
};
export function serviceMethod(service: ShippingService) { return service === "LOCAL_COURIER" ? "LOCAL" as const : "NATIONAL" as const; }
export function serviceCarrier(service?: string) {
  return service === "CORREO_ARGENTINO" ? "Correo Argentino" : service === "LOCAL_COURIER" ? "Reparto local" : null;
}
export const orderEventLabels: Record<string, string> = {
  TEST_PAYMENT_STATUS: "Estado del pago de prueba",
  CHECKOUT_STARTED: "Enlace de pago solicitado", CHECKOUT_READY: "Enlace de pago preparado",
  PAYMENT_ATTENTION: "Pago para revisar", PAYMENT_REVIEWED: "Revisión de pago resuelta",
  ORDER_CREATED: "Pedido creado", PACK: "Paquete preparado", QUOTE: "Envío confirmado", PAY: "Pago registrado",
  PREPARE: "Preparación iniciada", SHIP: "Entregado al transportista", DELIVER: "Recibido por el cliente",
  CANCEL: "Pedido cancelado", REFUND: "Devolución registrada", REOPEN: "Reserva reabierta", REASSIGN: "Stock asignado",
  RESERVATION_EXPIRED: "Reserva vencida",
};
