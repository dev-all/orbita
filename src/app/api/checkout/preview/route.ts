export async function POST() {
  return Response.json({ error: "La entrega se cotiza con el equipo de la tienda antes del pago." }, { status: 410, headers: { "Cache-Control": "no-store" } });
}
