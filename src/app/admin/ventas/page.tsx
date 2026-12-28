import { adminAccess } from "@/lib/admin-access";
import { isDemo } from "@/lib/catalog";
import { getAdminDashboard } from "@/lib/admin-dashboard";
import { AdminOverview } from "@/components/admin/admin-overview";
import { AdminAccessMessage } from "@/components/admin/admin-access-message";
export const metadata = { title: "Ventas" };
export default async function Sales({ searchParams }: { searchParams: Promise<{ periodo?: string }> }) {
  if (!isDemo() && (await adminAccess()).status !== "allowed") return <AdminAccessMessage />;
  return <AdminOverview sales data={await getAdminDashboard((await searchParams).periodo)} />;
}
