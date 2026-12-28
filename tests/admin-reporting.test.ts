import { test } from "node:test";
import assert from "node:assert/strict";
import { dailySeries, percentageChange, reportPeriod, salesStatuses } from "../src/lib/admin-reporting";

test("el período comercial respeta medianoche de Argentina al cambiar de mes", () => {
  const range = reportPeriod("7", new Date("2026-03-01T01:30:00Z"));
  assert.equal(range.days, 7);
  assert.equal(range.end.toISOString(), "2026-03-01T03:00:00.000Z");
  assert.equal(range.start.toISOString(), "2026-02-22T03:00:00.000Z");
  assert.equal(range.previous.toISOString(), "2026-02-15T03:00:00.000Z");
  assert.equal(reportPeriod("invalid").days, 30);
});
test("la serie diaria completa días sin ventas sin duplicar ni desplazar importes", () => {
  const series = dailySeries(new Date("2026-11-29T03:00:00Z"), 3, [{ day: "2026-11-30", revenue: 120000, count: 2 }]);
  assert.deepEqual(series.map((row) => row.day), ["2026-11-29", "2026-11-30", "2026-12-01"]);
  assert.equal(series[0].revenue, 0);
  assert.equal(series[1].revenue, 120000);
  assert.equal(series.reduce((sum,row) => sum+row.count,0), 2);
});
test("sin período anterior no se inventa crecimiento; se excluyen estados sin venta confirmada", () => {
  assert.equal(percentageChange(100,0), null);
  assert.equal(percentageChange(125,100),25);
  assert.equal(percentageChange(0,100),-100);
  assert.equal(salesStatuses.includes("CANCELLED"),false);
  assert.equal(salesStatuses.includes("AWAITING_SHIPPING"),false);
  assert.equal(salesStatuses.includes("DELIVERED"),true);
});
