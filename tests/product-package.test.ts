import assert from "node:assert/strict";
import test from "node:test";
import { captureProductPackage, currentProductPackage, resolveProductPackage, sameParcel, type PackageOrderLine } from "../src/lib/product-package";
import { miCorreoPackageNotice } from "../src/lib/shipping-package-policy";

const product = { id: "product", updatedAt: new Date("2026-12-07T10:00:00Z"), weightGrams: 500, heightCm: 5, widthCm: 25, depthCm: 30 };
const item: PackageOrderLine = { variantId: "variant", sku: "PACKAGE-ONE", productName: "Artículo de prueba", quantity: 1, variant: { product } };
const parcel = { weightGrams: 500, heightCm: 5, widthCm: 25, lengthCm: 30 };
test("una unidad reutiliza el paquete embalado del producto y mapea largo sin alterar los datos", () => {
  const result = currentProductPackage([item]);
  assert.deepEqual(result, { source: "CURRENT_CATALOG", parcel, sku: item.sku, productName: item.productName });
  assert.equal(product.depthCm, 30);
});
test("la copia del pedido conserva medidas originales aunque se edite el catálogo", () => {
  const snapshot = captureProductPackage([item], new Date("2026-12-07T12:00:00Z"));
  const modified = { ...item, variant: { product: { ...product, weightGrams: 800, depthCm: 40 } } };
  assert.deepEqual(resolveProductPackage({ productPackageSnapshot: snapshot }, [modified]),
    { source: "ORDER_SNAPSHOT", parcel, sku: item.sku, productName: item.productName });
  assert.equal(currentProductPackage([modified])?.parcel.weightGrams, 800);
  assert.equal(snapshot?.capturedAt, "2026-12-07T12:00:00.000Z");
});
test("pedidos anteriores usan el catálogo actual sin modificar su JSON privado", () => {
  const delivery = { postalCode: "1663", recipientDni: "30123456" };
  const before = structuredClone(delivery);
  assert.equal(resolveProductPackage(delivery, [item])?.source, "CURRENT_CATALOG");
  assert.deepEqual(delivery, before);
});
test("varias unidades, variantes o datos ausentes no se convierten en un bulto inventado", () => {
  for (const lines of [[], [{ ...item, quantity: 2 }], [item, { ...item, variantId: "two" }], [{ ...item, variant: null }]]) {
    assert.equal(captureProductPackage(lines), null);
    assert.equal(resolveProductPackage({}, lines), null);
  }
});
test("una captura inválida o ajena no se reemplaza silenciosamente por otro paquete", () => {
  const incomplete = { ...item, variant: { product: { ...product, weightGrams: 0 } } };
  const snapshot = captureProductPackage([incomplete]);
  assert.equal(snapshot?.parcel, null);
  assert.equal(resolveProductPackage({ productPackageSnapshot: snapshot }, [item]), null);
  for (const value of [null, {}, { ...captureProductPackage([item]), variantId: "another" }, { ...captureProductPackage([item]), sku: "another" }])
    assert.equal(resolveProductPackage({ productPackageSnapshot: value }, [item]), null);
});
test("el ejemplo de 140 por 200 se conserva pero advierte su límite para MiCorreo", () => {
  const example = { ...item, variant: { product: { ...product, widthCm: 140, depthCm: 200 } } };
  const proposal = currentProductPackage([example]); assert.ok(proposal);
  assert.equal(proposal.parcel.lengthCm, 200);
  assert.match(miCorreoPackageNotice([proposal.parcel])!, /150 cm/);
  assert.equal(miCorreoPackageNotice([parcel]), null);
  assert.match(miCorreoPackageNotice([parcel, parcel])!, /varios bultos/);
  assert.match(miCorreoPackageNotice([{ ...parcel, weightGrams: 25001 }])!, /25 kg/);
});
test("comparación del paquete detecta alteraciones en cualquier peso o lado", () => {
  assert.equal(sameParcel(parcel, { ...parcel }), true);
  for (const key of ["weightGrams", "heightCm", "widthCm", "lengthCm"] as const)
    assert.equal(sameParcel(parcel, { ...parcel, [key]: parcel[key] + 1 }), false);
});
