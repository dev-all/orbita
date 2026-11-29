import { z } from "zod";
import { readRequestJson, BodyError } from "@/lib/request-json";
import { getProducts } from "@/lib/catalog";
const schema = z.object({ items: z.array(z.object({ variantId: z.string().min(1).max(80), quantity: z.number().int().min(1).max(20) }).strict()).max(40) }).strict();
export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  try {
    const value = await readRequestJson(request, 12000);
    const parsed = schema.safeParse(value);
    if (!parsed.success) return Response.json({ error: "Revisá las cantidades del carrito." }, { status: 400, headers });
    const ids = new Set(parsed.data.items.map((item) => item.variantId));
    const products = ids.size ? await getProducts([...ids]) : [];
    return Response.json({ products }, { headers });
  } catch (error) { if (error instanceof BodyError) return Response.json({ error: error.message }, { status: error.status, headers }); return Response.json({ error: "No pudimos revisar la disponibilidad. Intentá nuevamente." }, { status: 503, headers }); }
}
