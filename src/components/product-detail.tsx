"use client";
import { useState } from "react";
import { ShoppingBag, Truck, Package, ShieldCheck, Video, ArrowUpRight, ChevronDown } from "lucide-react";
import { ProductGallery } from "./product-gallery";
import { normalizeInstagramUrl } from "@/lib/media";
import type { Product } from "@/lib/types";
import { availableQuantity, defaultVariant, formatMoney } from "@/lib/commerce";
import { useCart } from "@/lib/cart-store";
import { ShippingInformation } from "./shipping-information";

export function ProductDetail({ product }: { product: Product }) {
  const [selected, setSelected] = useState(defaultVariant(product).id);
  const variant = product.variants.find((v) => v.id === selected) ?? defaultVariant(product);
  const add = useCart((s) => s.add);
  const available = availableQuantity(variant);
  const instagramUrl = product.instagramUrl ? normalizeInstagramUrl(product.instagramUrl) : null;
  return (
    <>
    <div className="detail-grid">
      <ProductGallery key={variant.id} product={product} variantId={variant.id} />
      <div className="detail-copy">
        <span className="eyebrow">COLECCIÓN BAZAR Y HOGAR</span>
        <h1>{product.name}</h1>
        <p className="detail-subtitle">{variant.label}</p>
        <div className="detail-price">
          {formatMoney(variant.priceCents)}
          <span>ARS</span>
        </div>
        <p>{product.description}</p>
        {instagramUrl && <a className="instagram-product-link" href={instagramUrl} target="_blank" rel="noopener noreferrer">
          <Video size={20} aria-hidden="true" /><span>Ver video en Instagram</span><ArrowUpRight size={17} aria-hidden="true" />
        </a>}
        <fieldset className="variant-picker">
          <legend>
            Elegí una opción: <strong>{variant.color} · {variant.label}</strong>
          </legend>
          {product.variants.map((v) => (
            <button
              key={v.id}
              className={variant.id === v.id ? "selected" : ""}
              onClick={() => setSelected(v.id)}
              aria-pressed={variant.id === v.id}
            >
              <strong>{v.color}</strong><small>{v.label}</small>
            </button>
          ))}
        </fieldset>
        <div className={`availability ${available ? "" : "unavailable"}`}>
          <Package size={18} />
          {available
            ? variant.sourcing === "ON_REQUEST"
              ? `Bajo pedido · Preparación estimada: ${variant.leadDays} días hábiles`
              : `Stock: ${available} disponibles · Preparación: ${variant.leadDays} días hábiles`
            : "Variante sin stock"}
        </div>
        <button
          className="button full"
          disabled={!available}
          onClick={() => add(variant.id, available, variant.priceCents, product)}
        >
          <ShoppingBag size={19} />
          {available ? "Agregar al carrito" : "Sin disponibilidad"}
        </button>
        <div className="detail-reassurance">
          <div>
            <Truck size={18} />
            <span>Envío a domicilio. Organizamos el despacho según tu pedido.</span>
          </div>
          <div>
            <ShieldCheck size={18} />
            <span>Confirmamos el envío con vos antes del pago.</span>
          </div>
        </div>
        <small className="sku">Código de producto: {variant.sku}</small>
      </div>
    </div>
    <section className="product-confidence" aria-labelledby="product-confidence-title">
      <div className="product-confidence-heading">
        <span className="eyebrow">ANTES DE ELEGIR</span>
        <h2 id="product-confidence-title">Los detalles que te ayudan a decidir</h2>
        <p>Revisá tu opción y cómo llega a tu casa.</p>
      </div>
      <div className="product-confidence-grid">
        <div className="product-choice-summary">
          <Package size={24} aria-hidden="true" />
          <h3>Tu elección, en detalle</h3>
          <p>{product.name}</p>
          <dl>
            <div><dt>Color</dt><dd>{variant.color}</dd></div>
            <div><dt>Presentación y medidas</dt><dd>{variant.label}</dd></div>
            <div><dt>Disponibilidad</dt><dd>{!available ? "Sin disponibilidad" : variant.sourcing === "ON_REQUEST" ? "Bajo pedido" : "En stock"}</dd></div>
            {available > 0 && <div><dt>Preparación estimada</dt><dd>{variant.leadDays} {variant.leadDays === 1 ? "día hábil" : "días hábiles"}</dd></div>}
          </dl>
          <p className="product-choice-note">La información corresponde a la opción que seleccionaste arriba.</p>
        </div>
        <div className="product-questions">
          <h3>Para comprar con tranquilidad</h3>
          <details>
            <summary>¿Qué opción voy a recibir?<ChevronDown size={18} aria-hidden="true" /></summary>
            <p>La opción seleccionada de {product.name}: {variant.color} · {variant.label}. Si buscás otro color o presentación, podés cambiarlo arriba antes de agregar al carrito.</p>
          </details>
          <details>
            <summary>¿Cuándo se prepara mi pedido?<ChevronDown size={18} aria-hidden="true" /></summary>
            <p>{!available ? "Esta opción no está disponible por el momento. Podés revisar las otras variantes arriba." : `La preparación estimada para esta opción es de ${variant.leadDays} ${variant.leadDays === 1 ? "día hábil" : "días hábiles"}.${variant.sourcing === "ON_REQUEST" ? " Es un producto bajo pedido, con disponibilidad confirmada con el proveedor." : " Tenemos disponibilidad en stock."} Este plazo es de preparación; el tiempo de transporte se confirma por separado.`}</p>
          </details>
          <details>
            <summary>¿Cómo sé cuánto cuesta el envío?<ChevronDown size={18} aria-hidden="true" /></summary>
            <p>El envío está a cargo del comprador. Nuestro equipo organiza el despacho desde San Miguel o Ciudad de Buenos Aires y te confirma la modalidad y el costo según tu destino y el paquete antes de coordinar el pago.</p>
          </details>
          <details>
            <summary>¿Tengo que pagar al hacer la solicitud?<ChevronDown size={18} aria-hidden="true" /></summary>
            <p>No. Primero agregás tus productos al carrito y creás la solicitud. En ese paso no se cobra ni se solicitan datos de tarjeta. Después confirmamos con vos el envío y coordinamos el pago.</p>
          </details>
        </div>
      </div>
      <ShippingInformation compact />
      <div className="product-decision-action">
        <div><strong>{product.name}</strong><span>{variant.color} · {variant.label}</span></div>
        <div className="product-decision-buy">
          <span>{formatMoney(variant.priceCents)} <small>ARS</small></span>
          <button className="button" disabled={!available} onClick={() => add(variant.id, available, variant.priceCents)}>
            <ShoppingBag size={19} aria-hidden="true" />{available ? "Agregar al carrito" : "Sin disponibilidad"}
          </button>
        </div>
      </div>
    </section>
    </>
  );
}
