import { NextResponse } from "next/server";
import { adminAccess } from "@/lib/admin-access";
import { getDb } from "@/lib/db";
export async function GET(request: Request) {
  if ((await adminAccess()).status !== "allowed") return NextResponse.json({ message: "Acceso restringido." }, { status: 401 });
  const q = new URL(request.url).searchParams.get("q")?.trim().slice(0,80) ?? "";
  const headers = { "Cache-Control": "private, no-store" };
  if (q.length < 2 || process.env.CATALOG_SOURCE !== "database") return NextResponse.json({ results: [] }, { headers });
  try {
    const db = getDb();
    const [products, orders] = await Promise.all([
      db.product.findMany({ where: { OR: [{ name: { contains: q, mode: "insensitive" } }, { variants: { some: { sku: { contains: q, mode: "insensitive" } } } }] }, take: 5, select: { id: true, name: true, active: true }, orderBy: { name: "asc" } }),
      db.order.findMany({ where: { isDemo: false, OR: [{ number: { contains: q, mode: "insensitive" } }, { customerName: { contains: q, mode: "insensitive" } }] }, take: 5, select: { id: true, number: true, customerName: true }, orderBy: { createdAt: "desc" } }),
    ]);
    return NextResponse.json({ results: [
      ...products.map((product) => ({ href: `/admin/catalogo?producto=${encodeURIComponent(product.id)}`, title: product.name, description: `Producto · ${product.active ? "Publicado" : "Oculto"}` })),
      ...orders.map((order) => ({ href: `/admin/pedidos?pedido=${encodeURIComponent(order.id)}`, title: order.number, description: order.customerName ?? "Pedido de tienda" })),
    ] }, { headers });
  } catch { return NextResponse.json({ message: "No se pudo completar la búsqueda." }, { status: 503, headers }); }
}
