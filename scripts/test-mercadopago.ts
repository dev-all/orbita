import { config } from "dotenv";
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { resolve } from "node:path";
import { resolveMercadoPagoConfig, MercadoPagoError } from "../src/lib/mercadopago";
import { newSandboxSession, runSandboxSession, sandboxScenario, sandboxSessionSchema, SandboxError, type SandboxSession } from "../src/lib/mercadopago-sandbox";

config({ path: ".env.local", quiet: true }); config({ quiet: true });
async function main() {
  const [action, ...args] = process.argv.slice(2);
  if (action !== "create" && action !== "status") throw new SandboxError("Usar create o status.");
  const scenario = sandboxScenario.parse(args.find((arg) => arg.startsWith("--scenario="))?.split("=")[1] ?? "approved");
  if (args.some((arg) => arg !== "--new" && !arg.startsWith("--scenario="))) throw new SandboxError("Argumento desconocido. Usar --scenario=approved|rejected|pending y, para otro intento, --new.");
  if (action === "status" && args.includes("--new")) throw new SandboxError("--new solo corresponde a create.");
  const paymentConfig = resolveMercadoPagoConfig(process.env);
  if (paymentConfig.environment !== "test") throw new SandboxError("La herramienta requiere MERCADOPAGO_ENV=test. No cambia el entorno automáticamente.");
  const directory = resolve(".payment-qa"); const file = resolve(directory, `${scenario}.json`);
  mkdirSync(directory, { recursive: true });
  let session: SandboxSession | undefined;
  if (existsSync(file)) session = sandboxSessionSchema.parse(JSON.parse(readFileSync(file, "utf8")));
  if (session && session.scenario !== scenario) throw new SandboxError("El archivo guardado no corresponde al escenario elegido.");
  if (session && args.includes("--new")) {
    writeFileSync(resolve(directory, `${scenario}-${session.key}.json`), JSON.stringify(session, null, 2), { mode: 0o600 });
    session = undefined;
  }
  if (!session && action === "status") throw new SandboxError("Primero creá el enlace de prueba para este escenario.");
  session ??= newSandboxSession(scenario, process.env.MERCADOPAGO_TEST_SITE_URL || "https://shop-orbita.vercel.app");
  const save = (value: SandboxSession) => {
    const temporary = `${file}.tmp`;
    writeFileSync(temporary, JSON.stringify(value, null, 2), { mode: 0o600 });
    renameSync(temporary, file);
  };
  save(session);
  const result = await runSandboxSession(paymentConfig, session, action, save);
  console.log(JSON.stringify(result, null, 2));
  console.log("Solo prueba externa: no se consultó ni modificó la base comercial. Abrir el enlace en incógnito, sin sesión de Mercado Pago, y usar tarjetas oficiales de prueba.");
}
main().catch((error: unknown) => {
  console.error(error instanceof SandboxError || error instanceof MercadoPagoError ? error.message
    : "No se pudo completar la prueba. Revisá los archivos locales y el instructivo; no se imprimen credenciales ni respuestas privadas.");
  process.exitCode = 1;
});
