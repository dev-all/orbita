import type { Metadata } from "next";
import { Catalog } from "@/components/catalog";
import { getProducts } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Buscar productos | Órbita",
  robots: { index: false, follow: true },
};

export default async function SearchPage() {
  const products = await getProducts();
  return (
    <main id="contenido">
      <Catalog products={products} searchResults />
    </main>
  );
}
