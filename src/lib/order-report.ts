import type { OrderState } from "./order-policy";

// Reporting dates are calendar days in Argentina, independently of the server timezone.
export function orderDateRange(from: string, until: string, state?: OrderState) {
  const valid = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  const error = (from && !valid(from)) || (until && !valid(until)) ? "Ingresá fechas válidas."
    : from && until && from > until ? "La fecha desde debe ser anterior o igual a la fecha hasta." : null;
  const range = { ...(from && valid(from) ? { gte: new Date(`${from}T00:00:00-03:00`) } : {}),
    ...(until && valid(until) ? { lt: new Date(new Date(`${until}T00:00:00-03:00`).getTime() + 86400000) } : {}) };
  return { error, field: state === "DELIVERED" ? "deliveredAt" as const : "createdAt" as const, range };
}

export function reservationHealth(records: { id: string; lastSuccessAt: Date | null; errorCode: string | null }[], now: Date) {
  const automatic = records.filter((record) => record.id !== "reservations:panel")
    .sort((a, b) => (b.lastSuccessAt?.getTime() ?? 0) - (a.lastSuccessAt?.getTime() ?? 0));
  const latest = automatic[0];
  const tolerance = latest?.id === "reservations:worker" ? 3 * 60000 : 20 * 60000;
  return { healthy: !!latest?.lastSuccessAt && !latest.errorCode && now.getTime() - latest.lastSuccessAt.getTime() <= tolerance,
    lastSuccessAt: latest?.lastSuccessAt?.toISOString() ?? null,
    panelLastSuccessAt: records.find((record) => record.id === "reservations:panel")?.lastSuccessAt?.toISOString() ?? null };
}
