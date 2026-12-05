import "server-only";
import { resolveMiCorreoConfig } from "./micorreo";

export function miCorreoConfig(isDemo: boolean) {
  return resolveMiCorreoConfig(process.env, isDemo);
}
