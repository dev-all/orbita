import type { OrderState } from "./order-policy";

export const salesStatuses: OrderState[] = ["PAID", "PREPARING", "SHIPPED", "DELIVERED"];
export function reportPeriod(value?: string, now = new Date()) {
  const days = value === "7" ? 7 : value === "90" ? 90 : 30;
  const today = new Date(now.getTime() - 3 * 3600000).toISOString().slice(0, 10);
  const end = new Date(new Date(`${today}T00:00:00-03:00`).getTime() + 86400000);
  const start = new Date(end.getTime() - days * 86400000);
  const previous = new Date(start.getTime() - days * 86400000);
  return { days, start, end, previous };
}
export function percentageChange(current: number, previous: number) {
  return previous > 0 ? Math.round((current - previous) / previous * 1000) / 10 : null;
}
export function dailySeries(start: Date, days: number, rows: { day: string; revenue: number; count: number }[]) {
  const byDay = new Map(rows.map((row) => [row.day, row]));
  return Array.from({ length: days }, (_, index) => {
    const day = new Date(start.getTime() + index * 86400000 - 3 * 3600000).toISOString().slice(0, 10);
    return byDay.get(day) ?? { day, revenue: 0, count: 0 };
  });
}
