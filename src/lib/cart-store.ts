"use client";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { sanitizeCart, type CartItem } from "./cart-policy";
import type { Product } from "./types";
interface CartState {
  items: CartItem[];
  open: boolean;
  previews: Product[];
  feedback: { sequence: number; message: string } | null;
  add: (variantId: string, max: number, unitPriceCents?: number, product?: Product) => void;
  acceptPrices: (prices: { variantId: string; unitPriceCents: number }[]) => void;
  setQuantity: (variantId: string, quantity: number, max: number) => void;
  remove: (variantId: string) => void;
  setOpen: (open: boolean) => void;
  clear: () => void;
}
export const useCart = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      open: false,
      previews: [],
      feedback: null,
      add: (variantId, max, unitPriceCents, product) =>
        set((state) => {
          const feedback = (message: string) => ({ sequence: (state.feedback?.sequence ?? 0) + 1, message });
          if (!Number.isFinite(max) || max < 1) return { feedback: feedback("Esta opción ya no tiene disponibilidad.") };
          const existing = state.items.find((i) => i.variantId === variantId);
          if (!existing && state.items.length >= 40) return { feedback: feedback("Tu compra admite hasta 40 productos diferentes.") };
          if (existing && existing.quantity >= Math.min(max, 20)) return { feedback: feedback("Ya agregaste la cantidad máxima disponible de esta opción.") };
          return {
            previews: product ? [...state.previews.filter((p) => p.id !== product.id), product].slice(-40) : state.previews,
            feedback: feedback("Producto agregado a tu compra"),
            items: existing
              ? state.items.map((i) =>
                  i.variantId === variantId
                    ? { ...i, quantity: Math.min(i.quantity + 1, max, 20) }
                    : i,
                )
              : [...state.items, { variantId, quantity: 1, unitPriceCents }],
          };
        }),
      setQuantity: (variantId, quantity, max) =>
        set((state) => ({
          items: state.items.map((i) =>
            i.variantId === variantId
              ? { ...i, quantity: Math.max(1, Math.min(Number.isFinite(quantity) ? Math.floor(quantity) : 1, Math.max(1, max), 20)) }
              : i,
          ),
        })),
      acceptPrices: (prices) => set((state) => ({ items: state.items.map((item) => {
        const price = prices.find((entry) => entry.variantId === item.variantId);
        return price ? { ...item, unitPriceCents: price.unitPriceCents } : item;
      }) })),
      remove: (variantId) =>
        set((state) => ({
          items: state.items.filter((i) => i.variantId !== variantId),
        })),
      setOpen: (open) => set({ open }),
      clear: () => set({ items: [], previews: [] }),
    }),
    {
      name: "orbita-cart-v1",
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (state) => ({ items: state.items }),
      merge: (saved, current) => ({ ...current, items: sanitizeCart(saved && typeof saved === "object" && "items" in saved ? saved.items : []) }),
    },
  ),
);
