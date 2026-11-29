import Link from "next/link";
import { ClerkProvider } from "@clerk/nextjs";
import { authConfigured } from "@/lib/admin-policy";
import { AdminNav } from "@/components/admin-nav";
export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const panel = <><header className="admin-shell-header container"><Link href="/admin" className="admin-shell-brand">órbita <span>Administración</span></Link><Link href="/">Ver tienda ↗</Link></header><AdminNav />{children}</>;
  return authConfigured() ? (
    <ClerkProvider>{panel}</ClerkProvider>
  ) : (
    panel
  );
}
