# Órbita — estado y continuidad

## Módulo de integración MiCorreo

Implementado el cliente reutilizable y el panel `/admin/configuracion/correo`, accesible desde Configuración. Cotización simple/agrupada, apilamiento lógico, sucursales y seguimiento con transporte aislado para ejemplos. Los pedidos reutilizan el cotizador y pueden consultar movimientos de Correo sin cambiar estado. Fuente: PDF aportado, encabezado `2026-05-18`; límites actualizados a 50 kg, 200 cm por lado y 300 cm sumando lados. [Uso, comandos y homologación pendiente](MODULO_CORREO.md). Sin nuevas dependencias de la aplicación, migraciones, seeds ni cambios de credenciales o registros comerciales. No implica publicación ni conexión real validada con Correo.

## Administración renovada

Diseño aprobado e integrado: sidebar sin navbar, panel de control, Pedidos, Catálogo, Ventas y Configuración. El catálogo pasa a `/admin/catalogo`; `/admin` es la vista general. Se conservan autenticación, formularios y operaciones existentes. No requiere migraciones ni seeds. Consultar [Funcionamiento y verificación manual](ADMINISTRACION.md) para los criterios del informe y la revisión antes de publicar. El trabajo local no implica publicación automática en GitHub/Vercel.

Fecha de corte: **15 de diciembre de 2026**, Argentina. Incluye la integración local de pagos; consultar Git y Vercel para conocer su publicación efectiva.

## Decisión y cambios vigentes de esta etapa

