export class BodyError extends Error { constructor(public status: number, message: string) { super(message); } }
export async function readRequestJson(request: Request, limit = 16000): Promise<unknown> {
  if (Number(request.headers.get("content-length")) > limit) throw new BodyError(413, "La solicitud supera el tamaño permitido.");
  const reader = request.body?.getReader(); if (!reader) throw new BodyError(400, "Revisá los datos enviados.");
  const chunks: Uint8Array[] = []; let total = 0;
  try {
    while (true) { const next = await reader.read(); if (next.done) break; total += next.value.byteLength;
      if (total > limit) { await reader.cancel(); throw new BodyError(413, "La solicitud supera el tamaño permitido."); } chunks.push(next.value); }
    try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { throw new BodyError(400, "Revisá los datos enviados."); }
  } finally { reader.releaseLock(); }
}
