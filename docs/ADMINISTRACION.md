# Administración de Órbita

Diseño aprobado a partir de `docs/mockups/orbita-admin.html`, integrado en la aplicación actual. Es el espacio de una sola tienda: no introduce suscripciones SaaS, organizaciones, roles nuevos ni otra base de datos.

## Secciones

| Dirección | Uso |
| --- | --- |
| `/admin` | Panel de control: ventas aprobadas, prioridades, pedidos recientes y productos más vendidos |
| `/admin/pedidos` | Búsqueda, filtros, exportación y detalle lateral con las acciones existentes |
| `/admin/catalogo` | Lista/tarjetas, filtros y editor de productos, fotos, variantes y embalaje |
| `/admin/ventas` | Resumen por período, canales y movimientos de ventas aprobadas |
| `/admin/configuracion` | Densidad, acento, menú compacto y configuración disponible de servicios |
| `/admin/ingresar` | Acceso existente con Clerk y Google; misma autorización administrativa |

El catálogo que antes abría `/admin` pasa a `/admin/catalogo`. Se conservan formularios, validaciones, control de versiones, reservas, imágenes, historial y acciones comerciales.

## Navegación y preferencias

- Sidebar fijo en escritorio. **Contraer menú** deja los iconos; **Expandir menú** conserva siempre un icono visible, nombre accesible y ayuda al pasar el puntero.
- En celular, **Abrir menú** está junto al título. Se cierra al elegir sección, tocar Cerrar o presionar Escape. El diálogo mantiene el foco y bloquea el fondo.
- `Ctrl + K` / `⌘ + K`: búsqueda global. Productos y pedidos requieren acceso autorizado y catálogo conectado. No se muestran resultados privados sin autorización.
- Los detalles se abren al seleccionar una fila. Filtros y acciones quedan fuera del área desplazable de la tabla. Las tablas largas se desplazan dentro de su contenedor.
- Cerrar un editor conserva la protección de cambios pendientes.
- Las preferencias se recuerdan en este navegador con `orbita-admin-preferences-v1`; no cambian la tienda pública ni se guardan en la base.
- Se mantienen avisos reales de guardado/error. No se agregan notificaciones comerciales simuladas.

## Criterio de los informes

Los datos provienen de consultas de lectura a la base actual; no se crean registros para llenar el panel.

- Períodos de 7, 30 o 90 días de calendario, incluyendo hoy, en hora argentina.
- Ventas: pedidos comerciales con un pago aprobado y estado Pagado, En preparación, Despachado o Entregado. Se excluyen pedidos de prueba y cancelados.
- Ingresos: total de esos pedidos, incluido el envío, agrupados por fecha de **creación del pedido**, no por fecha de acreditación. No representan ganancia, saldo disponible ni conciliación contable de Mercado Pago.
- Cada pedido se suma una sola vez aunque reciba varias notificaciones de pago. Sin período anterior no se inventa un porcentaje de crecimiento.
- Ticket promedio: ingresos divididos por ventas aprobadas. Sin ventas se muestra cero.
- Las prioridades abarcan toda la operación, independientemente del período. Stock bajo: variantes activas de stock propio, de productos visibles, con hasta 5 unidades disponibles después de reservas.
- Movimientos muestra hasta las últimas 100 ventas aprobadas del período. Su exportación incluye **solo esos movimientos**; los indicadores consideran todo el período.
- Pedidos exporta **solo la página cargada**, hasta 50 pedidos, con sus filtros. Los CSV conservan acentos y neutralizan contenido interpretable como fórmula por una planilla.
- Los estados de servicios indican configuración, no garantizan conectividad ni homologación.

## Verificación manual

Ejecutar `npm run dev` y abrir la dirección Local indicada por Next.js. En Vercel usar el despliegue que incluya estos cambios.

1. Ingresar por `/admin/ingresar` con la cuenta autorizada. Confirmar panel y ausencia del antiguo menú horizontal.
2. Contraer el menú, verificar que se ve **Expandir menú**, expandir y recargar para comprobar la preferencia.
3. Recorrer las cinco secciones y comprobar la sección activa. Abrir la tienda desde el sidebar.
4. En Configuración cambiar densidad y acento; verificar que solo cambia la administración y restaurar la preferencia deseada.
5. En Panel cambiar entre 7, 30 y 90 días. Revisar dirección, cifras y datos diarios. Abrir una prioridad y comprobar su filtro; usar Ver todos.
6. En Catálogo buscar por nombre/SKU, filtrar categoría/estado y alternar lista/tarjetas. Abrir un producto; revisar imágenes, variantes, stock, complementos y paquete.
7. Cambiar un campo **sin guardar**, cerrar y elegir **Seguir editando**: el valor debe conservarse. Repetir con **Salir sin guardar** para descartar la prueba. Un guardado real modifica la base comercial: elegir previamente producto y cambio.
8. En Pedidos aplicar búsqueda, estado y fechas; abrir el detalle y revisar historial, pagos, reserva, seguimiento y acciones permitidas. Cerrar sin operar sobre el estado. Comprobar paginación si hay suficientes registros.
9. Exportar una página y contrastar sus filas con esa página, sin asumir que contiene toda la base.
10. En Ventas abrir Movimientos, contrastar pedidos e importes según el criterio anterior y exportar cuando existan filas.
11. Abrir búsqueda global, escribir al menos dos caracteres y probar producto/pedido/sección. Cerrar con Escape. La navegación con cambios pendientes debe pedir confirmación.
12. Repetir a anchos de 390 y 768 px: menú desplegable, tablas dentro de su contenedor, detalle de pantalla completa y controles alcanzables con tacto/teclado.
13. Cerrar sesión y verificar que datos y búsqueda privada quedan restringidos.

## Comprobaciones técnicas

`npm run typecheck`, `npm run lint`, `npm test` y `npm run build`. Las pruebas de fechas, cálculos y CSV no acceden a producción. El chequeo del informe con la base actual es exclusivamente de lectura.

No se requieren paquetes, credenciales, migraciones ni seeds nuevos. Correo y homologación de pagos conservan la planificación vigente.

### Resultado de esta entrega

- `npm run typecheck`, `npm run lint`, `npm run build`: correctos; salida standalone generada.
- `npm test`: 123 pruebas aprobadas, incluidas fechas argentinas, series diarias y exportaciones.
- Informe consultado en modo lectura contra la base actual: sumas y cantidades diarias coinciden con el resumen; movimientos acotados a 100.
- Navegador: contraer/expandir sidebar, búsqueda de secciones, filtros de catálogo, lista/tarjetas, editor lateral, confirmación de cambios pendientes, personalización y Ventas. Revisado a 1280 × 720, 390 × 844 y 768 × 1024. Sin errores de JavaScript detectados en esa revisión.
- La revisión visual de catálogo y preferencias usó temporalmente el modo de desarrollo existente, sin cambiar `.env.local` ni crear otra base. Al finalizar se restaura el arranque habitual.
- Búsqueda privada sin sesión: respuesta 401. No se guardaron cambios de productos ni se operó sobre pedidos comerciales durante las pruebas. El guardado real, las acciones de pedidos y la búsqueda de registros con sesión autorizada quedan en la verificación manual anterior.
- Cambios locales en `main`; publicar en GitHub y comprobar el despliegue de Vercel es un paso separado.
