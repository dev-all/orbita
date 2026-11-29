import { notFound } from "next/navigation";
import { getDb } from "@/lib/db";
import { storeOrderReceipt } from "@/lib/store-order-service";
import { StoreOrderReceipt } from "@/components/store-order-receipt";
export const metadata = { title: "Estado de tu pedido", robots: { index: false, follow: false }, referrer: "no-referrer" as const };
export default async function ReceiptPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params; const order = await storeOrderReceipt(getDb(), token);
  if (!order) notFound();
  return <StoreOrderReceipt initial={order} token={token} />;
}
