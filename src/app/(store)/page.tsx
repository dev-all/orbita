import Link from "next/link";
import { redirect } from "next/navigation";
import { CampaignCarousel } from "@/components/campaign-carousel";
import { homeCampaigns, liveCampaigns } from "@/lib/campaigns";
import { Catalog } from "@/components/catalog";
import { Benefits } from "@/components/store-shell";
import { ProductArt } from "@/components/product-art";
import { getProducts } from "@/lib/catalog";
import { categories } from "@/lib/types";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  if (typeof params.q === "string" && params.q.trim()) {
    const query = new URLSearchParams({ q: params.q.trim().slice(0, 120) });
    for (const key of ["category", "sort", "stock"]) {
      if (typeof params[key] === "string") query.set(key, params[key]);
    }
    redirect(`/buscar?${query}`);
  }
  const products = await getProducts();
  return (
    <main id="contenido">
      <CampaignCarousel slides={liveCampaigns(homeCampaigns)} />
      <Benefits />
      <section className="container discovery">
        <div className="mini-heading">
          <h2>Tu casa, a tu manera</h2>
          <span>Encontrá lo que hace falta</span>
        </div>
        <div className="category-grid">
          {categories.map((c) => (
            <Link
              key={c.id}
              href={`/?category=${c.id}#catalogo`}
              className="category-card"
            >
              <div>
                <h3>{c.label}</h3>
                <p>{c.description}</p>
              </div>
              <ProductArt
                kind={c.artwork}
                tone={c.id === "mesa" ? "#d2dcd0" : "#e8e4dc"}
              />
            </Link>
          ))}
        </div>
      </section>
      <Catalog products={products} />
      <section className="container editorial">
        <span className="editorial-mark">ó</span>
        <div>
          <span className="eyebrow">MENOS VUELTAS. MÁS ENCUENTROS.</span>
          <h2>
            Las mejores cosas
            <br />
            se comparten.
          </h2>
        </div>
        <p>
          Estamos creando una selección de objetos para acompañar tu día a día.
          Empezamos por la mesa, donde siempre hay lugar para uno más.
          <br />
          <Link href="/ayuda">Conocé cómo será comprar en Órbita</Link>
        </p>
      </section>
    </main>
  );
}
