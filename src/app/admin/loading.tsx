export default function Loading() {
  return <main id="contenido" className="adm-page adm-loading" aria-busy="true" aria-label="Cargando administración"><div className="adm-skeleton adm-skeleton-title"/><div className="adm-metrics">{[1,2,3,4].map((item) => <div key={item} className="adm-card adm-skeleton"/>)}</div><div className="adm-card adm-skeleton adm-skeleton-chart"/><p role="status">Cargando tu espacio de trabajo…</p></main>;
}
