"use client";
import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Plus, SlidersHorizontal, X, Search } from "lucide-react";
import { categories, type Product } from "@/lib/types";
import { availableQuantity, defaultVariant, productPrice, formatMoney } from "@/lib/commerce";
import { useCart } from "@/lib/cart-store";
import { ProductPhoto } from "./product-photo";

export function ProductCard({ product }: { product: Product }) {
  const variant = defaultVariant(product);
  const add = useCart((s) => s.add);
  const available = product.variants.some((option) => availableQuantity(option) > 0);
  const multiple = product.variants.length > 1;
  return (
    <article className="product-card">
      <div className="product-image">
        <Link
          className="product-image-link"
          href={`/productos/${product.slug}`}
          aria-label={`Ver ${product.name}`}
        >
          <ProductPhoto product={product} />
        </Link>
        {product.badge && (
          <span className={`product-badge ${product.featured ? "accent" : ""}`}>
            {product.badge}
          </span>
        )}
        {multiple ? <Link className="quick-add" href={`/productos/${product.slug}`} aria-label={`Elegir presentación de ${product.name}`}><Plus size={19} aria-hidden="true" /></Link> : <button
          className="quick-add" aria-label={`Agregar ${product.name} al carrito`} disabled={!available}
          onClick={() => add(variant.id, availableQuantity(variant), variant.priceCents, product)}><Plus size={19} aria-hidden="true" /></button>}
      </div>
      <div className="product-meta">
        <span>{categories.find((c) => c.id === product.category)?.label}</span>
        <span className={available ? "stock-indicator" : "muted"}>
          {available
            ? variant.sourcing === "ON_REQUEST"
              ? "Bajo pedido"
              : "Disponible"
            : "Sin stock"}
        </span>
      </div>
      <h3>
        <Link href={`/productos/${product.slug}`}>{product.name}</Link>
      </h3>
      <p>{variant.label}</p>
      <div className="product-price">
        {multiple && new Set(product.variants.map((option) => option.priceCents)).size > 1 && <small>Desde </small>}{formatMoney(productPrice(product))}
        <small>ARS</small>
      </div>
      <div className="color-options" aria-label="Opciones de color">
        <small className="product-color-names">{[...new Set(product.variants.map((option) => option.color))].join(" · ")}</small>
        <small>{product.variants.length} {product.variants.length === 1 ? "variante" : "variantes"}</small>
      </div>
    </article>
  );
}

export function Catalog({ products, searchResults = false }: { products: Product[]; searchResults?: boolean }) {
  const params = useSearchParams();
  const query = params.get("q") ?? "";
  const category = categories.some((item) => item.id === params.get("category")) ? params.get("category")! : "all";
  const sort = params.get("sort") ?? "featured";
  const onlyStock = params.get("stock") === "1";
  const [filters, setFilters] = useState(false);
  function changeFilters(values: Record<string, string>) {
    const url = new URL(window.location.href);
    for (const [name, value] of Object.entries(values)) {
      if (!value || value === "all" || value === "featured") url.searchParams.delete(name);
      else url.searchParams.set(name, value);
    }
    url.hash = "catalogo";
    window.history.replaceState(null, "", url);
  }
  const setQuery = (value: string) => changeFilters({ q: value });
  const setCategory = (value: string) => changeFilters({ category: value });
  const setOnlyStock = (value: boolean) => changeFilters({ stock: value ? "1" : "" });
  const setSort = (value: string) => changeFilters({ sort: value });
  const normalized = query.trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  const visible = products
    .filter(
      (p) =>
        (category === "all" || p.category === category) &&
        p.name
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
          .includes(normalized) &&
        (!onlyStock || p.variants.some((v) => availableQuantity(v) > 0)),
    )
    .sort((a, b) =>
      sort === "asc"
        ? productPrice(a) - productPrice(b)
        : sort === "desc"
          ? productPrice(b) - productPrice(a)
          : sort === "name"
            ? a.name.localeCompare(b.name, "es")
            : Number(b.featured) - Number(a.featured),
    );
  return (
    <section className="container catalog-section" id="catalogo">
      <div className="section-title">
        <div>
          <span className="eyebrow">{searchResults ? "ENCONTRÁ TU PRÓXIMO FAVORITO" : "ELEGIDOS PARA TU CASA"}</span>
          {searchResults ? <h1>{query.trim() ? `Resultados para “${query.trim()}”` : "Todos los productos"}</h1> : <h2>Pequeñas cosas. Grandes momentos.</h2>}
          <p>{searchResults ? "Explorá los productos y ajustá los filtros para encontrar lo que buscás." : "Lo cotidiano también merece algo especial."}</p>
        </div>
        <span className="catalog-count">
          {searchResults ? `${visible.length} ${visible.length === 1 ? "producto encontrado" : "productos encontrados"}` : `${products.length} productos para descubrir`}
        </span>
      </div>
      <div className="catalog-toolbar">
        <div className="category-tabs" role="group" aria-label="Categorías">
          <button
            className={category === "all" ? "active" : ""}
            aria-pressed={category === "all"}
            onClick={() => setCategory("all")}
          >
            Todo el bazar
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              className={category === c.id ? "active" : ""}
              aria-pressed={category === c.id}
              onClick={() => setCategory(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>
        <button
          className={`filter-toggle ${filters ? "selected" : ""}`}
          onClick={() => setFilters(!filters)}
          aria-expanded={filters}
        >
          <SlidersHorizontal size={17} />
          Filtros
        </button>
      </div>
      {filters && (
        <div className="filter-panel">
          <label className="inline-search">
            <Search size={18} />
            <input
              placeholder="Buscar en el catálogo"
              aria-label="Buscar en el catálogo"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <label className="check-label">
            <input
              type="checkbox"
              checked={onlyStock}
              onChange={(e) => setOnlyStock(e.target.checked)}
            />
            Solo disponibles para comprar
          </label>
          <button
            className="text-button"
            onClick={() => {
              changeFilters({ q: "", category: "", stock: "", sort: "" });
            }}
          >
            Limpiar filtros
          </button>
        </div>
      )}
      <div className="results-row">
        <span role="status" aria-live="polite" aria-atomic="true">
          {visible.length} {visible.length === 1 ? "resultado" : "resultados"}{" "}
          {query && (
            <button className="query-chip" aria-label="Quitar búsqueda" onClick={() => setQuery("")}>
              {query}
              <X size={12} />
            </button>
          )}
        </span>
        <label>
          Ordenar por{" "}
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Ordenar productos"
          >
            <option value="featured">Nuestros favoritos</option>
            <option value="asc">Menor precio</option>
            <option value="desc">Mayor precio</option>
            <option value="name">Nombre</option>
          </select>
        </label>
      </div>
      {visible.length ? (
        <div className="product-grid">
          {visible.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <Search size={36} />
          <h3>No encontramos esos productos</h3>
          <p>Probá otra búsqueda o elegí una categoría diferente.</p>
          <button
            className="button"
            onClick={() => {
              changeFilters({ q: "", category: "", stock: "", sort: "" });
            }}
          >
            Ver todo el catálogo
          </button>
        </div>
      )}
      <div className="catalog-end">
        <span>Elegí con calma. Encontrá tu próximo favorito.</span>
        <a href="#catalogo">Volver al inicio del catálogo</a>
      </div>
    </section>
  );
}
