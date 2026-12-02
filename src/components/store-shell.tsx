"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Search,
  ShoppingBag,
  X,
  Minus,
  Plus,
  PackageCheck,
  Truck,
  ShieldCheck,
  CircleHelp,
} from "lucide-react";
import { useCart } from "@/lib/cart-store";
import { availableQuantity, formatMoney, reviewCart } from "@/lib/commerce";
import type { Product } from "@/lib/types";
import { useCartReview } from "./use-cart-review";
import { ProductPhoto } from "./product-photo";

export function StoreHeader() {
  const isCheckout = usePathname() === "/checkout";
  const query = useSearchParams().get("q") ?? "";
  const items = useCart((s) => s.items);
  const setOpen = useCart((s) => s.setOpen);
  const open = useCart((s) => s.open);
  const feedback = useCart((s) => s.feedback);
  const headerRef = useRef<HTMLElement>(null);
  const [headerVisible, setHeaderVisible] = useState(true);
  const [dismissedFeedback, setDismissedFeedback] = useState<number | null>(null);
  const showFeedback = !!feedback && dismissedFeedback !== feedback.sequence;
  const count = items.reduce((n, i) => n + i.quantity, 0);
  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const observer = new IntersectionObserver(([entry]) => {
      setHeaderVisible(entry.isIntersecting || entry.boundingClientRect.bottom > 0);
    });
    observer.observe(header);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!feedback) return;
    const timeout = window.setTimeout(() => setDismissedFeedback(feedback.sequence), 3200);
    return () => window.clearTimeout(timeout);
  }, [feedback]);
  return (
    <>
      <div className="announcement">
        Un encuentro, mil detalles. Encontrá algo especial para tu casa.
      </div>
      <header className="site-header" ref={headerRef}>
        <div className="container header-main">
          <Link className="brand" href="/" aria-label="Órbita, inicio">
            <span className="brand-symbol">ó</span>órbita
            <span className="brand-dot">.</span>
          </Link>
          <form action="/buscar" className="search-box" role="search">
            <Search size={19} />
            <input
              key={query}
              name="q"
              defaultValue={query}
              maxLength={120}
              aria-label="Buscar productos"
              placeholder="¿Qué estás buscando para tu casa?"
            />
            <button type="submit">Buscar</button>
          </form>
          <button
            className="cart-trigger"
            onClick={() => setOpen(true)}
            aria-label={`Abrir mi compra, ${count} artículos`}
            aria-haspopup="dialog"
          >
            <ShoppingBag size={22} />
            <span>Mi compra</span>
            <b>{count}</b>
          </button>
        </div>
        {!isCheckout && <nav className="container nav-row" aria-label="Navegación principal">
          <Link href="/#catalogo">Todos los productos</Link>
          <Link href="/?category=vajilla#catalogo">Vajilla y vasos</Link>
          <Link href="/?category=cocina#catalogo">Cocina</Link>
          <Link href="/?category=mesa#catalogo">Mesa y textiles</Link>
          <Link href="/?category=organizacion#catalogo">Organización</Link>
          <Link className="season-link" href="/#navidad">
            Especial Navidad <span>2026</span>
          </Link>
        </nav>}
      </header>
      {!headerVisible && !open && <button
        type="button"
        className="cart-trigger floating-cart-trigger"
        onClick={() => setOpen(true)}
        aria-label={`Abrir mi compra, ${count} artículos`}
        aria-haspopup="dialog"
      >
        <ShoppingBag size={22} aria-hidden="true" />
        <span>Mi compra</span><b>{count}</b>
      </button>}
      <div className={`cart-add-feedback${!headerVisible ? " cart-add-feedback--floating" : ""}`} role="status" aria-live="polite" aria-atomic="true">
        {showFeedback && !open && <span key={feedback?.sequence}>{feedback?.message}</span>}
      </div>
    </>
  );
}

export function Benefits() {
  return (
    <section className="benefits container" aria-label="Cómo comprás">
      <div>
        <Truck />
        <span>
          <strong>Desde San Miguel y CABA</strong>
          <small>Envío a cargo del comprador</small>
        </span>
      </div>
      <div>
        <ShieldCheck />
        <span>
          <strong>Mercado Pago</strong>
          <small>Pago coordinado con vos</small>
        </span>
      </div>
      <div>
        <PackageCheck />
        <span>
          <strong>Cada detalle cuenta</strong>
          <small>Disponibilidad por variante</small>
        </span>
      </div>
      <div>
        <CircleHelp />
        <span>
          <strong>Estamos para ayudarte</strong>
          <small>Atención online, sin local al público</small>
        </span>
      </div>
    </section>
  );
}

export function StoreFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div>
          <Link className="brand" href="/">
            órbita.
          </Link>
          <p>
            Cosas que elegís.
            <br />
            Momentos que compartís.
          </p>
          <small>Elegidos para acompañar tu día a día.</small>
        </div>
        <div>
          <h3>Explorá la tienda</h3>
          <Link href="/#catalogo">Todos los productos</Link>
          <Link href="/#navidad">Colección Navidad</Link>
          <Link href="/ayuda">Envíos y compras</Link>
        </div>
        <div>
          <h3>Hecho para lo cotidiano</h3>
          <p>
            Bazar, mesa y pequeños detalles.
            <br />
            Desde San Miguel y Ciudad de Buenos Aires.
          </p>
          <Link href="/admin">Vista de administración</Link>
        </div>
        <div className="footer-note">
          <strong>Comprá con atención personalizada.</strong>
          <p>
            Elegí tus productos y coordiná la entrega con nuestro equipo.
            Te informamos el costo de envío antes del pago.
          </p>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>
          © {new Date().getFullYear()} Órbita
        </span>
        <span>Argentina · Precios en pesos</span>
      </div>
    </footer>
  );
}

