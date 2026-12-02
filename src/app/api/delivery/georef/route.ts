import { allowedRequestOrigin } from "@/lib/request-origin";
import { BodyError, readRequestJson } from "@/lib/request-json";
import { georefQuerySchema, queryGeoref } from "@/lib/georef";

export const runtime = "nodejs";
// Per-instance protection; provider quotas are shared across all deployments.
let windowStart = 0;
let queries = 0;
export async function POST(request: Request) {
  const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store", ...(status === 429 ? { "Retry-After": "60" } : {}) } });
  if (!allowedRequestOrigin(request)) return reply({ error: "Solicitud no permitida." }, 403);
  try {
    const parsed = georefQuerySchema.safeParse(await readRequestJson(request, 2000));
    if (!parsed.success) return reply({ error: "Revisá la provincia, localidad y dirección." }, 400);
    if (Date.now() - windowStart > 60000) { windowStart = Date.now(); queries = 0; }
    if (++queries > 30) return reply({ error: "No podemos buscar más direcciones por el momento. Podés completarla para revisión." }, 429);
    return reply(await queryGeoref(parsed.data));
  } catch (error) {
    if (error instanceof BodyError) return reply({ error: error.message }, error.status);
    return reply({ error: "No pudimos consultar las sugerencias. Podés completar tu dirección para revisión." }, 503);
  }
}
