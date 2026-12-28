import { test } from "node:test";
import assert from "node:assert/strict";
import { adminCsv } from "../src/lib/admin-csv";
test("los reportes conservan acentos, comillas y separadores y neutralizan fórmulas de planilla", () => {
  const csv = adminCsv([["Cliente", "Importe"], ['Lucía "L"; Pérez', 123.45], ['  =HYPERLINK("https://example.test")', 0], ["+54 11", 0]]);
  assert.ok(csv.startsWith("\uFEFF"));
  assert.ok(csv.includes('"Lucía ""L""; Pérez";"123.45"'));
  assert.ok(csv.includes('"\'  =HYPERLINK('));
  assert.ok(csv.includes('"\'+54 11"'));
  assert.equal(csv.split("\r\n").length,4);
});
