import { orderDate, orderMoney, type OrderDetail } from "@/lib/order-view";

export function OrderCompletion({ order }: { order: OrderDetail }) {
  if (order.status !== "DELIVERED") return null;
  const paidAt = order.events.find((event) => event.action === "PAY")?.createdAt;
  const milestones = [
    ["Pedido creado", order.createdAt], ["Pago registrado", paidAt],
    ["Entregado al transportista", order.shippedAt], ["Recibido por el cliente", order.deliveredAt],
  ];
  return <section className="order-completion" aria-label="Resumen de cierre">
    <h3>Pedido entregado</h3><p>Recepción registrada manualmente por administración.</p>
    <dl>{milestones.map(([label, date]) => <div key={label}><dt>{label}</dt><dd>{date ? <time dateTime={date}>{orderDate(date)}</time> : "Sin fecha registrada"}</dd></div>)}
      <div><dt>Transportista</dt><dd>{order.carrier || "Sin transportista registrado"}</dd></div>
      <div><dt>Seguimiento</dt><dd>{order.trackingCode || "Sin código registrado"}</dd></div>
      <div><dt>Total del pedido</dt><dd>{orderMoney(order.totalCents)}</dd></div>
    </dl>
    {order.delivery?.deliveryConfirmation?.receivedBy && <p>Recibió: {order.delivery.deliveryConfirmation.receivedBy}</p>}
    {order.delivery?.deliveryConfirmation?.note && <p>{order.delivery.deliveryConfirmation.note}</p>}
    {order.delivery?.zeroShippingReason && <p>Envío sin importe en el pedido: {order.delivery.zeroShippingReason}</p>}
    {order.delivery?.method === "LOCAL" && /correo/i.test(order.carrier ?? "") && <p className="order-warning">El registro anterior combina reparto local con un transportista postal. Se conserva la información original; verificá la modalidad en los próximos pedidos.</p>}
  </section>;
}
