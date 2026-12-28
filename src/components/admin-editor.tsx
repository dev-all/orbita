"use client";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { AdminPackageFields } from "./admin-package-fields";
import { useCallback, useState, useSyncExternalStore, type FormEvent } from "react";
import { LoaderCircle, Plus, PackagePlus, Search, LayoutGrid, List, Package, Pencil } from "lucide-react";
import { useUnsavedForm } from "./unsaved-changes";
import { useFormFeedback } from "./form-feedback";
import { AdminNewProduct } from "./admin-new-product";
import { AdminComplements } from "./admin-complements";
import { AdminMediaFields, InstagramField } from "./admin-media-fields";
import { AdminDrawer } from "./admin/admin-drawer";
import { Notification, type Notice } from "./notification";
import { saveProduct } from "@/app/admin/actions";
import { categories } from "@/lib/types";
import { orderMoney } from "@/lib/order-view";
import { priceToCents, productEditSchema, type EditableProduct, type ProductEdit } from "@/lib/admin-schema";

const subscribe = () => () => {};
function productAvailable(product: EditableProduct) {
  return product.variants.filter((v) => v.active).reduce((sum, v) => sum + (v.sourcing === "STOCK" ? Math.max(0,v.stock-(product.reserved[v.id] ?? 0)) : v.supplierConfirmed ? v.supplierAvailable : 0),0);
}
function productPrice(product: EditableProduct) {
  const prices = product.variants.filter((v) => v.active && v.priceCents > 0).map((v) => v.priceCents);
  return prices.length ? orderMoney(Math.min(...prices)) : "A completar";
}
function ProductThumbnail({ product }: { product: EditableProduct }) {
  const image = product.imageLibrary.find((asset) => asset.id === product.images[0]?.id);
  return <span className="adm-product-thumb">{image ? <Image src={image.url} alt="" width={64} height={64} sizes="64px" /> : <Package size={24} aria-hidden="true" />}</span>;
}
export function AdminEditor({ products, demo, uploadsEnabled = false, initialQuery = "", initialProduct = "", initialLowStock = false, initialCreating = false }: {
  uploadsEnabled?: boolean; products: EditableProduct[]; demo: boolean;
  initialQuery?: string; initialProduct?: string; initialLowStock?: boolean; initialCreating?: boolean;
}) {
  const navigation = useUnsavedForm();
  const router = useRouter();
  const [items, setItems] = useState(products);
  const [selected, setSelected] = useState(initialProduct);
  const [query, setQuery] = useState(initialQuery);
  const [creating, setCreating] = useState(initialCreating && !demo);
  const [filter, setFilter] = useState(initialLowStock ? "low" : "all");
  const [category, setCategory] = useState("");
  const [view, setView] = useState<"list" | "grid">("list");
  const [notice, setNotice] = useState<Notice | null>(null);
  const dismissNotice = useCallback(() => setNotice(null), []);
  const [revision, setRevision] = useState(0);
  const product = items.find((p) => p.id === selected);
  const matches = items.filter((p) => (filter === "all" || filter === "published" && p.active || filter === "hidden" && !p.active || filter === "pending" && p.variants.some((v) => !v.priceCents) || filter === "low" && p.variants.some((v) => v.active && v.sourcing === "STOCK" && Math.max(0,v.stock-(p.reserved[v.id] ?? 0)) <= 5)) && (!category || p.category === category))
    .filter((p) => (p.name + " " + p.id + " " + p.variants.map((v) => v.sku).join(" ")).toLocaleLowerCase("es").includes(query.toLocaleLowerCase("es")));
  const choose = (id: string) => navigation.navigate(() => { setSelected(id); setCreating(false); });
  const closeEditor = () => {
    setCreating(false); setSelected("");
    if (initialProduct || initialCreating) {
      const params = new URLSearchParams(window.location.search); params.delete("producto"); params.delete("nuevo");
      router.replace("/admin/catalogo" + (params.size ? "?" + params.toString() : ""), { scroll: false });
    }
  };
  function update(value: EditableProduct) {
    setItems((all) => all.map((p) => p.id === value.id ? value : p));
    setNotice({ tone: "success", title: demo ? "Borrador guardado" : "Cambios guardados", description: demo ? "Disponible en este navegador. La tienda pública sigue igual." : "Se actualizó «" + value.name + "» en el catálogo." });
  }
  function restore() {
    try {
      const raw = JSON.parse(localStorage.getItem("orbita-admin-demo-v1") ?? "null");
      if (!Array.isArray(raw)) throw new Error();
      setItems(products.map((original) => {
        const checked = productEditSchema.safeParse(raw.find((p: ProductEdit) => p.id === original.id));
        return checked.success ? { ...original, ...checked.data } : original;
      }));
      setRevision((n) => n+1);
      setNotice({ tone: "success", title: "Borrador restaurado", description: "Podés continuar editándolo. La tienda pública sigue igual." });
    } catch { setNotice({ tone: "info", title: "Sin borradores para restaurar", description: "Guardá un borrador en este navegador para recuperarlo después." }); }
  }
  return <section className="admin-workspace adm-catalog-workspace">
    {demo && <div className="admin-draft-tools"><button type="button" className="text-button" onClick={restore}>Restaurar borrador local</button><button type="button" className="text-button" onClick={() => navigation.navigate(() => {
      try { localStorage.removeItem("orbita-admin-demo-v1"); setItems(products); setRevision((n) => n+1); dismissNotice(); }
      catch { setNotice({ tone: "error", title: "No se pudo descartar", description: "Revisá los permisos de almacenamiento del navegador." }); }
    })}>Descartar borrador</button></div>}
    {notice && <Notification notice={notice} onDismiss={dismissNotice} />}
    <div className="adm-list-top"><div className="adm-tabs" aria-label="Estado de productos">{[["all","Todos los productos"],["published","Visibles"],["hidden","Ocultos"],["low","Stock bajo"],["pending","Precio pendiente"]].map(([value,label]) => <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}</div>
      <button type="button" className="button" disabled={demo} onClick={() => navigation.navigate(() => { setSelected(""); setCreating(true); dismissNotice(); })}><PackagePlus size={17}/> Nuevo producto</button></div>
    <div className="adm-filter-bar"><label className="adm-search-field"><Search size={17} aria-hidden="true"/><input aria-label="Buscar producto o SKU" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nombre o SKU" /></label><select aria-label="Categoría de productos" value={category} onChange={(event) => setCategory(event.target.value)}><option value="">Todas las categorías</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select><div className="adm-segment"><button type="button" aria-label="Vista de lista" aria-pressed={view === "list"} onClick={() => setView("list")}><List size={18}/></button><button type="button" aria-label="Vista de cuadrícula" aria-pressed={view === "grid"} onClick={() => setView("grid")}><LayoutGrid size={18}/></button></div></div>
    {view === "list" ? <section className="adm-card adm-list-card"><div className="adm-table-scroll"><table className="adm-table adm-catalog-table"><caption className="sr-only">Productos del catálogo</caption><thead><tr><th>Producto</th><th className="adm-hide-mobile">Categoría</th><th>Estado</th><th>Desde</th><th className="adm-hide-mobile">Disponible</th><th><span className="sr-only">Acciones</span></th></tr></thead><tbody>{matches.map((p) => <tr key={p.id}><td><button type="button" className="adm-product-link" onClick={() => choose(p.id)}><ProductThumbnail product={p}/><span><strong>{p.name}</strong><small>{p.variants[0]?.sku} · {p.variants.length} {p.variants.length === 1 ? "variante" : "variantes"}</small></span></button></td><td className="adm-hide-mobile">{categories.find((item) => item.id === p.category)?.label ?? p.category}</td><td><span className={p.active ? "adm-soft-badge" : "adm-soft-badge adm-badge-muted"}>{p.active ? "Visible" : "Oculto"}</span></td><td className="adm-money">{productPrice(p)}</td><td className="adm-hide-mobile">{productAvailable(p)} u.</td><td><button type="button" className="adm-icon-button" aria-label={"Editar " + p.name} onClick={() => choose(p.id)}><Pencil size={16}/></button></td></tr>)}</tbody></table></div><footer className="adm-list-footer">{matches.length} de {items.length} productos · Precios en ARS</footer></section> : <div className="adm-product-grid">{matches.map((p) => <article className="adm-card adm-product-card" key={p.id}><button type="button" className="adm-product-visual" aria-label={"Editar " + p.name} onClick={() => choose(p.id)}><ProductThumbnail product={p}/><span className={p.active ? "adm-soft-badge" : "adm-soft-badge adm-badge-muted"}>{p.active ? "Visible" : "Oculto"}</span><Pencil size={17}/></button><div><small>{categories.find((item) => item.id === p.category)?.label}</small><button type="button" onClick={() => choose(p.id)}><h2>{p.name}</h2></button><p>{p.variants.length} variantes</p><footer><strong>{productPrice(p)}</strong><span>{productAvailable(p)} disponibles</span></footer></div></article>)}</div>}
    {!matches.length && <div className="adm-empty"><Package size={32}/><h2>No encontramos productos.</h2><p>Probá otra búsqueda o cambiá los filtros.</p><button type="button" className="text-button" onClick={() => { setQuery(""); setCategory(""); setFilter("all"); }}>Limpiar filtros</button></div>}
    {(creating || product) && <AdminDrawer title={creating ? "Nuevo producto" : product!.name} eyebrow="CATÁLOGO" onClose={closeEditor}>
      {creating ? <AdminNewProduct notify={setNotice} onCancel={closeEditor} onCreated={(created) => { setItems((all) => [created,...all]); setSelected(created.id); setCreating(false); setQuery(""); setFilter("all"); setNotice({ tone: "success", title: "Producto creado", description: "Quedó oculto. Completá fotos, variantes y envío antes de publicarlo." }); }} /> : product && <EditorForm key={product.id + "-" + product.version + "-" + revision} product={product} demo={demo} update={update} uploadsEnabled={uploadsEnabled} notify={setNotice} all={items}/>}
      {notice && <Notification notice={notice} onDismiss={dismissNotice} />}
    </AdminDrawer>}
  </section>;
}

function EditorForm({
  product,
  demo,
  update,
  notify,
  uploadsEnabled,
  all,
}: {
  product: EditableProduct;
  demo: boolean;
  update: (p: EditableProduct) => void;
  notify: (notice: Notice | null) => void;
  uploadsEnabled: boolean;
  all: EditableProduct[];
}) {
  const guard = useUnsavedForm();
  const feedback = useFormFeedback();
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [variants, setVariants] = useState(product.variants);
  const [relatedMode, setRelatedMode] = useState(product.relatedMode ?? "AUTO");
  const [relatedProductIds, setRelatedProductIds] = useState(product.relatedProductIds ?? []);
  const [imageLibrary, setImageLibrary] = useState(product.imageLibrary);
  const [images, setImages] = useState(() => product.images.flatMap((selection) => {
    const asset = product.imageLibrary.find((image) => image.id === selection.id);
    return asset ? [{ ...asset, ...selection }] : [];
  }));
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || uploading) return;
    notify(null);
    feedback.clear();
    const element = event.currentTarget;
    const form = new FormData(element);
    const data = {
      id: product.id,
      version: product.version,
      name: form.get("name"),
      description: form.get("description"),
      relatedMode: relatedMode ?? "AUTO",
      relatedProductIds: relatedProductIds ?? [],
      category: form.get("category"),
      active: form.has("active"),
      featured: form.has("featured"),
      isDemo: false,
      weightGrams: Number(form.get("weightGrams")), widthCm: Number(form.get("widthCm")),
      heightCm: Number(form.get("heightCm")), depthCm: Number(form.get("depthCm")),
      instagramUrl: form.get("instagramUrl"),
      images: images.map(({ id, alt, variantId }) => ({ id, alt, variantId })),
      variants: variants.map((v) => ({
        ...v,
        sku: form.get(`${v.id}-sku`),
        active: form.has(`${v.id}-active`),
        color: form.get(`${v.id}-color`),
        label: form.get(`${v.id}-label`),
        priceCents: form.get(`${v.id}-price`) ? priceToCents(String(form.get(`${v.id}-price`))) : 0,
        stock: Number(form.get(`${v.id}-stock`)),
        sourcing: form.get(`${v.id}-sourcing`),
        supplierConfirmed: form.has(`${v.id}-confirmed`),
        supplierAvailable: Number(form.get(`${v.id}-supplier`)),
        leadDays: Number(form.get(`${v.id}-days`)),
      })),
    };
    const parsed = productEditSchema.safeParse(data);
    if (!parsed.success) {
      feedback.report(element, parsed.error.issues, (path) => path[0] === "variants" && typeof path[1] === "number" ? `${variants[path[1]].id}-${path[2] === "priceCents" ? "price" : path[2] === "supplierAvailable" ? "supplier" : path[2] === "leadDays" ? "days" : path[2] === "supplierConfirmed" ? "confirmed" : String(path[2])}` : String(path[0] ?? ""));
      notify({ tone: "error", title: "Revisá los datos", description: "Completá o corregí los campos señalados en el formulario." });
      return;
    }
    setBusy(true);
    try {
      if (demo) {
        localStorage.setItem(
          "orbita-admin-demo-v1",
          JSON.stringify(
            all.map((p) =>
              p.id === product.id
                ? parsed.data
                : productEditSchema.strip().parse(p),
            ),
          ),
        );
        guard.reset();
        update({ ...product, ...parsed.data, imageLibrary });

      } else {
        const result = await saveProduct(parsed.data);
        if (result.ok && result.version) {
          guard.reset();
          update({ ...product, ...parsed.data, imageLibrary: [...imageLibrary.filter((asset) => !images.some((image) => image.id === asset.id)), ...images], version: result.version });
        } else {
          notify({ tone: "error", title: "No se guardaron los cambios", description: result.message });
        }
      }
    } catch {
      notify({
        tone: "error",
        title: "No pudimos confirmar el guardado",
        description: demo
          ? "Revisá los permisos de almacenamiento del navegador e intentá nuevamente."
          : "Revisá tu conexión. Recargá el producto para comprobar su estado antes de volver a guardar.",
      });
    } finally {
      setBusy(false);
    }
  }
  return (
    <form method="post" className="admin-product-form" noValidate onChangeCapture={guard.markDirty} onSubmit={submit} aria-busy={busy}>
      <h2>{product.name}</h2>
      {feedback.summary}
      <p className="admin-form-hint">
        {product.id} · URL: /productos/{product.slug}
      </p>
      <label>
        Nombre
        <input
          name="name" {...feedback.attributes("name")}
          defaultValue={product.name}
          required
          minLength={3}
          maxLength={120}
        />
      </label>
      <label>
        Descripción
        <textarea
          name="description" {...feedback.attributes("description")}
          defaultValue={product.description}
          required
          minLength={10}
          maxLength={4000}
          rows={4}
        />
      </label>
      <label>
        Categoría
        <select name="category" {...feedback.attributes("category")} defaultValue={product.category}>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </label>
      <div className="admin-checks">
        <label>
          <input
            type="checkbox"
            name="active"
            defaultChecked={product.active}
          />
          Publicado
        </label>
        <label>
          <input
            type="checkbox"
            name="featured"
            defaultChecked={product.featured}
          />
          Destacado
        </label>
      </div>
      <p className="admin-form-hint">Para publicar, agregá una foto, completá el paquete y definí el precio de cada variante visible.</p>
      <AdminMediaFields productId={product.id} productName={product.name}
        variants={variants} images={images} onChange={(value) => { setImages(value); guard.markDirty(); }} library={imageLibrary}
        onAssetUploaded={(image) => setImageLibrary((library) => [...library, image])}
        demo={demo} enabled={uploadsEnabled} disabled={busy} notify={notify} onBusyChange={setUploading} />
      <InstagramField defaultValue={product.instagramUrl} />
      <AdminComplements productId={product.id} products={all} mode={relatedMode} selected={relatedProductIds} disabled={busy}
        onChange={(mode, ids) => { setRelatedMode(mode); setRelatedProductIds(ids); guard.markDirty(); }} />
      <AdminPackageFields initial={product} disabled={busy} feedback={feedback} />
      <div className="admin-variants-heading"><h3>Variantes e inventario</h3>
        <button type="button" className="text-button" disabled={busy || variants.length >= 100}
          onClick={() => { guard.markDirty(); setVariants((all) => [...all, { id: `VAR-${crypto.randomUUID()}`, sku: "", active: true,
            color: "", label: "", priceCents: 0, stock: 0, sourcing: "STOCK", supplierConfirmed: false, supplierAvailable: 0, leadDays: 2 }]); }}>
          <Plus size={17} aria-hidden="true" /> Agregar variante</button></div>
      <p className="admin-form-hint">SKU único por variante. Ocultar conserva su inventario e historial; no cancela reservas ni pedidos.</p>
      {variants.map((v, index) => (
        <fieldset key={v.id} disabled={busy} className={v.active ? "" : "admin-variant-hidden"}>
          <legend>
            Variante {index + 1} · {product.reserved[v.id] ?? 0} unidades reservadas
          </legend>
          <div className="admin-checks"><label><input type="checkbox" name={`${v.id}-active`} checked={v.active}
            onChange={(event) => setVariants((all) => all.map((item) => item.id === v.id ? { ...item, active: event.target.checked } : item))} /> Variante visible</label>
            {!product.variants.some((original) => original.id === v.id) && <button type="button" className="text-button" onClick={() => {
              guard.markDirty();
              setVariants((all) => all.filter((item) => item.id !== v.id));
              setImages((all) => all.map((image) => image.variantId === v.id ? { ...image, variantId: null } : image));
            }}>Descartar nueva variante</button>}</div>
          <div className="admin-fields">
            <label>SKU<input name={`${v.id}-sku`} {...feedback.attributes(`${v.id}-sku`)} defaultValue={v.sku} required minLength={2} maxLength={60} autoCapitalize="characters" /></label>
            <label>
              Color
              <input
                name={`${v.id}-color`} {...feedback.attributes(`${v.id}-color`)}
                defaultValue={v.color}
                onChange={(event) => setVariants((all) => all.map((item) => item.id === v.id ? { ...item, color: event.target.value } : item))}
                required
                maxLength={60}
              />
            </label>
            <label>
              Presentación
              <input
                name={`${v.id}-label`} {...feedback.attributes(`${v.id}-label`)}
                defaultValue={v.label}
                onChange={(event) => setVariants((all) => all.map((item) => item.id === v.id ? { ...item, label: event.target.value } : item))}
                required
                maxLength={120}
              />
            </label>
            <label>
              Precio ARS, sin separador de miles
              <input
                name={`${v.id}-price`} {...feedback.attributes(`${v.id}-price`)}
                defaultValue={v.priceCents ? (v.priceCents / 100).toFixed(2) : ""}
                placeholder="Precio pendiente"
                inputMode="decimal"
                pattern="[0-9]+([.,][0-9]{1,2})?"
              />
            </label>
            <label>
              Stock físico
              <input
                type="number"
                name={`${v.id}-stock`} {...feedback.attributes(`${v.id}-stock`)}
                defaultValue={v.stock}
                min={product.reserved[v.id] ?? 0}
                max={1000000}
                required
              />
            </label>
            <label>
              Abastecimiento
              <select name={`${v.id}-sourcing`} {...feedback.attributes(`${v.id}-sourcing`)} defaultValue={v.sourcing}>
                <option value="STOCK">Stock propio</option>
                <option value="ON_REQUEST">Compra al proveedor</option>
              </select>
            </label>
            <label>
              Disponible del proveedor
              <input
                type="number"
                name={`${v.id}-supplier`} {...feedback.attributes(`${v.id}-supplier`)}
                defaultValue={v.supplierAvailable}
                min={0}
                max={1000000}
                required
              />
            </label>
            <label>
              Días hábiles de preparación
              <input
                type="number"
                name={`${v.id}-days`} {...feedback.attributes(`${v.id}-days`)}
                defaultValue={v.leadDays}
                min={1}
                max={120}
                required
              />
            </label>
            <label className="admin-confirm">
              <input
                type="checkbox"
                name={`${v.id}-confirmed`} {...feedback.attributes(`${v.id}-confirmed`)}
                defaultChecked={v.supplierConfirmed}
              />
              Disponibilidad confirmada con proveedor
            </label>
          </div>
        </fieldset>
      ))}
      <div className="admin-save-bar"><span role="status">{guard.dirty ? "Cambios sin guardar" : "Sin cambios pendientes"}</span>
      <button className="button admin-save-button" disabled={!ready || busy || uploading || !guard.dirty}>
        {busy && <LoaderCircle size={18} className="admin-save-spinner" aria-hidden="true" />}
        {!ready
          ? "Cargando editor…"
          : uploading
            ? "Esperando las fotos…"
          : busy
            ? "Guardando…"
            : demo
              ? "Guardar borrador de prueba"
              : "Guardar cambios"}
      </button></div>
    </form>
  );
}
