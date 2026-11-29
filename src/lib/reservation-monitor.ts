import "server-only";
import type { PrismaClient } from "@/generated/prisma/client";
import { expireReservations } from "./order-service";
export function safeErrorCode(error: unknown): string {
  if (error && typeof error === "object") {
    if ("code" in error && typeof error.code === "string") return error.code.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 30);
    if ("cause" in error && error.cause) return safeErrorCode(error.cause);
    if (error instanceof Error) {
      if (/timeout|timed out/i.test(error.message)) return "CONNECTION_TIMEOUT";
      if (/connection.*(closed|terminated)|socket|ECONNRESET/i.test(error.message)) return "CONNECTION_CLOSED";
      if (/fetch failed|network|ENOTFOUND/i.test(error.message)) return "NETWORK_ERROR";
    }
  }
  return "UNCLASSIFIED";
}
export async function monitoredExpiry(db: PrismaClient, source: "worker" | "cron" | "panel") {
  const id = `reservations:${source}`;
  try {
    await db.operationHealth.upsert({ where: { id }, create: { id, lastAttemptAt: new Date() }, update: { lastAttemptAt: new Date() } });
    const expired = await expireReservations(db, 100);
    await db.operationHealth.update({ where: { id }, data: { lastSuccessAt: new Date(), errorCode: null } });
    return expired;
  } catch (error) {
    await db.operationHealth.updateMany({ where: { id }, data: { errorCode: safeErrorCode(error) } }).catch(() => {});
    throw error;
  }
}
