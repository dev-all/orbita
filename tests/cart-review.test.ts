import { test } from "node:test";
import assert from "node:assert/strict";
import { cartReviewKey } from "../src/lib/cart-policy";
import { reviewCart } from "../src/lib/commerce";
import { demoProducts } from "../src/lib/catalog-data";

test("cantidades, orden y precios aceptados no reinician la consulta de productos", () => {
  const first = [{ variantId: "a", quantity: 1, unitPriceCents: 100 }, { variantId: "b", quantity: 2 }];
  assert.equal(cartReviewKey(first), cartReviewKey([{ variantId: "b", quantity: 4 }, { variantId: "a", quantity: 3, unitPriceCents: 200 }]));
  assert.notEqual(cartReviewKey(first), cartReviewKey([{ variantId: "a", quantity: 1 }]));
  assert.equal(cartReviewKey([]), "[]");
});

test("cambiar cantidades sigue comprobando stock y cambios de precio", () => {
  const product = demoProducts[0];
  const variant = product.variants[0];
  const records = [{ ...product, variants: [{ ...variant, stock: 2, sourcing: "STOCK" as const, priceCents: 200 }] }];
  const [line] = reviewCart([{ variantId: variant.id, quantity: 3, unitPriceCents: 100 }], records);
  assert.equal(line.available, 2);
  assert.ok(line.issue);
  assert.equal(line.priceChanged, true);
  assert.equal(reviewCart([{ variantId: variant.id, quantity: 1 }], [])[0].variant, undefined);
});
