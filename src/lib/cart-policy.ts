export interface CartItem { variantId: string; quantity: number; unitPriceCents?: number }
export function cartReviewKey(items: CartItem[]) {
  return JSON.stringify([...new Set(items.map(({ variantId }) => variantId))].sort().map((variantId) => ({ variantId, quantity: 1 })));
}
export function cartSignature(items: CartItem[]) {
  return JSON.stringify(items.map(({ variantId, quantity }) => ({ variantId, quantity })).sort((a, b) => a.variantId.localeCompare(b.variantId)));
}
export function sanitizeCart(value: unknown): CartItem[] {
  if (!Array.isArray(value)) return [];
  const result: CartItem[] = [];
  for (const item of value.slice(0, 100)) {
    if (!item || typeof item.variantId !== "string" || !item.variantId.length || item.variantId.length > 80 || !Number.isInteger(item.quantity) || item.quantity < 1) continue;
    const previous = result.find((entry) => entry.variantId === item.variantId);
    if (previous) previous.quantity = Math.min(20, previous.quantity + item.quantity);
    else if (result.length < 40) result.push({ variantId: item.variantId, quantity: Math.min(20, item.quantity),
      ...(Number.isSafeInteger(item.unitPriceCents) && item.unitPriceCents > 0 ? { unitPriceCents: item.unitPriceCents } : {}) });
  }
  return result;
}
