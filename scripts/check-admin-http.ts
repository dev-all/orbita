// Anonymous local smoke check. Never submits login forms or reads user cookies.
import { config } from "dotenv";
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { createServer } from "node:net";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

config({ path: ".env.local", quiet: true }); config({ quiet: true });
// Keep binding and requested origin identical: NextURL normalizes 127.0.0.1 to
// localhost, and Clerk rewrites to that normalized URL when passing auth data.
const hostname = "localhost";
const documentHeaders = { Accept: "text/html", "Sec-Fetch-Dest": "document", "Sec-Fetch-Mode": "navigate" };
const requestTimeout = 12000;
class AdminCheckError extends Error {}

async function freePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((yes, no) => { server.once("error", no); server.listen(0, hostname, yes); });
  const address = server.address();
  await new Promise<void>((yes, no) => server.close((error) => error ? no(error) : yes()));
  if (!address || typeof address === "string") throw new AdminCheckError("No se pudo reservar un puerto local.");
  return address.port;
}

async function waitForServer(base: URL, child: ChildProcess, spawnFailed: () => boolean) {
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline) {
    if (spawnFailed() || child.exitCode !== null) throw new AdminCheckError("El servidor local no pudo iniciarse. Revisá el build y su configuración.");
    try {
      const response = await fetch(new URL("/api/health", base), { redirect: "manual", signal: AbortSignal.timeout(1500) });
      const payload = await response.json();
      if (response.status === 200 && payload.status === "ok" && payload.service === "orbita") return;
    } catch {}
    await delay(150);
  }
  throw new AdminCheckError("El servidor local no respondió a la comprobación de salud dentro del plazo.");
}

async function checkSignedOut(base: URL, path: string, title: string) {
  const started = Date.now();
  // Also reproduce the original non-document request; it must render the gate.
  const response = await fetch(new URL(path, base), { headers: { Accept: "*/*" }, redirect: "manual", signal: AbortSignal.timeout(requestTimeout) });
  const body = await response.text();
  if (response.status !== 200 || !body.includes(title))
    throw new AdminCheckError(`La vista anónima ${path} no mostró la pantalla esperada.`);
  console.log(`${path}: 200, vista anónima correcta (${Date.now() - started} ms).`);
}

async function checkDocument(base: URL, frontendOrigin: string, path: string) {
  const started = Date.now();
  const response = await fetch(new URL(path, base), { headers: documentHeaders, redirect: "manual", signal: AbortSignal.timeout(requestTimeout) });
  const location = response.headers.get("location");
  await response.body?.cancel();
  if (response.status !== 307 || !location || new URL(location, base).origin !== frontendOrigin)
    throw new AdminCheckError(`La navegación ${path} no inició la verificación de Clerk esperada.`);
  console.log(`${path}: redirección de verificación de Clerk correcta (${Date.now() - started} ms).`);
}

async function checkPaymentTestApi(base: URL) {
  const origin = new URL(process.env.NEXT_PUBLIC_SITE_URL || base.origin).origin;
  for (const path of ["/admin/api/test-orders", `/admin/api/test-orders/${"a".repeat(43)}/payment`]) {
    const response = await fetch(new URL(path, base), { method: "POST", headers: { Origin: origin, Accept: "application/json" },
      redirect: "manual", signal: AbortSignal.timeout(requestTimeout) });
    const body = await response.json();
    if (response.status !== 403 || typeof body.error !== "string" || !body.error.startsWith("Ingresá"))
      throw new AdminCheckError("La API de compra de prueba no rechazó el acceso anónimo como se esperaba.");
  }
  console.log("Compra de prueba: creación y pago rechazados sin sesión administrativa (403), sin consultar pedidos ni crear pagos.");
}

