import Link from "next/link";
export const metadata = { title: "Cómo comprar" };
export default function Help() {
  return <main id="contenido" className="container information-page"><span className="eyebrow">COMPRÁ EN ÓRBITA</span><h1>Elegí. Reservá.<br />Coordinamos con vos.</h1>
    <p>Recorré nuestro catálogo de bazar y hogar, elegí la presentación de cada producto y agregala al carrito. Antes de confirmar revisamos los precios y la disponibilidad.</p>
    <h2>Entregas desde San Miguel</h2><p>Despachamos desde San Miguel, Buenos Aires, con reparto a domicilio y envíos nacionales. No tenemos local abierto al público. La modalidad, el costo y los plazos se confirman con vos antes del pago.</p>
    <h2>Tu solicitud y la reserva</h2><p>Al confirmar, recibirás un enlace privado para consultar el estado y el vencimiento de tu reserva. El envío queda pendiente de cotización. Si la reserva vence, consultanos para comprobar nuevamente la disponibilidad.</p>
    <h2>Disponibilidad y pagos</h2><p>Las solicitudes online reservan productos con stock propio. Para artículos bajo pedido, consultá disponibilidad y preparación. Los pagos se coordinan por Mercado Pago una vez confirmado el importe completo. El formulario de solicitud no cobra ni pide datos de tarjeta.</p>
    <h2>Tus datos</h2><p>Solicitamos nombre, teléfono y dirección para gestionar tu pedido y coordinar la entrega; el email es opcional. El comprobante privado no muestra tus datos de contacto ni domicilio. No compartas públicamente su enlace. Para consultar o solicitar la corrección de tus datos, contactá al equipo que gestiona tu pedido.</p>
    <Link className="button" href="/#catalogo">Ver productos</Link>
  </main>;
}
