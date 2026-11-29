"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Package, ClipboardList } from "lucide-react";
export function AdminNav() {
  const path = usePathname();
  if (path.startsWith("/admin/ingresar")) return null;
  return <nav className="container admin-navigation" aria-label="Administración">
    <Link href="/admin" aria-current={path === "/admin" ? "page" : undefined}><Package size={18} aria-hidden="true" />Catálogo</Link>
    <Link href="/admin/pedidos" aria-current={path.startsWith("/admin/pedidos") ? "page" : undefined}><ClipboardList size={18} aria-hidden="true" />Pedidos</Link>
  </nav>;
}