- Se conserva la **base de producción actual**, sin crear una base paralela. Verificaciones en memoria, emulación y lecturas; no ejecutar los scripts con fixtures, seeds ni resets en esta base.
- Pedidos: seis contadores, accesos Todos/En camino/Entregados, fechas por día argentino y resumen de cantidad e importes de todos los entregados filtrados. Para entregados se filtra por recepción, no por creación.
- Cierre: fechas de creación, registro de pago, despacho y recepción, transportista, seguimiento y constancia manual. Datos anteriores conservados, sin recategorizar pedidos ni movimientos de stock.
- Confirmar envío integra origen, CP, bultos, servicio y costo en una sola transacción. Precarga una unidad, conserva preparaciones anteriores y mantiene armado manual para varias. No hay un paso PACK obligatorio en la interfaz.
- Servicio explícito Correo Argentino/reparto local/otro. Despachar deja En camino; Entregado requiere confirmar recepción por el comprador. Costo cero exige confirmación y motivo.
- **Reservas aceptadas para la primera etapa (11/12/2026).** Las imágenes y la consulta de GitHub acreditaron ejecuciones programadas con el paso de revisión correcto; el historial del pedido muestra la liberación. El titular acepta el funcionamiento actual y posterga la evaluación/corrección de los intervalos hasta pasar al VPS. No se cambia ahora de programador ni se amplían los plazos para ocultar retrasos. La aceptación funcional no acredita una frecuencia de cinco minutos.
- **P10 pendiente para VPS:** trasladar la revisión de reservas a un proceso supervisado, con arranque tras reinicios, logs, monitoreo y cambio desde GitHub Actions después de validarlo. Conserva la base de producción actual. Registrado en la guía central y en [Docker/VPS](DESPLIEGUE_DOCKER.md#reservas-en-vps-p10); no se ejecuta ahora.
- La [verificación manual de reservas](VERIFICACION_MANUAL_RESERVAS.md) se conserva como procedimiento de consulta y para reevaluar la frecuencia en el VPS; su exigencia de periodicidad no bloquea la continuidad actual por decisión del titular.
- **Siguiente validación:** probar la compra completa con un pedido de Órbita, no solo con un enlace del proveedor. Se implementó una entrada administrativa `/admin/compra-de-prueba`, con carrito y formulario habitual, pedido/cliente marcados Prueba en la misma base, confirmación de envío, enlace desde el comprobante y conciliación de pago simulado. Requiere `MERCADOPAGO_ENV=test` y `MERCADOPAGO_TEST_ORDERS_ENABLED=true`; la segunda opción ya se habilitó localmente, pero falta configurarla en Vercel y publicar el código. Los productos siguen siendo los reales del catálogo; no se modifica inventario físico ni se suman estas pruebas a las ventas reales. Solo un administrador puede crearlas y solicitar su pago. No se crearon pedidos ni clientes de prueba contra la base desde los verificadores automáticos: las pruebas nuevas usan transacciones en memoria. Guía principal: [compra completa con pedido](PRUEBA_FLUJO_PAGO.md#a-compra-completa-con-un-pedido-de-órbita). Correo continúa pendiente de claves.
- El titular obtuvo las claves de Mercado Pago, las guardó localmente y en Vercel y configuró el evento Order. El modo publicado respondió `test=true` y `applied=false`; esto confirma recepción firmada desde esta PC, no validez del Access Token ni coincidencia con la firma usada por el simulador del proveedor. [Pruebas y configuración](PRUEBAS_MERCADO_PAGO.md) incluye cómo consultar `mercadopago.webhook` en Vercel sin compartir secretos.
- **Mercado Pago implementado localmente:** Orders API, enlace desde comprobante tras confirmar envío, clave estable para reintentos, verificación de firma y consulta al proveedor antes de acreditar, registro transaccional e idempotente de pago/stock. Pagos tardíos e inconsistencias quedan para revisión; devoluciones y contracargos siguen como operación manual con aviso. Sin migraciones ni nuevos paquetes. El modo predeterminado es disabled; prueba no habilita cobros en pedidos comerciales. Producción requiere credenciales reales, IDs de aplicación/vendedor y homologación previa.
- No se requieren migraciones para esta etapa. Correo sigue pendiente de claves y homologación. Los pagos continúan registrándose manualmente tras verificarlos en Mercado Pago.

Este documento resume las decisiones vigentes. Los apartados antiguos de la guía central y del registro de validaciones conservan el historial; si describen otro comportamiento, tomar como referencia este resumen y el código actual.

## Repositorio y entorno

| Elemento | Estado |
| --- | --- |
| Repositorio | https://github.com/dev-all/orbita |
| Rama de trabajo acordada | `main`; remoto `origin` ya configurado |
| Base local anterior a la automatización del paquete | `27fc53a` — preparación de envíos y pruebas. Consultar HEAD y cambios locales para conocer la publicación de esta etapa |
| Tienda publicada | https://shop-orbita.vercel.app |
| Carpeta de la PC de origen | `E:\2026\Ecommerce`; usar la carpeta realmente abierta en la otra PC |
| Node/npm comprobados en origen | Node `24.20.0`, npm `11.19.0`; mínimo del proyecto: Node `22.12.0` |
| Gestor y lockfile | npm, `package-lock.json`; instalar con `npm ci` |
| Stack declarado | Next.js `16.4.6` App Router, React `19.3.1`, TypeScript estricto, Tailwind CSS `4.3.5`, Prisma `7.10.1`, PostgreSQL/Neon, Clerk `7.10.7`, Zustand, Zod y Cloudinary |

Consultar `git log -1 --oneline` para conocer el commit que incluye la documentación. Un push a GitHub puede iniciar el despliegue de Vercel; comprobar su estado Ready por separado. Publicar Git no acredita por sí solo que el despliegue terminó bien.

## Negocio y decisiones vigentes

- Marca y paleta actuales de Órbita aceptadas para esta etapa. Tienda propia para Argentina, inicialmente bazar; ferretería y tecnología son ampliaciones futuras.
- El titular considera reales los productos del catálogo y aceptó su estado para la primera etapa. No volver a presentar el catálogo comercial como ficticio. Los registros de prueba y los verificadores tienen su circuito separado.
- Compra como invitado; Google/Clerk protege la administración, con autorización adicional por `ADMIN_USER_IDS`.
- No hay local de atención al público. Los dos puntos de Correo son **de despacho**, no retiros públicos de Órbita.
- Referencias de origen: San Miguel, CP `1663` / B1663, y CABA, CP `1104` / C1104, Av. Antártida Argentina 1100. Conservar ambos; el CP 1643 de la planificación inicial quedó reemplazado.
- **El comprador no elige el origen ni define reparto local/nacional.** El operador los decide al revisar y confirmar el envío.
- El comprador paga el envío. Mercado Pago es el medio de cobro acordado; actualmente la coordinación y verificación son manuales.

## Qué está hecho

| Módulo | Resultado disponible |
| --- | --- |
| Catálogo | Alta/edición de productos y variantes, SKU, precio, stock, publicación/ocultamiento, categorías y complementos |
| Medios | Gestión de imágenes con Cloudinary y enlaces de Instagram; las claves no están en Git |
| Tienda | Campañas en carrusel, fichas, búsqueda que abre grilla de resultados, filtros y diseño adaptable |
| Mi compra | Carrito persistente; revisión de precios y disponibilidad; control de cantidades y artículos retirados |
| Administración | Acceso Google/Clerk confirmado por el titular; autorización comprobada también en servidor |
| Checkout | Tres pasos: Tus datos, Entrega, Revisar y confirmar; avanzar/volver conserva los campos |
| Datos personales | Nombre/apellido, DNI sin puntos, email obligatorio y teléfono con ejemplo y validaciones |
| Domicilio | Provincia, localidad, calle, altura y piso/departamento opcionales; sugerencias Georef opcionales |
| Código postal | Consulta oficial en otra pestaña y opción de dejarlo pendiente; revisión exigida al operador antes de confirmar envío |
| Pedidos | Solicitudes web y pedidos de WhatsApp, reserva de stock, idempotencia, comprobante privado y operaciones administrativas |
| Operación | Cotización manual, registro manual de pagos/devoluciones, preparación, despacho, seguimiento, entrega y cancelación |
| Preparación del envío | Una unidad reutiliza el paquete del producto; copia privada al crear pedidos nuevos, compatibilidad con anteriores, actualización desde producto y conservación de ajustes manuales. Origen y CP revisado siguen bajo control del operador; varios bultos mantienen su armado manual |
| Infraestructura preparada | Migraciones, Docker/standalone y guía para futuro VPS; Vercel y Neon ya utilizados |

### Cierre del checkout

El titular aceptó la interfaz para esta etapa. Se oculta el menú de categorías en checkout, el título es compacto, el subtítulo cambió y no se repite el nombre del paso bajo las pestañas. La nota de reserva está al final del tercer paso.

La ayuda Buscar dirección sugerida está plegada por defecto, debajo de calle/altura. **Se puede continuar con el domicilio escrito sin buscar, aplicar una sugerencia ni marcar revisión manual.** Georef no certifica una vivienda ni completa el código postal. La dirección escrita se distingue de una sugerencia aplicada; los estados históricos se conservan.

Si el comprador no conoce el código postal, se guarda vacío y pendiente. Administración > Pedidos > Confirmar envío permite completarlo/corregirlo y exige revisión explícita, origen, modalidad e importe acordado. Esa operación habilita la coordinación del pago. Los datos personales y el domicilio no aparecen en el comprobante público ni se guardan por la app en almacenamiento persistente del navegador.

### Reservas

Reserva inicial: `1440` minutos, 24 horas. Tras confirmar el envío: `120` minutos, dos horas. Los valores son configurables. Se puede retomar una reserva vencida sin pagos después de verificar precios, stock y confirmación del cliente.

El proceso local `npm run orders:watch` deja de funcionar al apagar la PC. Existe el endpoint protegido `/api/internal/reservations/expire`, pero **no se verificó que un programador externo de producción esté activo**. Revisar este punto antes de depender de liberaciones con ambas PCs apagadas.

## Qué falta y en qué orden retomar

1. **Accesos Correo solicitados por el titular; pendientes de entrega.** Existe adaptador MiCorreo de token/tarifas a domicilio y emulación aislada sin claves. No hubo consultas reales ni homologación. Completar ambiente, usuario/contraseña de integración y `customerId`; si entregan PAQ.AR, API-Key/acuerdo y protocolo son distintos. No se inspeccionaron secretos de Vercel.
2. **Paquetes y despacho — integrado en Confirmar envío.** Una unidad precarga el paquete; varias mantienen armado manual. Origen, CP, bultos, servicio y costo se guardan juntos; confirmar renueva la reserva. Actualizar desde el producto por sí solo no guarda ni modifica importes o stock. Los límites de MiCorreo generan avisos aun sin claves.
3. **Cotizador — consulta administrativa preparada.** Consultar tarifa de Correo valida vigencia y muestra el importe para acordarlo manualmente. Sin accesos queda deshabilitado. Falta persistir servicio/evidencia y aplicar una tarifa vigente vinculada a origen, destino y paquete; luego automatizar checkout. Ver [instructivo de integración y emulación](INTEGRACION_CORREO.md).
4. **Mercado Pago automático — código local implementado.** Completar variables, publicar, validar el Webhook firmado en test y homologar antes de production. La ruta nueva responde 503 si está deshabilitada o sin configurar; en test acepta notificaciones firmadas sin escribir en pedidos comerciales. El registro manual del panel continúa sin ejecutar cobros. Ver [pruebas de pagos](PRUEBAS_MERCADO_PAGO.md).
5. **Operación de producción.** Comprobar programador de reservas, backups/restauración, monitoreo, facturación, comunicaciones transaccionales y políticas comerciales. Completar/confirmar estos puntos antes de ampliar ventas.
6. **Mejoras posteriores.** Integración de Mercado Libre, campañas administrables y ampliaciones del catálogo/negocio según prioridad del titular. La asignación automática de CPA requiere evaluar el servicio específico de Correo; no asumir que MiCorreo lo calcula.

Acceso MiCorreo: [solicitud de integración](https://www.correoargentino.com.ar/MiCorreo/public/contact) y [manual API](https://www.correoargentino.com.ar/MiCorreo/public/img/pag/apiMiCorreo.pdf). El titular informó que ya solicitó la integración; no se contactó al proveedor desde esta sesión.

Texto sugerido para la solicitud:

> Ya tengo cuenta MiCorreo y necesito integrar mi ecommerce Órbita, desarrollado en Next.js, para cotizar envíos por API. Solicito credenciales de QA y producción, documentación vigente e indicaciones para obtener el customerId.

## Verificación actual — 7 de diciembre de 2026

**Actualización de pagos — 15/12/2026:** suite de 109 pruebas aprobada y emulación repetida tras los últimos ajustes de pago/stock/reserva. Lint aprobado; build final con TypeScript y standalone aprobado. Las rutas de prueba se verificaron en memoria con base vacía y red bloqueada. Falta verificar credenciales y envío real desde Mercado Pago después de publicar; no se activaron cobros comerciales ni se ejecutaron migraciones. Detalle en [VALIDACIONES.md](VALIDACIONES.md).

**Resultado final de esta optimización:** 100 pruebas aprobadas; ESLint sin advertencias, build y comprobación de acceso anónimo HTTP aprobados. Servicio de pedidos verificado con transacciones simuladas; consulta de producción confirma que el entregado anterior conserva versión, importe, pago y eventos. No hubo migraciones ni escrituras de prueba. Detalle en [VALIDACIONES.md](VALIDACIONES.md). Los puntos siguientes conservan el antecedente de la entrega anterior.

- `npm test`: 93 aprobadas, con 12 casos nuevos de paquete automático y renderizado; esos 12 se repitieron tras el último ajuste de actualización del formulario y aprobaron.
- TypeScript, ESLint y build/standalone finales aprobados. El verificador de acceso anónimo HTTP también aprobó ingreso, pedidos protegidos y vuelta a Clerk. No hay migraciones nuevas.
- Se verificó el pedido existente del SKU MANT.GASA250.NEGRO mediante una consulta de solo lectura: una unidad, sin preparación guardada, con paquete de 500 g y medidas 5 × 140 × 200 cm (alto × ancho × largo). La precarga lo obtiene correctamente y muestra el aviso por el lado de 200 cm. No se modificaron medidas, pedidos ni reservas del negocio.
- La ampliación del antiguo verificador de persistencia no se ejecutó contra la base compartida. Por decisión actual no se creará otra base: se verifica el servicio con transacciones simuladas en memoria. La interacción autenticada del formulario nuevo y la homologación real de Correo siguen sin acreditarse con estas pruebas.

## Verificación anterior — 5 de diciembre de 2026

- `npm test`: 81 pruebas aprobadas. Tras el ajuste de compatibilidad con la preparación guardada se repitieron las 12 pruebas de envíos, aprobadas.
- TypeScript y ESLint aprobados. `npm run build` aprobado con las fuentes finales; genera también el paquete standalone con recursos estáticos.
- `npm run shipping:emulate`: aprobado sin conexión a Correo, sin leer claves y sin escribir en base de datos.
- `npm run test:store:db`: aprobado con fixtures propios retirados. Verificó guardado de varios bultos, repetición concurrente sin duplicación, conservación de importe/stock/vencimiento/DNI, rechazo de versión desactualizada, reserva vencida y cotización con otro origen/CP. La preparación no aparece en el comprobante público.
- No hubo pruebas con credenciales de Correo, emisión de etiquetas, contrataciones ni cobros externos. El formulario nuevo no se recorrió con una sesión administradora en navegador; la validación del guardado fue por el servicio y su prueba de persistencia.
- HTTP standalone: salud, checkout y portada respondieron 200 tras un corte del catálogo, cuya causa inicial no quedó determinada. **Timeout administrativo diagnosticado y resuelto en la comprobación local:** el servidor de prueba se había ligado a `127.0.0.1`, mientras NextURL/Clerk reescribían a `localhost`; la discrepancia generaba una reentrada al servidor. Con binding y origen `localhost`, ingreso y acceso restringido a pedidos responden 200; navegación inicial 307 y vuelta anónima desde Clerk hasta ingreso 200 comprobadas. `npm run test:admin:http` automatiza el arranque, recorrido y cierre, sin sesión Google ni datos comerciales. Detalle en [VALIDACIONES.md](VALIDACIONES.md).
- Trabajo local en `main`; no se publicó ni se confirmó un despliegue de estos cambios en Vercel.

## Verificación anterior — 2 de diciembre de 2026

- `npm test`: **69 pruebas aprobadas**.
- TypeScript (`npx tsc --noEmit`) y ESLint aprobados.
- `npm run test:store:db`: aprobado en la segunda ejecución; registros temporales propios retirados. El primer intento tuvo un error de Prisma no reproducido; se agregó diagnóstico de etapa/código sin mostrar secretos. Su causa no quedó determinada.
- Recorrido local hasta el tercer paso, con dirección escrita sin sugerencias y también después de buscar sin aplicar resultados. Se probó código postal pendiente, regreso entre pasos y vista móvil de 390 × 844 sin desbordamiento ni errores de consola.
- No se confirmó un pedido desde el navegador ni se hicieron cobros. Las pruebas de persistencia usaron únicamente sus registros temporales de desarrollo.
- No se repitió un build completo de producción para los últimos ajustes de checkout. Comprobar el build/despliegue al retomarlo; no confundir los tests locales con esa validación.
- El titular confirmó que buscar dirección volvió a funcionar en el sitio tras el 403. Si reaparece, revisar `NEXT_PUBLIC_SITE_URL` del despliegue antes de modificar controles de origen. Detalle histórico en [VALIDACIONES.md](VALIDACIONES.md).

## Retomar en la otra PC

Seguir [CONTINUAR_EN_OTRA_PC.md](CONTINUAR_EN_OTRA_PC.md), configurar las claves por un canal privado y pegar [PROMPT_CONTINUIDAD.md](PROMPT_CONTINUIDAD.md) en Codex con la carpeta del repositorio abierta.

El código y las migraciones viajan con Git. Los datos siguen en Neon, las imágenes en Cloudinary y las identidades en Clerk. `.env.local`, sesiones y borradores del navegador no viajan con GitHub. No recrear bases, repetir seeds ni actualizar dependencias para cambiar de PC.

Documentos de apoyo: [guía central y planificación](../GUIA_CENTRAL.md), [publicación en Vercel](../publicacion_vercel.md), [Neon y Clerk](CONFIGURAR_NEON_CLERK.md), [Docker/VPS](DESPLIEGUE_DOCKER.md).
