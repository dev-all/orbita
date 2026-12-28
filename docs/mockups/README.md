# Propuesta visual: administración de Órbita

Diseño aprobado e integrado. Consultar [Administración: uso y verificación](../ADMINISTRACION.md) para la aplicación real. Este HTML se conserva como referencia visual independiente.

Abrir [orbita-admin.html](orbita-admin.html) en un navegador. Es un HTML independiente, sin instalaciones, frameworks, CDN ni servicios externos. No modifica la aplicación Next.js.

## Alcance para aprobar

- Sidebar como única navegación principal. Se puede contraer a iconos en escritorio y se convierte en un panel desplegable en celulares.
- Panel de control con indicadores, gráfico, prioridades, pedidos recientes y productos destacados.
- Pedidos con búsqueda, filtros, selección, paginación, exportación ilustrativa y detalle lateral con cliente, selección, entrega e historial.
- Catálogo con lista/cuadrícula, filtros, estados, disponibilidad, variantes y editor lateral. La carga de imágenes solo ofrece una vista previa local.
- Ventas con período, canales, resumen y movimientos.
- Configuración con identidad del espacio, densidad, menú compacto, acento y notificaciones.
- Búsqueda global con Ctrl + K, notificaciones, avisos discretos, formularios y estados vacíos.
- Navegación por teclado, cierre con Escape, foco de diálogos y reducción de movimiento.

Las cifras y registros son ilustrativos. Las acciones de pedidos y catálogo solo cambian la memoria de la página y se restablecen al recargar. Las preferencias visuales se conservan en el navegador con una clave exclusiva del mockup; no son configuraciones de la tienda. Un enlace explícito permite abrir la tienda en otra pestaña.

## Qué revisar

1. Distribución general y claridad de las cuatro secciones.
2. Densidad, tamaños de letra y legibilidad.
3. Comportamiento del sidebar y del detalle lateral.
4. Recorrido en celular, incluidas tablas, filtros y formularios.
5. Identidad visual: verde bosque, superficies marfil, blanco y acentos coral.

Se implementará en Next.js solo después de la aprobación del diseño. No incluye una decisión de arquitectura multitenant, cambios de roles, facturación SaaS ni nuevas reglas comerciales.
