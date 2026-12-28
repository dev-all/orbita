import "server-only";
import { request } from "node:https";
import { miCorreoHosts, type QuoteTransport } from "./contracts";

/** Node fetch disallows GET bodies; the tracking contract explicitly requires one. */
export const miCorreoTransport: QuoteTransport = async (url, init) => {
  const target = new URL(url);
  const base = Object.values(miCorreoHosts).find((host) => url === host || url.startsWith(host + "/"));
  if (!base || target.username || target.password || target.port || target.hash) throw new Error("Unsupported Correo endpoint");
  if (init.method !== "GET" || init.body === undefined) return fetch(url, init);
  if (url !== base + "/shipping/tracking" || typeof init.body !== "string") throw new Error("Unsupported Correo request");
  const body = init.body;
  return new Promise<Response>((resolve, reject) => {
    const headers = Object.fromEntries(new Headers(init.headers));
    const req = request(target, { method: "GET", headers: { ...headers, "Content-Length": Buffer.byteLength(body) }, signal: init.signal ?? undefined }, (response) => {
      const chunks: Buffer[] = []; let bytes = 0;
      response.on("data", (chunk: Buffer) => {
        bytes += chunk.byteLength;
        if (bytes > 262144) { response.destroy(); req.destroy(); reject(new Error("Response too large")); return; }
        chunks.push(chunk);
      });
      response.on("error", reject);
      response.on("end", () => {
        try { resolve(new Response(Buffer.concat(chunks), { status: response.statusCode ?? 502, headers: { "Content-Type": "application/json" } })); }
        catch { reject(new Error("Invalid Correo response")); }
      });
    });
    req.on("error", reject); req.end(body);
  });
};
