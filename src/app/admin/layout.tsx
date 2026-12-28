import { ClerkProvider, UserButton } from "@clerk/nextjs";
import { authConfigured } from "@/lib/admin-policy";
import { adminAccess } from "@/lib/admin-access";
import { AdminShell } from "@/components/admin/admin-shell";
import "./admin.css";
import "./correo.css";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const access = await adminAccess();
  const allowed = access.status === "allowed";
  const panel = <AdminShell canSearch={allowed && process.env.CATALOG_SOURCE === "database"} account={allowed ? <UserButton /> : undefined}>{children}</AdminShell>;
  return authConfigured() ? (
    <ClerkProvider>{panel}</ClerkProvider>
  ) : (
    panel
  );
}
