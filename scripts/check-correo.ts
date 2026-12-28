import { config } from "dotenv";
import { miCorreoConfigurationStatus, ShippingQuoteError } from "../src/lib/correo/contracts";
import { miCorreoIntegrationClient } from "../src/lib/correo/server";
config({ path: ".env.local", quiet: true });

async function main() {
  if (process.argv.slice(2).some((arg) => arg !== "--connect")) throw new Error("arguments");
  console.log(JSON.stringify(miCorreoConfigurationStatus(process.env),null,2));
  if (process.argv.includes("--connect")) {
    const result = await miCorreoIntegrationClient().checkConnection();
    console.log(JSON.stringify(result,null,2));
    console.log("Autenticación comprobada. La cuenta, la sucursal, la cobertura y las tarifas requieren homologación adicional.");
  } else console.log("Diagnóstico local: sin llamadas a Correo, sin base de datos y sin cambios. Para probar el acceso de forma explícita: npm run shipping:check -- --connect");
}
main().catch((error: unknown) => {
  console.error(error instanceof ShippingQuoteError ? `${error.code}: ${error.message}` : "No se pudo completar el diagnóstico. Revisá la configuración y los argumentos.");
  process.exitCode = 1;
});
