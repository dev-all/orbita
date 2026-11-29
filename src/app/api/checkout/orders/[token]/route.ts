import { getDb } from "@/lib/db";
import { storeOrderReceipt } from "@/lib/store-order-service";
export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const order = await storeOrderReceipt(getDb(), token);
  return Response.json(order ? { order } : { error: "No encontramos la solicitud." }, { status: order ? 200 : 404, headers: { "Cache-Control": "private, no-store" } });
}
