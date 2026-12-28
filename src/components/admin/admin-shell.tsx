"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { LayoutDashboard, Package, ClipboardList, ChartNoAxesCombined, Settings2, PanelLeftClose, PanelLeftOpen, ExternalLink, Search, X, ArrowUpRight, Command } from "lucide-react";
import { AdminContext, defaultAdminPreferences, type AdminPreferences } from "./admin-context";

const preferenceKey = "orbita-admin-preferences-v1";
const destinations = [
  { href: "/admin", label: "Panel de control", Icon: LayoutDashboard },
  { href: "/admin/pedidos", label: "Pedidos", Icon: ClipboardList },
  { href: "/admin/catalogo", label: "Catálogo", Icon: Package },
  { href: "/admin/ventas", label: "Ventas", Icon: ChartNoAxesCombined },
  { href: "/admin/configuracion", label: "Configuración", Icon: Settings2 },
];
const searchDestinations = [...destinations, { href: "/admin/configuracion/correo", label: "Correo Argentino · Envíos", Icon: Package }];
type SearchResult = { href: string; title: string; description: string };

export function AdminShell({ children, account, canSearch }: { children: React.ReactNode; account?: React.ReactNode; canSearch: boolean }) {
  const pathname = usePathname();
  const login = pathname.startsWith("/admin/ingresar");
  const [preferences, setPreferences] = useState(defaultAdminPreferences);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searchStatus, setSearchStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const menu = useRef<HTMLDialogElement>(null);
  const command = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(preferenceKey) ?? "null");
      if (saved && typeof saved === "object") {
        setPreferences({ compact: saved.compact === true, density: saved.density === "comfortable" ? "comfortable" : "compact", accent: ["olive", "petrol"].includes(saved.accent) ? saved.accent : "forest" });
      }
    } catch { /* Keep defaults when browser storage is unavailable. */ }
  }, []);
  const updatePreferences = useCallback((value: Partial<AdminPreferences>) => {
    setPreferences((previous) => {
      const next = { ...previous, ...value };
      try { localStorage.setItem(preferenceKey, JSON.stringify(next)); } catch { /* Changes still apply during this visit. */ }
      return next;
    });
  }, []);
  const openSearch = useCallback(() => { setSearchOpen(true); }, []);
  useEffect(() => {
    if (login) return;
    const keydown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") { event.preventDefault(); openSearch(); }
    };
    document.addEventListener("keydown", keydown);
    return () => document.removeEventListener("keydown", keydown);
  }, [login, openSearch]);
  useEffect(() => {
    const element = menu.current;
    if (menuOpen) element?.showModal(); else if (element?.open) element.close();
    if (!menuOpen) return;
    const previous = document.body.style.overflow; document.body.style.overflow = "hidden";
    const resize = () => { if (window.innerWidth > 900) setMenuOpen(false); };
    window.addEventListener("resize", resize);
    return () => { document.body.style.overflow = previous; window.removeEventListener("resize", resize); };
  }, [menuOpen]);
  useEffect(() => {
    const element = command.current;
    if (searchOpen) element?.showModal(); else if (element?.open) element.close();
  }, [searchOpen]);
  useEffect(() => {
    const term = query.trim();
    if (!searchOpen || !canSearch || term.length < 2) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      setSearchStatus("loading");
      try {
        const response = await fetch(`/admin/api/search?q=${encodeURIComponent(term)}`, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error("search");
        const data: { results: SearchResult[] } = await response.json();
        if (!controller.signal.aborted) { setResults(data.results); setSearchStatus("done"); }
      } catch { if (!controller.signal.aborted) setSearchStatus("error"); }
    }, 300);
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, [query, searchOpen, canSearch]);

  const closeMenu = () => setMenuOpen(false);
  const nav = (mobile: boolean) => <>
    <Link className="adm-brand" href="/admin" onClick={closeMenu} aria-label="Órbita, panel de control"><span className="adm-brand-mark">ó</span><span className="adm-sidebar-label">órbita<span className="adm-brand-dot">.</span><small>ADMINISTRACIÓN</small></span></Link>
    <div className="adm-workspace"><span className="adm-workspace-avatar">Ó</span><div className="adm-sidebar-label"><strong>Órbita</strong><small>Tu espacio de trabajo</small></div><span className="adm-workspace-dot adm-sidebar-label" /></div>
    <span className="adm-nav-label adm-sidebar-label">TU NEGOCIO</span>
    <nav aria-label={mobile ? "Administración móvil" : "Administración"} className="adm-navigation">{destinations.map(({ href, label, Icon }, index) => <Link key={href} href={href} prefetch={false} title={label}
      aria-label={label} className={index === 4 ? "adm-settings-link" : undefined} aria-current={(href === "/admin" ? pathname === href : pathname.startsWith(href)) ? "page" : undefined} onClick={closeMenu}>
      <Icon size={19} aria-hidden="true" /><span className="adm-sidebar-label">{label}</span>
    </Link>)}</nav>
    {!mobile && <button type="button" className="adm-collapse" onClick={() => updatePreferences({ compact: !preferences.compact })}
      aria-label={preferences.compact ? "Expandir menú" : "Contraer menú"} title={preferences.compact ? "Expandir menú" : "Contraer menú"} aria-expanded={!preferences.compact} aria-controls="admin-sidebar">
      {preferences.compact ? <PanelLeftOpen size={20} aria-hidden="true" /> : <PanelLeftClose size={20} aria-hidden="true" />}<span className="adm-sidebar-label">Contraer menú</span>
    </button>}
    <div className="adm-sidebar-bottom"><button type="button" onClick={() => { closeMenu(); openSearch(); }} title="Buscar · Ctrl + K" aria-label="Buscar en la administración"><Search size={18} /><span className="adm-sidebar-label">Buscar <kbd>Ctrl K</kbd></span></button>
      <Link href="/" target="_blank" rel="noopener noreferrer" title="Ver tienda" aria-label="Ver tienda"><ExternalLink size={18} /><span className="adm-sidebar-label">Ver tienda</span></Link>
      <div className="adm-account">{account ?? <span className="adm-workspace-avatar">Ó</span>}<div className="adm-sidebar-label"><strong>Mi cuenta</strong><small>Administración</small></div></div>
    </div>
  </>;
  if (login) return <div className="adm-login-shell">{children}</div>;
  return <AdminContext.Provider value={{ preferences, updatePreferences, openMenu: () => setMenuOpen(true), openSearch }}>
    <div className={`adm-shell ${preferences.compact ? "adm-is-compact" : ""}`} data-density={preferences.density} data-accent={preferences.accent}>
      <aside id="admin-sidebar" className="adm-sidebar">{nav(false)}</aside>
      <dialog ref={menu} className="adm-mobile-menu" aria-label="Menú de administración" onCancel={() => setMenuOpen(false)} onClick={(event) => { if (event.target === event.currentTarget) closeMenu(); }}><div className="adm-mobile-sidebar"><button type="button" className="adm-icon-button adm-mobile-close" aria-label="Cerrar menú" onClick={closeMenu}><X size={20} /></button>{nav(true)}</div></dialog>
      <div className="adm-main">{children}<footer className="adm-footer"><span>Órbita · Tu negocio, en orden.</span><Link href="/admin/configuracion">Tu espacio de trabajo <ArrowUpRight size={12} aria-hidden="true" /></Link></footer></div>
      <dialog ref={command} className="adm-command" aria-label="Buscar en la administración" onCancel={() => setSearchOpen(false)} onClick={(event) => { if (event.target === event.currentTarget) setSearchOpen(false); }}>
        <div className="adm-command-box"><header><Search size={20} aria-hidden="true" /><input aria-label="Buscar producto, pedido o sección" placeholder="Buscar producto, pedido o sección…" value={query} autoFocus onChange={(event) => { setQuery(event.target.value); setSearchStatus("idle"); setResults([]); }} /><button type="button" className="adm-icon-button" aria-label="Cerrar búsqueda" onClick={() => setSearchOpen(false)}><X size={18} /></button></header>
          <div className="adm-command-results"><span className="adm-eyebrow">IR A</span>{searchDestinations.filter((item) => item.label.toLocaleLowerCase("es").includes(query.toLocaleLowerCase("es"))).map(({ href, label, Icon }) => <Link key={href} href={href} onClick={() => setSearchOpen(false)} className="adm-command-destination"><Icon size={18} /><span>{label}</span><ArrowUpRight size={14} /></Link>)}
          {query.trim().length >= 2 && canSearch && <><span className="adm-eyebrow">PRODUCTOS Y PEDIDOS</span><div aria-live="polite">{searchStatus === "loading" || searchStatus === "idle" ? <p>Buscando…</p> : searchStatus === "error" ? <p>No pudimos completar la búsqueda. Intentá nuevamente.</p> : !results.length ? <p>No hay coincidencias. Probá otro nombre o número.</p> : results.map((result) => <Link key={result.href} href={result.href} onClick={() => setSearchOpen(false)}><Search size={16} /><span><strong>{result.title}</strong><small>{result.description}</small></span><ArrowUpRight size={14} /></Link>)}</div></>}
          </div><footer><Command size={13} /> Ctrl + K para buscar <span>Esc para cerrar</span></footer></div>
      </dialog>
    </div>
  </AdminContext.Provider>;
}
