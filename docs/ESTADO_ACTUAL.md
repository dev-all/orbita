# Órbita — estado y continuidad

Fecha de corte: **2 de diciembre de 2026**, Argentina. Preparado para retomar el **3 de diciembre de 2026** desde otra PC.

Este documento resume las decisiones vigentes. Los apartados antiguos de la guía central y del registro de validaciones conservan el historial; si describen otro comportamiento, tomar como referencia este resumen y el código actual.

## Repositorio y entorno

| Elemento | Estado |
| --- | --- |
| Repositorio | https://github.com/dev-all/orbita |
| Rama de trabajo acordada | `main`; remoto `origin` ya configurado |
| Último commit funcional anterior a este documento | `cae54e5` — `fix: checkout flow 4` |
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
| Infraestructura preparada | Migraciones, Docker/standalone y guía para futuro VPS; Vercel y Neon ya utilizados |

### Cierre del checkout

El titular aceptó la interfaz para esta etapa. Se oculta el menú de categorías en checkout, el título es compacto, el subtítulo cambió y no se repite el nombre del paso bajo las pestañas. La nota de reserva está al final del tercer paso.

La ayuda Buscar dirección sugerida está plegada por defecto, debajo de calle/altura. **Se puede continuar con el domicilio escrito sin buscar, aplicar una sugerencia ni marcar revisión manual.** Georef no certifica una vivienda ni completa el código postal. La dirección escrita se distingue de una sugerencia aplicada; los estados históricos se conservan.

Si el comprador no conoce el código postal, se guarda vacío y pendiente. Administración > Pedidos > Confirmar envío permite completarlo/corregirlo y exige revisión explícita, origen, modalidad e importe acordado. Esa operación habilita la coordinación del pago. Los datos personales y el domicilio no aparecen en el comprobante público ni se guardan por la app en almacenamiento persistente del navegador.

### Reservas

Reserva inicial: `1440` minutos, 24 horas. Tras confirmar el envío: `120` minutos, dos horas. Los valores son configurables. Se puede retomar una reserva vencida sin pagos después de verificar precios, stock y confirmación del cliente.

El proceso local `npm run orders:watch` deja de funcionar al apagar la PC. Existe el endpoint protegido `/api/internal/reservations/expire`, pero **no se verificó que un programador externo de producción esté activo**. Revisar este punto antes de depender de liberaciones con ambas PCs apagadas.

## Qué falta y en qué orden retomar

1. **MiCorreo — próximo módulo recomendado.** No hay adaptador de cotización real implementado. Las variables locales `CORREO_API_USERNAME` y `CORREO_API_PASSWORD` estaban sin configurar en la última revisión; no se inspeccionaron secretos de Vercel. Solicitar acceso QA/producción y obtener el `customerId` de la cuenta. Tener cuenta del portal no acredita acceso a la API.
2. **Paquetes y despacho.** Verificar físicamente peso y medidas ya modelados por producto; definir embalajes para varias unidades y pedidos mixtos. Definir qué origen puede atender cada pedido antes de seleccionar una tarifa por precio.
3. **Cotizador.** Empezar por Calcular envío en administración: consultar `/rates`, guardar servicio, importe, vencimiento, origen y paquete; recalcular si cambian. Mantener una salida manual si falta CP, cobertura o el proveedor falla. Mostrarlo automáticamente al comprador después de definir reglas fiables de paquete/origen.
4. **Mercado Pago automático.** Implementar creación/conciliación de pagos y webhooks autenticados e idempotentes. `/api/webhooks/mercadopago` todavía responde 503 deliberadamente; el registro del panel no ejecuta cobros.
5. **Operación de producción.** Comprobar programador de reservas, backups/restauración, monitoreo, facturación, comunicaciones transaccionales y políticas comerciales. Completar/confirmar estos puntos antes de ampliar ventas.
6. **Mejoras posteriores.** Integración de Mercado Libre, campañas administrables y ampliaciones del catálogo/negocio según prioridad del titular. La asignación automática de CPA requiere evaluar el servicio específico de Correo; no asumir que MiCorreo lo calcula.

Acceso MiCorreo: [solicitud de integración](https://www.correoargentino.com.ar/MiCorreo/public/contact) y [manual API](https://www.correoargentino.com.ar/MiCorreo/public/img/pag/apiMiCorreo.pdf). La documentación consultada describe credenciales por ambiente y un cotizador que recibe cliente, CP de origen/destino y peso/medidas del envío. No se solicitaron credenciales ni se contactó al proveedor en nombre del titular.

Texto sugerido para la solicitud:

> Ya tengo cuenta MiCorreo y necesito integrar mi ecommerce Órbita, desarrollado en Next.js, para cotizar envíos por API. Solicito credenciales de QA y producción, documentación vigente e indicaciones para obtener el customerId.

## Verificación realizada al cierre funcional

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
