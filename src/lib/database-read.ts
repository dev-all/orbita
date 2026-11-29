const connectionCodes = new Set(["P1001", "P1002", "P1017", "P2024", "ETIMEDOUT", "ECONNRESET", "ECONNREFUSED", "EPIPE", "EAI_AGAIN", "EHOSTUNREACH", "ENETUNREACH", "ENETDOWN", "57P01", "57P02", "57P03", "08000", "08001", "08003", "08006"]);
export function isTransientConnectionError(error: unknown): boolean {
  const queue: unknown[] = [error]; const seen = new Set<unknown>();
  for (let n = 0; queue.length && n < 12; n++) {
    const current = queue.shift();
    if (!current || typeof current !== "object" || seen.has(current)) continue;
    seen.add(current);
    const code = "code" in current && typeof current.code === "string" ? current.code : "";
    if (["P1000", "P2002", "P2028", "28P01", "42P01"].includes(code)) return false;
    if (connectionCodes.has(code)) return true;
    const message = "message" in current && typeof current.message === "string" ? current.message : "";
    if (/connection (?:terminated (?:due to connection timeout|unexpectedly)|ended unexpectedly)|timeout exceeded when trying to connect|connect ETIMEDOUT/i.test(message)) return true;
    if ("cause" in current) queue.push(current.cause);
    if (current instanceof AggregateError) queue.push(...current.errors);
  }
  return false;
}
export class DatabaseUnavailable extends Error {
  constructor() { super("No pudimos consultar los productos en este momento. Volvé a intentarlo en unos instantes."); this.name = "DatabaseUnavailable"; }
}
// Only pass side-effect-free reads. Never wrap transactions, writes or payments.
export async function readWithConnectionRetry<T>(read: () => Promise<T>, options: { wait?: () => Promise<void>; onRetry?: () => void } = {}): Promise<T> {
  try { return await read(); }
  catch (error) {
    if (!isTransientConnectionError(error)) throw error;
    if (options.onRetry) options.onRetry();
    else console.warn("Consulta de catálogo: conexión interrumpida; único reintento programado.");
    await (options.wait ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 300))))();
    try { return await read(); }
    catch (second) {
      if (!isTransientConnectionError(second)) throw second;
      console.warn("Consulta de catálogo: conexión no disponible después del reintento.");
      throw new DatabaseUnavailable();
    }
  }
}
