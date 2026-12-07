import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ShipmentFields } from "../src/components/shipment-fields";
import { AdminPackageFields } from "../src/components/admin-package-fields";
import { OrderCompletion } from "../src/components/order-completion";
import { DispatchFields, ZeroShippingFields } from "../src/components/order-shipping-fields";
import { useFormFeedback } from "../src/components/form-feedback";
import type { OrderDetail } from "../src/lib/order-view";
import type { ProductPackageSuggestion } from "../src/lib/product-package";

const proposal: ProductPackageSuggestion = { source: "CURRENT_CATALOG", sku: "PACKAGE-ONE", productName: "Artículo de prueba",
  parcel: { weightGrams: 500, heightCm: 5, widthCm: 25, lengthCm: 30 } };
const base: OrderDetail = { id: "test", number: "TEST-ORDER", status: "AWAITING_SHIPPING", customerName: "Prueba",
  createdAt: "2026-12-07T12:00:00Z", reservationExpiresAt: null, reservationStatus: "ACTIVE", refundPending: false,
  isDemo: true, version: 1, managed: true, shippingQuoted: false, channel: "WEB", customerPhone: "", customerEmail: null,
  notes: null, subtotalCents: 10000, shippingCents: 0, totalCents: 10000, carrier: null, trackingCode: null,
  delivery: { postalCode: "1663" }, items: [{ id: "line", sku: proposal.sku, productName: proposal.productName, color: "Prueba",
    variantLabel: "Una unidad", quantity: 1, unitPriceCents: 10000, leadDays: 2 }], payments: [], events: [] };
function Form({ order }: { order: OrderDetail }) {
  const feedback = useFormFeedback();
  return createElement(ShipmentFields, { order, feedback, markDirty: () => {}, onRefreshingChange: () => {},
    refreshPackage: async () => ({ ok: true as const, suggestion: proposal }) });
}
function input(html: string, name: string) { return html.match(new RegExp(`<input[^>]*name="${name}"[^>]*>`))?.[0] ?? ""; }
test("una unidad muestra los campos precargados y su procedencia", () => {
  const html = renderToStaticMarkup(createElement(Form, { order: { ...base, packageSuggestion: proposal } }));
  assert.match(input(html, "parcel-0-weightGrams"), /value="500"/);
  assert.match(input(html, "parcel-0-lengthCm"), /value="30"/);
  assert.match(input(html, "parcelSource"), /CURRENT_CATALOG/);
  assert.match(input(html, "measurementsConfirmed"), /checked/);
  assert.ok(html.includes("paquete cargado en el producto"));
});
test("una preparación ya guardada conserva las medidas ajustadas por el operador", () => {
  const html = renderToStaticMarkup(createElement(Form, { order: { ...base, packageSuggestion: proposal,
    shipmentPreparation: { shippingOriginId: "san-miguel", postalCode: "1663", postalCodeReviewed: true,
      parcels: [{ ...proposal.parcel, weightGrams: 750, lengthCm: 40 }], notes: "Con protección adicional", measurementsConfirmed: true,
      parcelSource: "MANUAL", preparedAt: "2026-12-07T12:00:00Z" } } }));
  assert.match(input(html, "parcel-0-weightGrams"), /value="750"/);
  assert.match(input(html, "parcel-0-lengthCm"), /value="40"/);
  assert.match(input(html, "parcelSource"), /MANUAL/);
});
test("un paquete fuera de límites se precarga con aviso y requiere aceptación explícita", () => {
  const html = renderToStaticMarkup(createElement(Form, { order: { ...base,
    packageSuggestion: { ...proposal, parcel: { ...proposal.parcel, widthCm: 140, lengthCm: 200 } } } }));
  assert.match(input(html, "parcel-0-lengthCm"), /value="200"/);
  assert.ok(html.includes("150 cm por lado"));
  assert.doesNotMatch(input(html, "measurementsConfirmed"), /checked/);
});
test("varias unidades sin propuesta conservan el armado manual", () => {
  const html = renderToStaticMarkup(createElement(Form, { order: { ...base, items: [{ ...base.items[0], quantity: 2 }] } }));
  assert.match(input(html, "parcel-0-weightGrams"), /value=""/);
  assert.ok(!html.includes("Actualizar desde el producto"));
});
function ProductFields() {
  const feedback = useFormFeedback();
  return createElement(AdminPackageFields, { initial: { weightGrams: 500, widthCm: 140, heightCm: 5, depthCm: 200 }, disabled: false, feedback });
}
test("el editor del catálogo distingue las medidas del paquete y avisa antes de cotizar", () => {
  const html = renderToStaticMarkup(createElement(ProductFields));
  assert.ok(html.includes("Largo del paquete")); assert.ok(html.includes("150 cm por lado"));
  assert.match(input(html, "depthCm"), /value="200"/);
});
test("el cierre muestra las fechas de recepción y despacho y distingue la confirmación manual", () => {
  const html = renderToStaticMarkup(createElement(OrderCompletion, { order: { ...base, status: "DELIVERED",
    shippedAt: "2026-12-07T16:00:00Z", deliveredAt: "2026-12-07T17:00:00Z", carrier: "Correo Argentino", trackingCode: "TEST-123" } }));
  assert.ok(html.includes('dateTime="2026-12-07T17:00:00Z"'));
  assert.ok(html.includes("manualmente")); assert.ok(html.includes("Sin fecha registrada"));
  assert.ok(html.includes("Correo Argentino")); assert.ok(html.includes("TEST-123"));
  assert.equal(renderToStaticMarkup(createElement(OrderCompletion, { order: base })), "");
});
function ShippingChecks() {
  const feedback = useFormFeedback();
  return createElement("div", null, createElement(DispatchFields, { order: { ...base, delivery: { method: "NATIONAL", shippingService: "CORREO_ARGENTINO" } }, feedback }), createElement(ZeroShippingFields, { feedback }));
}
test("despacho postal identifica al transportista y costo cero requiere confirmación sin premarcar", () => {
  const html = renderToStaticMarkup(createElement(ShippingChecks));
  assert.match(input(html, "carrier"), /readOnly/); assert.match(input(html, "carrier"), /Correo Argentino/);
  assert.match(input(html, "trackingCode"), /required/);
  assert.doesNotMatch(input(html, "handedToCarrier"), /checked/);
  assert.doesNotMatch(input(html, "zeroShippingConfirmed"), /checked/);
  assert.match(input(html, "zeroShippingReason"), /required/);
});
