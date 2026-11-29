import { StoreHeader, StoreFooter, CartDrawer } from "@/components/store-shell";
export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  return <><StoreHeader />{children}<StoreFooter /><CartDrawer products={[]} /></>;
}
