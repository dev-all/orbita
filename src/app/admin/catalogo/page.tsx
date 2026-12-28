import Link from "next/link";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { isDemo } from "@/lib/catalog";
import { demoProducts } from "@/lib/catalog-data";
import { adminAccess } from "@/lib/admin-access";
import { AdminEditor } from "@/components/admin-editor";
import type { EditableProduct } from "@/lib/admin-schema";
import { editableProduct } from "@/lib/admin-products";
import { imageStorageConfigured } from "@/lib/image-storage";

export const metadata = { title: "Catálogo" };
export default async function Admin({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const text = (key: string) => typeof query[key] === "string" ? query[key].slice(0, 100) : "";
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
    <main id="contenido" className="adm-page">
      <AdminPageHeader title="Catálogo" section="Productos" description={`${products.length} productos · ${published} publicados · ${hidden} ocultos`} />
      <AdminEditor key={[text("q"), text("producto"), text("stock"), text("nuevo")].join("|")} products={products} demo={demo} uploadsEnabled={imageStorageConfigured()} initialQuery={text("q")} initialProduct={text("producto")} initialLowStock={text("stock") === "bajo"} initialCreating={text("nuevo") === "1"} />
    </main>
  );
}
