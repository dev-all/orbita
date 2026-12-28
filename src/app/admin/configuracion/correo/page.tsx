import { adminAccess } from "@/lib/admin-access";
import { isDemo } from "@/lib/catalog";
import { miCorreoConfigurationStatus } from "@/lib/correo/contracts";
import { AdminAccessMessage } from "@/components/admin/admin-access-message";
import { CorreoIntegration } from "@/components/correo/correo-integration";

export const metadata = { title: "Correo Argentino" };
export default async function CorreoIntegrationPage() {
  if (!isDemo() && (await adminAccess()).status !== "allowed") return <AdminAccessMessage/>;
  return <CorreoIntegration status={miCorreoConfigurationStatus(process.env)}/>;
}
