"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { useUnsavedNavigation } from "../unsaved-changes";

export function AdminDrawer({ title, eyebrow, onClose, children }: {
  title: string; eyebrow: string; onClose: () => void; children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const { navigate } = useUnsavedNavigation();
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { element?.close(); document.body.style.overflow = previous; };
  }, []);
  const close = () => navigate(onClose);
  return <dialog ref={dialog} className="adm-drawer" aria-labelledby={titleId}
    onCancel={(event) => { event.preventDefault(); close(); }}
    onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
    <div className="adm-drawer-shell"><header className="adm-drawer-header"><div><span className="adm-eyebrow">{eyebrow}</span><h2 id={titleId}>{title}</h2></div><button type="button" className="adm-icon-button" aria-label="Cerrar detalle" onClick={close}><X size={20} /></button></header>
      <div className="adm-drawer-content">{children}</div>
    </div>
  </dialog>;
}
