"use client";

import { Menu, Search } from "lucide-react";
import { useAdmin } from "./admin-context";

export function AdminPageHeader({ title, description, section, children }: {
  title: string; description: string; section?: string; children?: React.ReactNode;
}) {
  const { openMenu, openSearch } = useAdmin();
  return <header className="adm-page-heading">
    <div className="adm-heading-copy">
      <p className="adm-breadcrumb">Órbita <span aria-hidden="true">›</span> {section ?? title}</p>
      <div className="adm-title-row"><button type="button" className="adm-icon-button adm-menu-trigger" aria-label="Abrir menú" aria-controls="admin-sidebar" onClick={openMenu}><Menu size={20} /></button><h1>{title}</h1></div>
      <p className="adm-page-description">{description}</p>
    </div>
    <div className="adm-heading-actions"><button type="button" className="adm-icon-button" aria-label="Buscar en la administración" title="Buscar · Ctrl + K" onClick={openSearch}><Search size={18} /></button>{children}</div>
  </header>;
}