async function checkAnonymousReturn(base: URL, frontendOrigin: string) {
  const allowedOrigins = new Set([base.origin, frontendOrigin]);
  const cookies = new Map<string, Map<string, string>>();
  let current = new URL("/admin/ingresar", base);
  const started = Date.now();
  for (let step = 0; step < 8; step++) {
    if (!allowedOrigins.has(current.origin)) throw new AdminCheckError("Clerk devolvió una redirección fuera del recorrido esperado.");
    const headers: Record<string, string> = { ...documentHeaders };
    const jar = cookies.get(current.origin) ?? new Map<string, string>();
    if (jar.size) headers.Cookie = [...jar.values()].join("; ");
    const response = await fetch(current, { headers, redirect: "manual", signal: AbortSignal.timeout(requestTimeout) });
    for (const cookie of response.headers.getSetCookie()) {
      const pair = cookie.split(";", 1)[0]; const separator = pair.indexOf("=");
      if (separator > 0) jar.set(pair.slice(0, separator), pair);
    }
    cookies.set(current.origin, jar);
    const location = response.headers.get("location");
    if (location) {
      if (![301, 302, 303, 307, 308].includes(response.status)) throw new AdminCheckError("Se recibió una redirección inválida durante la verificación.");
      await response.body?.cancel(); current = new URL(location, current); continue;
    }
    const body = await response.text();
    if (current.origin !== base.origin || current.pathname !== "/admin/ingresar" || response.status !== 200 || !body.includes("Acceso de administración"))
      throw new AdminCheckError("La verificación anónima no terminó en la pantalla de ingreso.");
    // The same fresh anonymous browser must still be denied order data.
    const localCookies = cookies.get(base.origin);
    const gate = await fetch(new URL("/admin/pedidos", base), { headers: { ...documentHeaders,
      ...(localCookies?.size ? { Cookie: [...localCookies.values()].join("; ") } : {}) }, redirect: "manual", signal: AbortSignal.timeout(requestTimeout) });
    const gateBody = await gate.text();
    if (gate.status !== 200 || !gateBody.includes("Acceso a pedidos")) throw new AdminCheckError("La protección de pedidos no mostró el acceso restringido esperado.");
    console.log(`Ida/vuelta anónima a Clerk: ingreso 200 y pedidos protegidos (${Date.now() - started} ms).`);
    return;
  }
  throw new AdminCheckError("Se superó el límite de redirecciones en la verificación de acceso.");
}

async function main() {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.startsWith("pk_test_") || !process.env.CLERK_SECRET_KEY?.startsWith("sk_test_"))
    throw new AdminCheckError("La comprobación local necesita las claves de una instancia Development de Clerk.");
  const frontend = Buffer.from(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY.slice(8), "base64").toString("utf8").replace(/\$$/, "");
  if (!/^[a-z0-9.-]+$/i.test(frontend)) throw new AdminCheckError("Revisá la configuración pública de Clerk localmente.");
  const frontendOrigin = new URL(`https://${frontend}`).origin;
  const entry = resolve(".next/standalone/server.js");
  if (!existsSync(entry)) throw new AdminCheckError("Falta el standalone. Ejecutá npm run build antes de esta comprobación.");
  const port = await freePort(); const base = new URL(`http://${hostname}:${port}`);
  let spawnFailed = false;
  const child = spawn(process.execPath, [entry], { env: { ...process.env, HOSTNAME: hostname, PORT: String(port) }, stdio: "ignore", windowsHide: true });
  child.on("error", () => { spawnFailed = true; });
  try {
    await waitForServer(base, child, () => spawnFailed);
    await checkSignedOut(base, "/admin/ingresar", "Acceso de administración");
    await checkSignedOut(base, "/admin/pedidos", "Acceso a pedidos");
    await checkPaymentTestApi(base);
    await checkDocument(base, frontendOrigin, "/admin/ingresar");
    await checkDocument(base, frontendOrigin, "/admin/pedidos");
    await checkAnonymousReturn(base, frontendOrigin);
    console.log("Acceso local verificado sin iniciar sesión con Google, consultar pedidos ni modificar datos comerciales.");
  } finally {
    if (child.exitCode === null && !spawnFailed) {
      const closed = new Promise<void>((yes) => child.once("exit", () => yes()));
      child.kill(); await Promise.race([closed, delay(5000)]);
    }
  }
}
main().catch((error) => {
  console.error(error instanceof AdminCheckError ? error.message
    : error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")
      ? "La comprobación agotó su plazo. Revisá el servidor local y la conectividad con Clerk."
      : "No se pudo completar la comprobación de acceso local; no se imprimen claves, cookies ni enlaces de verificación.");
  process.exitCode = 1;
});
