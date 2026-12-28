import "server-only";
import { getDb } from "./db";
import { dailySeries, percentageChange, reportPeriod, salesStatuses } from "./admin-reporting";
import { isDemo } from "./catalog";

export async function getAdminDashboard(period?: string) {
  const range = reportPeriod(period);
  const empty = { days: range.days, revenue: 0, count: 0, average: 0, change: null as number | null,
    awaiting: 0, preparing: 0, shipped: 0, delivered: 0, review: 0, refunds: 0,
    products: 0, visible: 0, lowStock: 0,
    daily: dailySeries(range.start, range.days, []),
    channels: [] as { channel: string; revenue: number; count: number }[],
    recent: [] as { id: string; number: string; customer: string; status: string; total: number; createdAt: string; channel: string }[],
    movements: [] as { id: string; number: string; customer: string; total: number; createdAt: string; channel: string }[],
    popular: [] as { name: string; quantity: number }[],
  };
  if (isDemo()) return { ...empty, demo: true };
  const db = getDb();
  const paid = { isDemo: false, status: { in: salesStatuses }, payments: { some: { status: "APPROVED" as const } } };
  const where = { ...paid, createdAt: { gte: range.start, lt: range.end } };
  const [sales, previous, grouped, products, visible, low, channels, recent, popular, daily] = await Promise.all([
    db.order.aggregate({ where, _sum: { totalCents: true }, _count: true }),
    db.order.aggregate({ where: { ...paid, createdAt: { gte: range.previous, lt: range.start } }, _sum: { totalCents: true } }),
    db.order.groupBy({ by: ["status"], where: { isDemo: false }, _count: true }),
    db.product.count(), db.product.count({ where: { active: true } }),
    db.$queryRaw<{ count: bigint }[]>`SELECT COUNT(*) AS count FROM "Variant" v JOIN "Product" p ON p.id = v."productId" WHERE v.active = true AND p.active = true AND v.sourcing = 'STOCK' AND (v.stock - v.reserved) <= 5`,
    db.order.groupBy({ by: ["channel"], where, _sum: { totalCents: true }, _count: true }),
    db.order.findMany({ where: { isDemo: false }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 6, select: { id: true, number: true, customerName: true, status: true, totalCents: true, createdAt: true, channel: true } }),
    db.orderItem.groupBy({ by: ["productName"], where: { order: where }, _sum: { quantity: true }, orderBy: { _sum: { quantity: "desc" } }, take: 5 }),
    db.$queryRaw<{ day: string; revenue: bigint; count: bigint }[]>`SELECT to_char(o."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD') AS day, SUM(o."totalCents")::bigint AS revenue, COUNT(*) AS count FROM "Order" o WHERE o."isDemo" = false AND o.status IN ('PAID', 'PREPARING', 'SHIPPED', 'DELIVERED') AND o."createdAt" >= ${range.start} AND o."createdAt" < ${range.end} AND EXISTS (SELECT 1 FROM "Payment" p WHERE p."orderId" = o.id AND p.status = 'APPROVED') GROUP BY day ORDER BY day`,
  ]);
  const [refunds, review, movements] = await Promise.all([
    db.order.count({ where: { isDemo: false, refundPending: true } }),
    db.order.count({ where: { isDemo: false, OR: [{ status: "REVIEW" }, { refundPending: true }] } }),
    db.order.findMany({ where, take: 100, orderBy: [{ createdAt: "desc" }, { id: "desc" }], select: { id: true, number: true, customerName: true, totalCents: true, createdAt: true, channel: true } }),
  ]);
  const status = Object.fromEntries(grouped.map((row) => [row.status, row._count]));
  const revenue = sales._sum.totalCents ?? 0;
  return { demo: false, days: range.days, revenue, count: sales._count, average: sales._count ? Math.round(revenue / sales._count) : 0,
    change: percentageChange(revenue, previous._sum.totalCents ?? 0),
    awaiting: (status.AWAITING_SHIPPING ?? 0) + (status.PENDING ?? 0), preparing: (status.PAID ?? 0) + (status.PREPARING ?? 0), shipped: status.SHIPPED ?? 0, delivered: status.DELIVERED ?? 0, review, refunds,
    products, visible, lowStock: Number(low[0]?.count ?? 0),
    channels: channels.map((row) => ({ channel: row.channel, revenue: row._sum.totalCents ?? 0, count: row._count })),
    recent: recent.map((order) => ({ id: order.id, number: order.number, customer: order.customerName ?? "Cliente", status: order.status, total: order.totalCents, createdAt: order.createdAt.toISOString(), channel: order.channel })),
    movements: movements.map((order) => ({ id: order.id, number: order.number, customer: order.customerName ?? "Cliente", total: order.totalCents, createdAt: order.createdAt.toISOString(), channel: order.channel })),
    popular: popular.map((row) => ({ name: row.productName, quantity: row._sum.quantity ?? 0 })),
    daily: dailySeries(range.start, range.days, daily.map((row) => ({ day: row.day, revenue: Number(row.revenue), count: Number(row.count) }))),
  };
}
export type AdminDashboardData = Awaited<ReturnType<typeof getAdminDashboard>>;
