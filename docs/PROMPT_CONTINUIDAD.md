# Prompt de continuidad — Órbita

Actualizado: **7 de diciembre de 2026**. Abrí el proyecto en Codex y copiá este bloque. No incluyas secretos.

```text
Continuá Órbita sobre el repositorio existente. Carpeta anterior E:\2026\Ecommerce; usá la carpeta realmente abierta. GitHub https://github.com/dev-all/orbita.git, rama acordada main, tienda https://shop-orbita.vercel.app.

PRIMERO
- Leer AGENTS.md y los resúmenes vigentes docs/ESTADO_ACTUAL.md, docs/VALIDACIONES.md, docs/RESERVAS_AUTOMATICAS.md, docs/INTEGRACION_CORREO.md, docs/PRUEBAS_ENVIOS_Y_ACCESO.md, GUIA_CENTRAL.md y publicacion_vercel.md.
- Revisar git status, remoto y HEAD. No descartar cambios, forzar pushes ni crear una rama por rutina.
- Node >=22.12.0; comprobado 24.20.0, npm 11.19.0. Usar npm y package-lock.json. Leer la guía pertinente de node_modules/next/dist/docs/ antes de editar código Next.
- Conservar .env.local sin mostrar secretos. No ejecutar seeds, resets ni migraciones por rutina.

DECISIÓN EXPRESA DEL TITULAR
Usar la base de PRODUCCIÓN existente. NO crear otra base en paralelo. Las pruebas automatizadas usan memoria/emulación, y las verificaciones comerciales son de solo lectura. NO ejecutar test:orders:db, test:store:db ni otros scripts que crean fixtures contra esta conexión, aunque APP_ENV diga development. Los productos son reales. No convertir pedidos existentes a demo, cambiar stock, importes o transportistas para corregir una prueba histórica.

STACK
Next.js 16.4.6, React 19.3.1, TypeScript estricto, Tailwind 4.3.5, Prisma 7.10.1, PostgreSQL/Neon, Clerk 7.10.7, Zustand, Zod y Cloudinary. Google/Clerk funciona para administración; ADMIN_USER_IDS autoriza en servidor. Compra pública como invitado.

ÚLTIMO MÓDULO
- Pedidos incluye seis contadores, vistas Todos/En camino/Entregados, fechas y agregado de todos los entregados filtrados. Entregados filtra por deliveredAt y día de Argentina; otras vistas por creación.
- El cierre muestra creación, pago registrado, despacho, recepción, transportista, seguimiento y constancia manual. No inventa datos históricos.
- Confirmar envío guarda bultos, origen, CP revisado, servicio y costo en una transacción, con versión e idempotencia. Precarga el paquete de una unidad desde la copia del pedido o catálogo; varias unidades requieren medición real. Mantiene medidas ya guardadas. PACK existe por compatibilidad pero no es un paso obligatorio en la interfaz.
- Las medidas son del paquete cerrado, no del producto desplegado. No adivinar el plegado del mantel. MiCorreo avisa si supera 25 kg o 150 cm/lado; no implica aceptación del transportista.
- Servicios Correo Argentino/reparto local/otro. Despacho significa En camino; Entregado requiere confirmar recepción por el comprador. El importe cero exige motivo y confirmación, también en pedidos manuales.
- El comprador solo informa destino y paga envío; el operador define origen San Miguel B1663 o CABA C1104 según disponibilidad.
- No se cambiaron los registros históricos del negocio ni se requieren migraciones para esta etapa.

RESERVAS
Workflow .github/workflows/reservations.yml preparado para cada cinco minutos, sin promesa de puntualidad. Necesita CRON_SECRET idéntico en Vercel Production y GitHub Actions, STORE_URL y RESERVATION_CRON_ENABLED=true. Ver docs/RESERVAS_AUTOMATICAS.md. Durante la revisión el endpoint publicado respondió 503 sin configurar y no había salud cron. No afirmar que está activo sin publicación y ejecución programada verificada. El panel distingue revisión propia de proceso automático; orders:watch deja de funcionar al apagar la PC.

VALIDACIONES
Consultar resultados finales en docs/VALIDACIONES.md. npm test usa memoria e incluye transacciones simuladas; shipping:emulate no contacta red ni base. Typecheck/lint/build son locales. test:admin:http arranca su standalone en localhost, usa Clerk Development y comprueba acceso anónimo sin crear pedidos. No se acreditó visualmente la sesión autenticada del formulario nuevo ni la homologación de Correo con estas pruebas.

PENDIENTE
El titular solicitó las credenciales de Correo; no llegaron. Adaptador MiCorreo token/rates y emulación disponibles. No confundir MiCorreo con PAQ.AR v2 API-Key/acuerdo. Conservar CORREO_API_ENV=disabled hasta homologación. Falta aplicar tarifas vigentes ligadas a origen, CP y paquete, y cotizar automáticamente checkout. Los pagos son registros manuales tras verificación en Mercado Pago: no ejecutan cobros. Webhooks y conciliación automática siguen pendientes, así como backups/restauración, facturación y comunicaciones.

FORMA DE TRABAJO
Actuar sobre lo autorizado, diagnosticar antes de modificar, cuidar datos comerciales y usar lenguaje claro para operadores y clientes. No pedir credenciales en chat. No publicar ni cobrar por suposición. No usar otra base pese a recomendaciones históricas anteriores. Informar lo implementado, cómo se verificó y las limitaciones reales.
```
