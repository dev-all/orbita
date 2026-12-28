import "server-only";
import { createMiCorreoClient } from "./client";
import { miCorreoTransport } from "./http";
import { resolveMiCorreoIntegrationConfig } from "./contracts";

/** Credentials and transport never cross a Server Component/Action boundary. */
export function miCorreoIntegrationClient() {
  return createMiCorreoClient(resolveMiCorreoIntegrationConfig(process.env), miCorreoTransport);
}
