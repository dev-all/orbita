import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AdminComplements } from "../src/components/admin-complements";
import type { EditableProduct } from "../src/lib/admin-schema";

const products = [{ id: "other", name: "Fuente para servir", active: true, variants: [{ sku: "FUENTE-01" }] }] as EditableProduct[];

test("editor de complementos renderiza datos anteriores sin selección ni modo", () => {
  const html = renderToStaticMarkup(createElement(AdminComplements, {
    productId: "main", products, disabled: false, onChange: () => {},
  }));
  assert.match(html, /Automáticamente por categoría/);
  assert.match(html, /value="AUTO" selected=""/);
});

test("selección manual indefinida o nula se muestra vacía y permite elegir complementos", () => {
  for (const selected of [undefined, null, []]) {
    const html = renderToStaticMarkup(createElement(AdminComplements, {
      productId: "main", products, mode: "MANUAL", selected, disabled: false, onChange: () => {},
    }));
    assert.match(html, /0 de 4 seleccionados/);
    assert.match(html, /Fuente para servir/);
  }
});

test("selección existente se conserva al renderizar el editor", () => {
  const html = renderToStaticMarkup(createElement(AdminComplements, {
    productId: "main", products, mode: "MANUAL", selected: ["other"], disabled: false, onChange: () => {},
  }));
  assert.match(html, /1 de 4 seleccionados/);
  assert.match(html, /Quitar Fuente para servir/);
});
