import { timingSafeEqual } from "node:crypto";
import { getDb } from "@/lib/db";
import { monitoredExpiry } from "@/lib/reservation-monitor";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const response = (value: unknown, status: number) => Response.json(value, { status, headers: { "Cache-Control": "no-store" } });
  if (!secret) return response({ error: "Proceso programado sin configurar." }, 503);
  const supplied = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return response({ error: "No autorizado." }, 401);
  try { return response({ expired: await monitoredExpiry(getDb(), "cron") }, 200); }
  catch { return response({ error: "No se pudo completar la liberación." }, 503); }
}
