"use client";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useHistoryGuard } from "./use-history-guard";

const Context = createContext<{ dirty: Set<string>; mark: (id: string, dirty: boolean) => void; navigate: (action: () => void) => void } | null>(null);
export function UnsavedChangesProvider({ children }: { children: React.ReactNode }) {
  const [dirty, setDirty] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState(false);
  const pending = useRef<(() => void) | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const title = useId();
  const mark = useCallback((id: string, value: boolean) => setDirty((previous) => {
    if (previous.has(id) === value) return previous;
    const next = new Set(previous); if (value) next.add(id); else next.delete(id); return next;
  }), []);
  const navigate = useCallback((action: () => void) => {
    if (!dirty.size) { action(); return; }
    pending.current = action; setOpen(true);
  }, [dirty]);
  useHistoryGuard(dirty.size > 0, navigate);
  useEffect(() => {
    if (!dirty.size) return;
    const unload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    const click = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin === location.origin && url.pathname === location.pathname && url.search === location.search) return;
      if (!["http:", "https:"].includes(url.protocol)) return;
      event.preventDefault(); event.stopPropagation();
      navigate(() => window.setTimeout(() => {
        if (link.isConnected) link.click();
        else if (url.origin === location.origin) router.push(url.pathname + url.search + url.hash);
        else window.location.assign(url.href);
      }, 0));
    };
    const submit = (event: SubmitEvent) => {
      const form = event.target;
      // Named controls such as the delivery "method" can shadow form properties.
      if (event.defaultPrevented || !(form instanceof HTMLFormElement) || (form.getAttribute("method") ?? "get").toLowerCase() !== "get") return;
      event.preventDefault(); event.stopPropagation();
      const button = event.submitter;
      navigate(() => window.setTimeout(() => {
        if (form.isConnected) form.requestSubmit(button instanceof HTMLElement && button.isConnected ? button : undefined);
      }, 0));
    };
    window.addEventListener("beforeunload", unload); document.addEventListener("click", click, true); document.addEventListener("submit", submit, true);
    return () => { window.removeEventListener("beforeunload", unload); document.removeEventListener("click", click, true); document.removeEventListener("submit", submit, true); };
  }, [dirty, navigate, router]);
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
    if (!open && dialog.current?.open) dialog.current.close();
  }, [open]);
  function cancel() { pending.current = null; setOpen(false); }
  return <Context.Provider value={{ dirty, mark, navigate }}>{children}
    <dialog ref={dialog} className="unsaved-dialog" aria-labelledby={title} onCancel={cancel} onClick={(event) => { if (event.target === event.currentTarget) cancel(); }}>
      <h2 id={title}>Tenés cambios sin guardar</h2><p>Si continuás, perderás los cambios de este formulario.</p>
      <div><button type="button" className="button" onClick={cancel}>Seguir editando</button><button type="button" className="text-button" onClick={() => {
        const action = pending.current; pending.current = null; setDirty(new Set()); setOpen(false); action?.();
      }}>Salir sin guardar</button></div>
    </dialog>
  </Context.Provider>;
}
export function useUnsavedForm() {
  const context = useContext(Context); const id = useId();
  if (!context) throw new Error("Falta el contenedor de formularios.");
  const { mark } = context;
  useEffect(() => () => mark(id, false), [id, mark]);
  return { dirty: context.dirty.has(id), markDirty: () => mark(id, true), reset: () => mark(id, false), navigate: context.navigate };
}
export function useUnsavedNavigation() {
  const context = useContext(Context);
  if (!context) throw new Error("Falta el contenedor de formularios.");
  return { navigate: context.navigate, hasChanges: context.dirty.size > 0 };
}
