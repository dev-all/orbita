"use client";
import { useEffect, useState } from "react";
import type { Product } from "@/lib/types";
import type { CartItem } from "@/lib/cart-policy";
export function useCartReview(items: CartItem[], initial: Product[], enabled: boolean) {
  const key = JSON.stringify(items.map(({ variantId, quantity }) => ({ variantId, quantity })));
  const [result, setResult] = useState<{ key: string; products: Product[]; error?: string; checking: boolean } | null>(null);
  const [previousEnabled, setPreviousEnabled] = useState(enabled);
  if (previousEnabled !== enabled) { setPreviousEnabled(enabled); setResult((previous) => previous ? { ...previous, checking: true } : null); }
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!enabled || key === "[]") return;
    let active: AbortController | undefined;
    const review = async () => {
      if (document.visibilityState !== "visible") return;
      active?.abort(); const controller = new AbortController(); active = controller;
      setResult((previous) => ({ key, products: previous?.key === key ? previous.products : [], checking: true }));
      try {
        const response = await fetch("/api/cart/review", { method: "POST", headers: { "Content-Type": "application/json" }, body: `{"items":${key}}`, signal: AbortSignal.any([controller.signal, AbortSignal.timeout(35000)]), cache: "no-store" });
        const data = await response.json();
        if (!response.ok || !Array.isArray(data.products)) throw new Error();
        if (!controller.signal.aborted) setResult({ key, products: data.products, checking: false });
      } catch { if (!controller.signal.aborted) setResult({ key, products: [], checking: false, error: "No pudimos revisar precios y disponibilidad. Volvé a intentarlo." }); }
    };
    const timer = window.setTimeout(() => void review(), 150);
    const interval = window.setInterval(() => void review(), 60000);
    const visible = () => void review(); window.addEventListener("focus", visible); document.addEventListener("visibilitychange", visible);
    return () => { active?.abort(); window.clearTimeout(timer); window.clearInterval(interval); window.removeEventListener("focus", visible); document.removeEventListener("visibilitychange", visible); };
  }, [key, enabled, revision]);
  return { products: result?.key === key && !result.error ? result.products : initial,
    checking: enabled && items.length > 0 && (result?.key !== key || result.checking), error: result?.key === key ? result.error : undefined,
    retry: () => { setResult((previous) => previous ? { ...previous, error: undefined, checking: true } : null); setRevision((value) => value + 1); } };
}