export function CartDrawer({ products }: { products: Product[] }) {
  const cart = useCart();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    void useCart.persist.rehydrate();
  }, []);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (cart.open && !dialog.open) dialog.showModal();
    if (!cart.open && dialog.open) dialog.close();
    if (cart.open) {
      const previous = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = previous;
      };
    }
  }, [cart.open]);
  const review = useCartReview(cart.items, products, cart.open);
  const lines = reviewCart(cart.items, review.products);
  const invalid = lines.some((line) => !!line.issue);
  const pricesChanged = lines.some((line) => line.priceChanged);
  const total = lines.reduce(
    (n, l) => n + (l.variant?.priceCents ?? 0) * l.item.quantity,
    0,
  );
  return (
    <dialog
      ref={ref}
      className="cart-dialog"
      onCancel={() => cart.setOpen(false)}
      onClose={() => cart.setOpen(false)}
      onClick={(e) => {
        if (e.target === e.currentTarget) cart.setOpen(false);
      }}
      aria-labelledby="cart-title"
    >
      <div className="cart-panel">
        <div className="drawer-header">
          <h2 id="cart-title">
            Tu compra <span>({cart.items.length})</span>
          </h2>
          <button
            className="icon-button"
            aria-label="Cerrar compra"
            onClick={() => cart.setOpen(false)}
          >
            <X />
          </button>
        </div>
        <div className="drawer-body">
          {review.checking && !review.products.length ? <p role="status">Recuperando los artículos de tu compra…</p> : !lines.length ? (
            <div className="empty-state">
              <ShoppingBag size={42} />
              <h3>Acá empieza algo lindo</h3>
              <p>Sumá tus favoritos y armá tu próxima mesa.</p>
              <button className="button" onClick={() => cart.setOpen(false)}>
                Explorar productos
              </button>
            </div>
          ) : (
            lines.map(({ item, product, variant, issue, available, priceChanged }) => (
              <div className="cart-line" key={item.variantId}>
                {product && (
                  <ProductPhoto product={product} variantId={variant?.id} />
                )}
                <div>
                  <strong>{product?.name ?? "Producto no disponible"}</strong>
                  <small>
                    {variant?.color} · {variant?.label}
                  </small>
                  <b>
                    {variant ? formatMoney(variant.priceCents * item.quantity) : "No disponible"}
                  </b>
                  {issue && <p className="cart-line-warning" role="alert">{issue}{available > 0 && item.quantity > available && <button type="button" className="text-button" onClick={() => cart.setQuantity(item.variantId, available, available)}>Ajustar a {available}</button>}</p>}
                  {priceChanged && <p className="cart-line-warning">El precio cambió desde que lo agregaste.</p>}
                  <div className="quantity">
                    <button
                      aria-label={`Quitar una unidad de ${product?.name}`}
                      disabled={item.quantity <= 1 || !variant || available < 1}
                      onClick={() =>
                        cart.setQuantity(
                          item.variantId,
                          item.quantity - 1,
                          variant ? availableQuantity(variant) : 0,
                        )
                      }
                    >
                      <Minus size={14} />
                    </button>
                    <span>{item.quantity}</span>
                    <button
                      aria-label={`Sumar una unidad de ${product?.name}`}
                      disabled={
                        !variant ||
                        item.quantity >=
                          Math.min(20, availableQuantity(variant))
                      }
                      onClick={() =>
                        cart.setQuantity(
                          item.variantId,
                          item.quantity + 1,
                          variant ? availableQuantity(variant) : 0,
                        )
                      }
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>
                <button
                  className="remove"
                  aria-label={`Eliminar ${product?.name ?? "artículo"}`}
                  onClick={() => cart.remove(item.variantId)}
                >
                  <X size={16} />
                </button>
              </div>
            ))
          )}
        </div>
        {lines.length > 0 && (
          <div className="drawer-summary">
            <div>
              <span>Subtotal</span>
              <strong>{review.checking ? "Comprobando…" : invalid ? "Revisá tu selección" : formatMoney(total)}</strong>
            </div>
            <p>Entrega y disponibilidad se revisan en el siguiente paso.</p>
            {review.checking && <p role="status">Comprobando precios y disponibilidad…</p>}
            {review.error && <p role="alert">{review.error} <button type="button" className="text-button" onClick={review.retry}>Reintentar</button></p>}
            {pricesChanged && <button type="button" className="text-button" onClick={() => cart.acceptPrices(lines.flatMap((line) => line.variant ? [{ variantId: line.variant.id, unitPriceCents: line.variant.priceCents }] : []))}>Aceptar precios actualizados</button>}
            {invalid || pricesChanged || review.checking || review.error ? <button className="button full" disabled>Revisá tu compra para continuar</button> : <Link className="button full" href="/checkout" onClick={() => cart.setOpen(false)}>Revisar mi compra</Link>}
            <small>La disponibilidad se confirma al crear el pedido.</small>
          </div>
        )}
      </div>
    </dialog>
  );
}
