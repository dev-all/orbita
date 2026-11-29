import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { isDemo } from "@/lib/catalog";
import { demoProducts } from "@/lib/catalog-data";
import { adminAccess } from "@/lib/admin-access";
import { AdminEditor } from "@/components/admin-editor";
import type { EditableProduct } from "@/lib/admin-schema";
import { editableProduct } from "@/lib/admin-products";
import { imageStorageConfigured } from "@/lib/image-storage";

export const metadata = { title: "Administración" };
export default async function Admin() {
  const demo = isDemo();
  let products: EditableProduct[];
  if (demo) {
    products = demoProducts.map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      description: p.description,
      category: p.category,
      active: true,
      featured: p.featured,
      isDemo: true,
      weightGrams: p.weightGrams, widthCm: p.widthCm, heightCm: p.heightCm, depthCm: p.depthCm,
      images: [],
      imageLibrary: [],
      instagramUrl: null,
      relatedMode: p.relatedMode ?? "AUTO",
      relatedProductIds: p.relatedProductIds ?? [],
      version: "2026-11-23T00:00:00.000Z",
      reserved: {},
      variants: p.variants.map(
        ({
          id,
          sku,
          color,
          label,
          priceCents,
          stock,
          sourcing,
          supplierConfirmed,
          supplierAvailable,
          leadDays,
        }) => ({
          id,
          sku,
          active: true,
          color,
          label,
          priceCents,
          stock,
          sourcing,
          supplierConfirmed,
          supplierAvailable,
          leadDays,
        }),
      ),
    }));
  } else {
    const access = await adminAccess();
    if (access.status !== "allowed")
      return (
        <main id="contenido" className="container information-page">
          <h1>Administración protegida</h1>
          <p>
            {access.status === "unconfigured"
              ? "El acceso al panel todavía no está disponible. Contactá al responsable de la tienda."
              : access.status === "signed-out"
                ? "Ingresá con tu cuenta de administrador."
                : "Tu cuenta no tiene acceso a este panel. Solicitá autorización al responsable de la tienda."}
          </p>
          <Link className="button" href="/admin/ingresar">
            Acceso administrativo
          </Link>
        </main>
      );
    const { getDb } = await import("@/lib/db");
    const records = await getDb().product.findMany({
      include: {
        variants: { orderBy: { sku: "asc" } },
        images: { orderBy: [{ published: "desc" }, { position: "asc" }, { createdAt: "asc" }] },
      },
      orderBy: { name: "asc" },
    });
    products = records.map(editableProduct);
  }
  const published = products.filter((product) => product.active).length;
  const hidden = products.length - published;
  return (
    <main id="contenido" className="container admin-page">
      <div className="section-title">
        <div>
          <span className="eyebrow">PANEL DE PRODUCTOS</span>
          <h1>Tu catálogo, en orden.</h1>
          <p>
            {products.length} {products.length === 1 ? "producto" : "productos"} ·{" "}
            {demo
              ? "Edición local"
              : `${published} ${published === 1 ? "publicado" : "publicados"} · ${hidden} ${hidden === 1 ? "oculto" : "ocultos"}`}
          </p>
        </div>
        {!demo && <UserButton />}
      </div>
      <div className="callout">
        <p>
          {demo
            ? "Probá los formularios y guardá borradores en este navegador. Los cambios de prueba no se publican en la tienda."
            : "Actualizá fotos, precios y existencias. Publicá los productos cuando estén listos para vender."}
        </p>
      </div>
      <AdminEditor products={products} demo={demo} uploadsEnabled={imageStorageConfigured()} />
    </main>
  );
}
