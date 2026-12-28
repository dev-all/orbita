# Guía central de la tienda y plan de lanzamiento

Integración MiCorreo: [Módulo, configuración y pruebas](docs/MODULO_CORREO.md). Panel de conexión, cotización, agrupación, sucursales y seguimiento en `/admin/configuracion/correo`; incluye ejemplos aislados sin claves. Quedan pendientes accesos, homologación de ambos orígenes y aplicación automática de tarifas verificadas a pedidos.

Administración renovada: [Secciones, criterios de informes y verificación manual](docs/ADMINISTRACION.md). `/admin` abre el panel; el catálogo pasa a `/admin/catalogo`. El sidebar, los detalles laterales y las preferencias visuales utilizan la misma aplicación y la base actual.

Actualización de continuidad: **7 de diciembre de 2026**. Consultar primero [Estado actual y próximos pasos](docs/ESTADO_ACTUAL.md) y [Preparación e integración con Correo](docs/INTEGRACION_CORREO.md). Los pedidos de una unidad reutilizan automáticamente el paquete del producto; varios conservan el armado según su embalaje final. El titular solicitó los accesos; la conexión real de Correo sigue pendiente de homologación. Las secciones de planificación inicial y las actualizaciones siguientes conservan el historial; las decisiones posteriores reemplazan a las anteriores.

Para validar esta entrega, seguir [Cómo probar envíos y acceso administrativo](docs/PRUEBAS_ENVIOS_Y_ACCESO.md): pruebas en memoria, consultas y operaciones comerciales reales sobre la base actual. No crear una base paralela ni ejecutar fixtures contra producción. La gestión incorpora entregados y cierre; [Activar reservas automáticas](docs/RESERVAS_AUTOMATICAS.md) explica el paso pendiente de configuración en GitHub/Vercel.

Crear una tienda propia para Argentina con Next.js y PostgreSQL, empezando con veinte productos de bazar para Navidad. El objetivo es completar primero una compra confiable y administrar pedidos e inventario desde un único panel. La marca debe permitir incorporar ferretería y tecnología después.

Esta guía concentra decisiones, alcance, dependencias y trabajo futuro. Las fechas son una propuesta de organización, no una fecha de entrega comprometida. Cada tarea se marcará completada únicamente cuando exista su resultado verificable. Consultar el estado real del primer hito al final de esta guía.

## Decisiones del negocio

| Tema | Definición | Estado |
| --- | --- | --- |
| Mercado | Argentina; moneda ARS | Confirmado |
| Marca | Nombre, logo y paleta moderna y profesional | Pendiente |
| Catálogo inicial | Veinte productos de bazar con campaña navideña | Confirmado |
| Variantes | Color, tamaño, capacidad o cantidad por juego según producto | Contempladas |
| Abastecimiento | Stock propio y productos que se compran al proveedor por pedido | Confirmado |
| Despacho | San Miguel, Buenos Aires; código postal informado por el usuario: 1643 | Verificar correspondencia con domicilio antes de cotizar |
| Entregas | Reparto a domicilio y envíos nacionales | Confirmado; tarifas y zonas pendientes |
| Atención presencial | Sin local abierto al público | Confirmado; no ofrecer retiro público por defecto |
| Cobros | Mercado Pago | Credenciales de prueba validadas; checkout en revisión, pendiente de confirmar pago y homologar |
| Facturación | Definir circuito con responsable contable | Pendiente antes de operar |
| WhatsApp | Contacto y registro manual de pedidos en el panel | Primera versión propuesta |
| Mercado Libre | Integración y sincronización automáticas después del lanzamiento | Confirmado |
| Redes sociales | Canal de marketing | Contenido, cuentas y campañas pendientes |
| Desarrollo | Neon Free; aplicación local. Vercel Hobby condicionado a uso personal no comercial | Ver sección de entornos |

## Arquitectura propuesta

- Next.js 16 con App Router, React 19 y TypeScript estricto. Seleccionar versiones estables con parches de seguridad vigentes al instalar.
- Tailwind CSS v4 y componentes shadcn/ui para interfaz adaptable a teléfonos.
- PostgreSQL en Neon con Prisma y migraciones versionadas.
- Zod para validar datos recibidos por el servidor.
- Zustand para el carrito; el servidor vuelve a calcular importes y disponibilidad.
- Clerk como opción inicial para administradores; autorización por rol comprobada en servidor. Compra como invitado.
- Mercado Pago mediante una capa de integración, con credenciales separadas por ambiente.
- Correo Argentino mediante un adaptador que permita desarrollar con respuestas de prueba.
- Imágenes fuera de PostgreSQL: archivos locales de demostración al comenzar; almacenamiento de objetos por definir antes de publicar el catálogo real.
- Correo transaccional y monitoreo por definir antes de producción.

El repositorio de Sonny Sangha queda como referencia funcional. No se clonará ni reutilizará su código como base comercial bajo este plan; su licencia y hallazgos técnicos quedaron identificados en la auditoría previa.

## Entornos y planes gratuitos

### Desarrollo sin gasto de infraestructura

Ejecutar Next.js en la computadora y conectar a Neon Free. Usar únicamente datos ficticios, claves de prueba y un dataset de demostración. No es necesario contratar Vercel para desarrollar.

Neon publica un plan Free de USD 0 con 100 CU-horas mensuales por proyecto y 1 GB de almacenamiento PostgreSQL por proyecto. Es una capacidad inicial adecuada para probar veinte productos, según el volumen de uso; revisar consumos y límites antes de habilitar integraciones continuas. Las imágenes no se guardarán como binarios en la base de datos.

Fuente: [planes de Neon](https://neon.com/pricing), consultados el 22 de noviembre de 2026.

### Vercel y la condición de uso comercial

Vercel Hobby está restringido al uso personal no comercial. Un despliegue destinado al negocio no se considera automáticamente permitido porque sea de desarrollo, esté oculto o todavía no cobre. Hobby solo se contempla para un prototipo personal no comercial que cumpla sus condiciones; para desplegar el desarrollo comercial, utilizar Pro o confirmar expresamente la elegibilidad con Vercel.

La decisión para avanzar sin gasto es desarrollo local más Neon Free, manteniendo la aplicación preparada para Vercel. No se contratarán planes ni se crearán despliegues como parte de esta documentación.

Fuentes: [Hobby](https://vercel.com/docs/plans/hobby), [uso permitido](https://vercel.com/docs/limits/fair-use-guidelines), [condiciones de Vercel](https://vercel.com/legal/terms).

### Separación de datos

Decisión vigente del titular (7/12/2026): continuar con la base de producción existente, sin crear otra base en paralelo. Las pruebas automáticas usan memoria y emulación sin escrituras comerciales. No ejecutar seeds ficticios, resets ni verificadores con fixtures contra esta base. Los secretos se mantienen fuera de Git. Un backup independiente y su restauración siguen pendientes de verificación.

## Alcance de la primera versión

1. Portada, categorías, colección de Navidad, buscador y filtros básicos.
2. Producto con imágenes, variantes, precio, disponibilidad y plazo de preparación.
3. Carrito y checkout como invitado con validación del servidor.
4. Cotización de entrega según origen, destino y paquete, cuando exista acceso al proveedor; tarifas simuladas claramente identificadas solo en desarrollo.
5. Mercado Pago con estados pendiente, aprobado y rechazado, además de conciliación y manejo de notificaciones repetidas.
6. Confirmación de compra y consulta del pedido mediante un mecanismo seguro, sin exponer datos por un identificador predecible.
7. Administración de productos, variantes, proveedores, existencias, pedidos y preparación de envíos.
8. Registro manual de pedidos de WhatsApp con el mismo inventario y una referencia de pago verificable. Abrir WhatsApp no crea una venta ni reserva stock.
9. Política de privacidad, condiciones de compra, entregas, cambios y devoluciones adecuadas al negocio, revisadas antes de publicar.

Mercado Libre automático, IA y automatización fiscal no forman parte de la primera versión. El circuito de facturación sí debe estar definido para operar aunque inicialmente sea manual.

## Stock propio y compra al proveedor

Cada variante tendrá un SKU único y una política de abastecimiento. En una primera versión, la compra al proveedor se organizará con recepción y despacho desde San Miguel; el despacho directo del proveedor se deja para otra etapa.

| Modalidad | Disponibilidad | Flujo previsto | Condición para vender |
| --- | --- | --- | --- |
| Stock propio | Unidades físicas menos reservas vigentes | Reservar al iniciar el pago; confirmar salida al aprobar; liberar al vencer o cancelar según estado conciliado | Existencias suficientes |
| Bajo pedido | Disponibilidad confirmada del proveedor | Informar plazo; confirmar proveedor y precio antes de habilitar el cobro; registrar compra y recepción | No publicar disponibilidad ilimitada ni cobrar sin confirmación |
| Mixta | Prioridad a stock físico; excedente bajo pedido si está habilitado | Calcular por variante y cantidad; mostrar el plazo mayor del carrito | Confirmar todos los artículos antes de cobrar |

El panel registrará proveedor, SKU del proveedor, costo de referencia, fecha de confirmación y plazo estimado. La tienda mostrará disponibilidad y plazos de manera explícita.

Precio, nombre, variante y condiciones de entrega se conservarán en el pedido como fotografía de la compra. Los importes se almacenarán en centavos. Los eventos de pago repetidos no deben duplicar pedidos, cobros registrados ni movimientos de stock.

La estrategia de reservas debe contemplar pagos pendientes, vencimiento y aprobaciones tardías. Si un pago se aprueba cuando el stock ya no está reservado, el pedido pasa a revisión para resolver abastecimiento o devolución, sin prometer disponibilidad inexistente.

## Datos iniciales de demostración

El seed de catálogo se implementará con claves estables y operaciones repetibles para evitar duplicados. Un seed separado cargará escenarios de clientes, pedidos y pagos solo en desarrollo. Los datos reales nunca se reemplazarán silenciosamente al repetir una carga.

### Veinte productos propuestos

| SKU base | Producto de muestra | Variante orientativa |
| --- | --- | --- |
| BAZ-001 | Juego de platos playos | Color y cantidad por juego |
| BAZ-002 | Juego de platos de postre | Color y cantidad por juego |
| BAZ-003 | Juego de bowls | Capacidad y color |
| BAZ-004 | Fuente rectangular | Tamaño |
| BAZ-005 | Ensaladera | Capacidad |
| BAZ-006 | Bandeja para servir | Tamaño y color |
| BAZ-007 | Tabla para picada | Tamaño |
| BAZ-008 | Juego de vasos | Capacidad y cantidad |
| BAZ-009 | Juego de copas | Capacidad y cantidad |
| BAZ-010 | Jarra para bebidas | Capacidad |
| BAZ-011 | Botella para agua | Capacidad y color |
| BAZ-012 | Juego de cubiertos | Cantidad de piezas |
| BAZ-013 | Mantel para mesa | Medida y color |
| BAZ-014 | Camino de mesa navideño | Medida y diseño |
| BAZ-015 | Juego de individuales | Color y cantidad |
| BAZ-016 | Servilletas de tela | Color y cantidad |
| BAZ-017 | Aros para servilletas | Color y cantidad |
| BAZ-018 | Azucarera | Capacidad y color |
| BAZ-019 | Frasco hermético | Capacidad |
| BAZ-020 | Recipiente para alimentos | Capacidad |

Las variantes generan SKU propios. Los veinte productos padre no equivalen a veinte unidades ni necesariamente a veinte variantes.

Cada registro contendrá descripción, categoría, slug, imágenes ilustrativas, precio ARS, stock ficticio, política de abastecimiento, peso y medidas de paquete de prueba. Ningún precio, certificación, material o disponibilidad de muestra se publicará como dato real sin validación.

También se incluirán casos de stock agotado, bajo pedido, carrito mixto, pago pendiente/rechazado/aprobado, notificación duplicada y envío no disponible. Se entregará una plantilla CSV para completar catálogo real y reglas de importación sin secretos ni datos personales innecesarios.

## Cronograma propuesto tipo Gantt

S1: 23 al 29 de noviembre. S2: 30 de noviembre al 6 de diciembre. S3: 7 al 13 de diciembre. S4: 14 al 20 de diciembre de 2026. Posterior: después de estabilizar la tienda. La puesta en marcha depende del catálogo real, medios de cobro, logística y facturación; no queda comprometida una fecha de apertura.

Leyenda: **■** trabajo previsto; **◆** hito condicionado a validación. El Gantt representa la planificación; el estado de implementación se registra por separado al final de la guía.

| ID | Frente | S1 | S2 | S3 | S4 | Posterior | Depende de |
| --- | --- | :---: | :---: | :---: | :---: | :---: | --- |
| T01 | Nombre, paleta y propuesta visual | ■ | | | | | Decisión del titular |
| T02 | Proyecto, Git, versiones y entornos | ■ | | | | | Plan de despliegue |
| T03 | Modelo de datos y migraciones | ■ | ■ | | | | Reglas de abastecimiento |
| T04 | Seeds y plantilla de catálogo | ■ | ■ | | | | T03 |
| T05 | Catálogo, producto, variantes y carrito | | ■ | ■ | | | T01, T03, T04 |
| T06 | Panel y pedidos de WhatsApp | | ■ | ■ | | | T03, autenticación |
| T07 | Mercado Pago y conciliación | | ■ | ■ | | | Credenciales y T03 |
| T08 | Correo y reglas de reparto local | ■ | ■ | ■ | | | CP, paquetes y acceso API |
| T09 | Catálogo real y circuito de facturación | ■ | ■ | ■ | | | Titular y proveedores |
| T10 | Compra completa, reservas y pruebas | | | ■ | ■ | | T05 a T09 |
| T11 | Apertura controlada | | | | ◆ | | Criterios de lanzamiento |
| T12 | Correcciones y seguimiento | | | | ■ | ■ | T11 |
| P01 | Sincronización con Mercado Libre | | | | | ■ | Inventario estable y acceso API |
| P02 | Marketing y medición avanzada | | | | | ■ | Marca y eventos validados |
| P03 | Automatización de facturación | | | | | ■ | Circuito fiscal definido |
| P04 | Agentes e IA | | | | | ■ | Catálogo y permisos confiables |
| P10 | Trasladar la liberación de reservas al VPS | | | | | ■ | VPS disponible, acceso y validación del proceso actual |

Este cronograma contempla tareas en paralelo cuando no dependen entre sí; no implica agentes adicionales ni trabajo ya ejecutado. Si falta una credencial, el adaptador se desarrolla con pruebas simuladas y su validación real permanece pendiente.

## Trabajo posterior al lanzamiento

| ID | Trabajo | Resultado esperado | Prioridad |
| --- | --- | --- | --- |
| P01 | Mercado Libre: autorización, vínculo SKU-publicación, variantes, notificaciones, sincronización y conciliación | Ventas y existencias consistentes, con reintentos y manejo de conflictos | Alta |
| P02 | Campañas en redes, enlaces medibles, catálogo social y consentimiento para analítica | Atribuir visitas y compras sin duplicar eventos | Alta |
| P03 | Integración de facturación y conciliación contable | Emisión y seguimiento según circuito validado | Alta |
| P04 | Asistente de productos y consultas seguras de pedidos | IA con permisos, límites de costo y evaluación | Media |
| P05 | Cuenta de cliente y recuperación de carritos | Historial seguro y comunicaciones autorizadas | Media |
| P06 | Automatización de compras al proveedor y despacho directo | Disponibilidad y plazos sincronizados por origen | Media |
| P07 | Etiquetas y seguimiento automático de Correo | Operación de despacho con menos carga manual | Media |
| P08 | Ferretería y tecnología | Nuevos atributos, garantías, categorías y contenido real | Según negocio |
| P09 | Capacidad, recuperación y monitoreo ampliados | Responder al volumen real con restauraciones comprobadas | Según uso |
| P10 | Reservas automáticas en VPS — pendiente, al preparar ese despliegue | Proceso independiente del panel, reinicio automático, monitoreo y cambio desde GitHub Actions sin interrupción; conservar la base de producción actual | Alta al preparar VPS |

**P10 — criterio de cierre:** verificar una ejecución automática con el panel cerrado y después de reiniciar el VPS, comprobar el indicador del panel y retirar el programador anterior únicamente cuando el nuevo esté validado. No crear pedidos ficticios para esta comprobación. Instructivo y opciones en [Docker/VPS](docs/DESPLIEGUE_DOCKER.md#reservas-en-vps-p10). No requiere cambiar los plazos de reserva ni la base de datos. Hasta entonces, mantener la programación actual de GitHub Actions una vez verificada su activación.

Decisión del titular del **11/12/2026**: liberación de reservas aceptada para la primera etapa; la frecuencia se reevaluará al pasar al VPS. Se mantiene el programador actual y se continúa con pagos automáticos mientras se esperan los accesos de Correo. No se requiere resolver ahora los intervalos de GitHub para continuar el desarrollo.

Para preparar pagos, seguir [Crear la aplicación de Órbita en Mercado Pago](docs/CONFIGURAR_MERCADO_PAGO.md). El receptor y la corrección de firma están implementados. La prueba principal ahora se inicia desde Administración → Pedidos → Probar una compra completa: usa el formulario habitual y un pedido marcado Prueba en la misma base, sin modificar stock físico ni ventas reales. Requiere modo test, `MERCADOPAGO_TEST_ORDERS_ENABLED=true`, sesión administrativa y publicar la versión nueva. Seguir [Prueba del flujo de pago](docs/PRUEBA_FLUJO_PAGO.md). El ensayo aislado de la API queda como diagnóstico opcional; no sustituye la verificación de un pedido y su comprobante.

**15/12/2026 — pagos:** implementados localmente el receptor firmado de Orders, el enlace del total confirmado desde el comprobante, la conciliación transaccional de acreditación/stock y las incidencias para revisión. El titular obtuvo las claves; falta completar el entorno local, publicación y homologación real. `MERCADOPAGO_ENV` queda disabled por defecto; test solo valida notificaciones sin escrituras comerciales. Producción exige credenciales e IDs de vendedor/aplicación. No se crean otras bases ni se ejecutan cobros de prueba sobre pedidos comerciales. Seguir [Pruebas de Mercado Pago](docs/PRUEBAS_MERCADO_PAGO.md).

Hasta integrar Mercado Libre, registrar sus ventas manualmente en el panel o separar un cupo de inventario para ese canal. No asumir que la tienda detectará ventas externas automáticamente.

## Condiciones para lanzar

- [ ] Marca y dominio elegidos; revisión de disponibilidad realizada.
- [ ] Veinte productos reales revisados: fotos autorizadas, variantes, precios, stock, paquetes y plazos.
- [ ] Código postal y origen de despacho confirmados con el domicilio real.
- [ ] Cuenta de Mercado Pago del titular configurada; pruebas y transición a producción verificadas.
- [ ] Disponibilidad del proveedor confirmada para productos bajo pedido.
- [ ] Entrega cotizada y confirmada antes del pago; sin tarifas simuladas en producción.
- [ ] Circuito de facturación y atención de cambios/devoluciones definidos.
- [ ] Autorización administrativa, protección de datos y secretos comprobadas.
- [ ] Webhook repetido, pago pendiente, cancelación y aprobación tardía probados.
- [ ] Validación de tipos, lint y build completados, más pruebas del flujo comercial crítico.
- [ ] Hosting permitido para uso comercial; conexiones de la base actual verificadas y previews sin escrituras automáticas de prueba.
- [ ] Backup y restauración comprobados; registros de errores disponibles.
- [ ] Seeds ficticios excluidos de producción y compra controlada de extremo a extremo validada.

## Próximas acciones

1. Elegir una dirección entre las tres [propuestas de marca](docs/MARCA.md); Órbita se usa provisionalmente en la interfaz.
2. Comprobar correspondencia del CP 1643 con el domicilio de despacho y definir reparto local.
3. Validar la primera versión local y conectar una base Neon de desarrollo.
4. Configurar y validar el acceso de Clerk y Neon; después implementar pedidos y reservas.
5. Conectar y verificar Mercado Pago, Correo y correo transaccional, sin inventar credenciales.

## Registro de decisiones

| Fecha | Decisión |
| --- | --- |
| 22 nov 2026 | Registrar San Miguel y CP 1643 como origen informado, sujeto a comprobación logística |
| 22 nov 2026 | Contemplar stock propio y compra al proveedor; no asumir despacho directo inicial |
| 22 nov 2026 | Posponer sincronización automática con Mercado Libre y documentar sus dependencias |
| 22 nov 2026 | Elegir Neon Free para desarrollo; condicionar Vercel Hobby a sus términos y mantener alternativa local gratuita |
| 22 nov 2026 | Crear esta guía como referencia central; todas las implementaciones continúan pendientes |
| 22 nov 2026 | Autorizar comienzo del desarrollo desde cero y preparación del instructivo Docker |
| 22 nov 2026 | Usar npm y un único package-lock en el proyecto nuevo; nombre Órbita provisional |

## Estado del primer hito local

| Área | Implementación | Validación |
| --- | --- | --- |
| Git | main inicial y rama feat/local-setup; sin remoto | Repositorio inicializado |
| Marca | Tres propuestas documentadas; Órbita provisional | Elección del titular pendiente |
| Catálogo | Veinte productos, cuarenta variantes, búsqueda, filtros y ficha | Ver informe técnico |
| Carrito | Persistencia local y revisión de cantidades/precios en servidor | Ver informe técnico |
| Checkout | Cotización simulada; no cobra, reserva ni crea pedidos | Prueba local; integración real pendiente |
| Administración | Editor de variantes existentes, borradores locales y guardado transaccional con auditoría | Acceso y guardado real confirmados por el titular; fotos confirmadas por el titular; alta de productos y variantes implementada |
| PostgreSQL | Esquema Prisma, seed protegido y migraciones | Neon conectado; seis migraciones aplicadas, sin repetir el seed |
| Docker | Dockerfile, Compose e [instructivo para principiantes](docs/DESPLIEGUE_DOCKER.md) | Motor local inactivo; imagen sin validar |
| Integraciones | Clerk instalado, lista de administradores y guía de Neon; pagos bloqueados | Clerk, Neon y Cloudinary configurados; Mercado Pago y Correo pendientes |

Los resultados concretos de los comandos y las limitaciones se conservan en [validaciones](docs/VALIDACIONES.md). El prototipo no equivale a una tienda habilitada para vender.

El primer hito pasó tipos, lint, nueve pruebas de reglas comerciales y build de producción. Se comprobaron rutas HTTP y el recorrido del carrito en escritorio y móvil. Queda mantenimiento de la cadena de lint por la compatibilidad de los plugins de Next.js con ESLint 10.

## Cómo mantener la guía

Para trasladar el desarrollo, seguir [Continuar en otra PC](docs/CONTINUAR_EN_OTRA_PC.md) y utilizar el [prompt de continuidad](docs/PROMPT_CONTINUIDAD.md). Los secretos locales y los borradores del navegador no se transfieren con Git. La base existente en Neon se conserva.

Actualizar estados, dependencias y fechas al cerrar cada hito. Registrar aquí los cambios de alcance y enlazar los documentos específicos cuando existan. No marcar una integración completa por disponer solo de un mock ni guardar claves o datos personales en esta guía.

## Segundo hito de administración

23 de noviembre de 2026: se implementó el editor de productos y variantes existentes. En demostración guarda, restaura y descarta borradores por navegador; no cambia la tienda pública. En PostgreSQL exige una sesión Clerk cuyo ID figure en ADMIN_USER_IDS, valida la versión, protege el inventario reservado y registra auditoría y movimientos en una transacción.

Trece pruebas automáticas y cinco escenarios de persistencia en PGlite efímero aprobados. El guardado y recuperación de borrador se probaron en navegador. La autenticación externa y las escrituras en Neon quedan pendientes de completar las variables locales; no se crearon cuentas ni se inventaron claves. Seguir [configuración de Neon y Clerk](docs/CONFIGURAR_NEON_CLERK.md).

La paleta actual de Órbita fue confirmada; el nombre continúa provisional. El alta de productos y variantes ya está implementada. Proveedores y reservas para abastecimiento bajo pedido siguen pendientes; los pedidos de WhatsApp con reserva de stock propio ya están implementados. El módulo de fotos se incorporó el 27 de noviembre; falta configurar y comprobar su almacenamiento externo.

## Neon conectado

Se verificaron las dos conexiones de la misma base, sin registrar credenciales. La rama denominada production se usa por ahora como desarrollo por decisión del titular. Se aplicaron las tres migraciones y el seed: veinte productos, cuarenta variantes y tres pedidos ficticios. CATALOG_SOURCE=database quedó activado únicamente en .env.local, que está excluido de Git.

Las tablas de catálogo y auditoría están presentes. Se añadió un ajuste optativo de red para Node en esta computadora, manteniendo TLS. Clerk y ADMIN_USER_IDS ya están configurados. El titular confirmó ingreso y guardado real desde el panel.


## Fotos y videos de productos

27 de noviembre de 2026: el panel incorpora hasta ocho fotos por producto, portada por orden, descripción y selección de variante. Cloudinary sirve los archivos y PostgreSQL conserva sus referencias; la arquitectura permite mantener el proveedor al migrar a un VPS. El titular configuró Cloudinary y confirmó el funcionamiento de la gestión de imágenes. La carga externa requiere su configuración y una prueba de subida, publicación y recuperación; no se considera verificada por las pruebas locales.

Cada producto también admite un enlace a un reel o publicación de Instagram. Se abre en una pestaña nueva, sin reproductor incrustado ni claves de Meta. La configuración y el uso se describen en [Fotos e Instagram](docs/CONFIGURAR_NEON_CLERK.md#fotos-e-instagram).

La migración ProductImage no modifica el catálogo existente. Las fotos retiradas se conservan para recuperación. Quedan pendientes limpieza física de archivos sin uso, respaldo de medios y validación real del módulo con la cuenta del titular. También se mejoraron las notificaciones del panel con cierre, estados de error y confirmación del producto actualizado.


## Alta de productos y carga navideña

27 de noviembre de 2026: Nuevo producto crea una ficha oculta y su primera variante, con URL estable, stock inicial y auditoría. El editor permite agregar variantes, modificar SKU, precio y existencias, y ocultarlas conservando historial y reservas. Los SKU son únicos en toda la tienda sin distinguir mayúsculas. El catálogo público excluye variantes ocultas y productos sin variantes disponibles para mostrar.

La publicación de productos reales requiere foto, datos del paquete y precios positivos de variantes visibles. Los borradores admiten precio y paquete pendientes; no se ofrecen gratuitamente ni aparecen en la tienda. Para ocultar un artículo existente se desmarca Publicado y se guarda.

Por pedido del titular se cargaron cincuenta propuestas de surtido navideño como borradores ocultos: doce de vajilla, quince de mesa, quince de cocina y ocho de organización. No son un ranking comprobado de ventas ni un inventario disponible. Se conservaron las veinte fichas y las imágenes anteriores. La base contiene setenta productos después de la carga, con cincuenta nuevos pendientes de precio, proveedor, características y fotografías reales.

Seguir [Crear productos y administrar variantes](docs/CONFIGURAR_NEON_CLERK.md#crear-productos-y-administrar-variantes) y completar [la hoja de trabajo navideña](data/catalogo-navidad-50.csv). Pedidos y reservas de stock propio ya están implementados; el hito siguiente es integrar y conciliar Mercado Pago antes de habilitar cobros automáticos. La limpieza física de imágenes y los respaldos continúan pendientes.


## Pedidos y reservas de stock propio

27 de noviembre de 2026: se incorporó `/admin/pedidos` con creación de pedidos de WhatsApp, datos de cliente y entrega, costos de envío acordados, vencimientos e historial. Los precios y condiciones se conservan al crear. Las reservas son atómicas y los reintentos no duplican efectos. El inventario reservado no puede venderse a otro pedido ni sobrescribirse desde un editor desactualizado.

El circuito operativo es pendiente de pago, pago registrado, preparación, despacho y entrega. Los pagos tardíos pasan a revisión para asignar stock disponible o gestionar una devolución. La cancelación antes del despacho libera o restituye unidades según corresponda; una devolución de dinero queda señalada hasta registrarse como verificada en Mercado Pago. No se ejecutan movimientos de dinero desde este módulo.

La sexta migración agrega estado de reserva, versión, claves de solicitud e historial de pedidos; el email del cliente es opcional y se conservan los datos anteriores. Las tres muestras antiguas no se convierten en reservas reales. La creación bajo pedido, los despachos parciales, las devoluciones físicas después del despacho y la facturación continúan pendientes.

Los vencimientos tienen revisión desde el panel, un proceso local/VPS y una ruta protegida para programarlos en otro hosting. Su configuración y el circuito de prueba están en [Pedidos de WhatsApp y reservas](docs/CONFIGURAR_NEON_CLERK.md#pedidos-de-whatsapp-y-reservas). Mercado Pago automático, Correo y correos transaccionales siguen como dependencias externas.

## Optimización y solicitudes de tienda — 28 de noviembre de 2026

El catálogo muestra precios con centavos y selecciona una variante disponible. Los artículos con varias presentaciones llevan a elegirla antes de agregar. Los filtros se conservan en la dirección de la página. El carrito vuelve a consultar precios y disponibilidad, señala productos retirados y exige aceptar precios modificados.

El panel tiene navegación propia, sin el carrito de clientes. El editor incorpora guardado visible, avisos por campo y confirmación al cambiar de ficha o salir mediante enlaces con cambios pendientes. Recargar o cerrar la página activa el aviso del navegador. El botón Atrás del navegador dentro de la aplicación todavía requiere revisión específica: no se presenta como protegido por completo.

Se incorporó una solicitud de compra real sin cobro automático: selección → datos de entrega → reserva de dos horas → envío a cotizar → confirmación del costo por el operador → pendiente de pago. El operador usa Pedidos para confirmar el envío; la reserva se renueva otras dos horas. El cliente consulta el estado mediante un enlace privado, sin exponer teléfono ni domicilio en ese comprobante. No se envía todavía un mensaje automático de WhatsApp ni un correo.

La séptima migración `20261128000000_store_checkout` conserva los datos anteriores y agrega la cotización pendiente, el acceso privado y el límite de solicitudes. En desarrollo se activó `PUBLIC_CHECKOUT_ENABLED=true`; las plantillas lo mantienen desactivado. Solo se aceptan productos reales, publicados, con precio y stock propio disponibles. Las muestras y los borradores navideños no generan ventas reales.

Próximos pasos en orden: completar una ficha comercial real y verificar visualmente el recorrido; integrar Mercado Pago en prueba con conciliación; obtener acceso de Correo Argentino para cotización automática; completar facturación, mensajes transaccionales, respaldo y pruebas operativas; preparar el lanzamiento. El envío sigue requiriendo una cotización del operador hasta disponer de una integración comprobada con el transportista.

## Catálogo comercial y optimización operativa — 28 de noviembre de 2026

El titular confirmó que los productos existentes son reales. Esta decisión reemplaza su clasificación anterior como muestras. Se quitaron la marca interna y el aviso añadido por el seed a veinte fichas, con auditoría. Se conservaron precios, stock, fotos, estados de publicación y características existentes; no se publicaron automáticamente los cincuenta borradores incompletos. Los pedidos históricos de prueba siguen separados y no se convirtieron en ventas.

La tienda, las fichas y la ayuda ya no presentan los productos como ficticios. Cuando falta una foto, se informa únicamente que está pendiente. La ayuda explica el uso de los datos de entrega. Se retiró el cierre simulado y su endpoint devuelve 410; las solicitudes reales conservan cotización de envío previa al pago.

La reserva inicial configurable es de 24 horas (STORE_RESERVATION_MINUTES=1440) y la reserva posterior a confirmar el envío es de dos horas (PAYMENT_RESERVATION_MINUTES=120). El comprobante muestra la fecha exacta de vencimiento. No se prometió un horario de atención inexistente. Retomar solicitud está disponible para reservas vencidas sin pagos: exige confirmación del cliente, artículos publicados, precios iguales a los acordados y stock suficiente. Si cambió un precio, se exige una nueva solicitud acordada con el cliente. La renovación queda auditada y no duplica reservas.

Pedidos incorpora reservas próximas a vencer, estado del proceso de liberación y contacto por WhatsApp con mensaje preparado. El operador revisa y envía el mensaje desde WhatsApp; la aplicación no lo envía automáticamente. La octava migración agrega OperationHealth y un índice para limpiar límites vencidos. El indicador distingue revisiones del panel de un proceso automático: abrir el panel no hace aparecer como activo un proceso detenido.

El carrito vuelve a comprobarse al abrirlo, al volver a la pestaña y cada minuto mientras esté visible. Solo se consultan los productos involucrados y se envían campos públicos explícitos. Checkout y comprobante dejaron de depender de cargar el catálogo completo. La recuperación busca la solicitud anterior antes de repetirla y tras una respuesta interrumpida; solo se conserva un identificador privado y la firma de los artículos en la sesión, sin persistir los datos del cliente.

Los límites de solicitudes se aplican por navegador y, detrás de un proxy configurado, también por dirección de origen. En desarrollo hay un techo general adicional. La recepción de nuevas solicitudes en producción queda pausada si no hay un proxy confiable configurado: no activar CHECKOUT_TRUST_PROXY hasta comprobar que reemplaza los encabezados de origen. Se mantiene la protección contra solicitudes de otros sitios.

Se añadió protección de Atrás/Adelante para las entradas internas registradas desde la carga de la aplicación, conservando el estado del enrutador. El cierre o salida a otro documento sigue usando el aviso del navegador. Verificar también en los navegadores y teléfonos que se usarán para operar.

Siguen pendientes de integración externa: cobros automáticos de Mercado Pago, tarifas de Correo Argentino, facturación y mensajes transaccionales. Antes de ventas abiertas, verificar respaldo/restauración y políticas de atención y datos. El mantenimiento local requiere mantener activo el proceso de vencimientos; la supervisión del panel no sustituye el programador del alojamiento.

## Estabilidad del desarrollo local

28 de noviembre de 2026: se diagnosticó un bucle de recarga del navegador provocado por reinicios HMR de un chunk de entrada sin cambios de código. Regenerar el estado de desarrollo eliminó las órdenes repetidas; se desactivó la caché persistente de Turbopack solo para desarrollo para evitar reutilizar ese estado. Los temporales anteriores quedaron respaldados dentro de .next. Las comprobaciones de inicio/catálogo, tipos y lint aprobaron. Si una pestaña estaba abierta durante el reinicio, actualizarla una vez con Ctrl+F5 para descartar archivos anteriores. Ver evidencia y límites de la observación en docs/VALIDACIONES.md.

## Guardado de productos con latencia

28 de noviembre de 2026: el guardado administrativo pasó del límite implícito de cinco segundos a un máximo explícito de treinta segundos, después de reproducir el vencimiento con una prueba aislada. Se evitan escrituras repetidas de fotos y variantes sin modificaciones, conservando la protección del inventario y el historial. El nuevo chequeo npm run test:admin-save:db usa el servicio con su configuración real y simula una conexión lenta; los chequeos anteriores con transacción externa no detectaban este caso. Si vence una operación, conservar el formulario y reintentar; las fotos ya subidas permanecen en la biblioteca. Ver evidencia en docs/VALIDACIONES.md.

## Recuperación ante cortes de conexión

28 de noviembre de 2026: se distinguió el vencimiento de apertura de una conexión del vencimiento de una transacción de edición. El catálogo reintenta una sola lectura ante un corte transitorio y deja de intentarlo si vuelve a fallar. La pantalla de error solicita nuevamente los datos al pulsar Intentar de nuevo. Las operaciones que guardan, reservan o cobran no se repiten automáticamente. Se conservan TLS y las credenciales actuales. No se atribuyó el corte a suspensión de Neon sin evidencia; las comprobaciones posteriores de conexión funcionaron. Ver medidas, pruebas y límites en docs/VALIDACIONES.md.

## Campañas en la cabecera

28 de noviembre de 2026: el bloque principal del inicio es un carrusel independiente de la franja de beneficios. Incluye tres campañas editoriales, controles de navegación, teclado, deslizamiento táctil y reproducción automática opcional. No cambia precios ni aplica descuentos. La campaña de Navidad deja de seleccionarse al vencer su fecha. Configuración inicial en src/lib/campaigns.ts; la gestión de campañas e imágenes desde el panel queda pendiente de la preferencia consultada al titular. La revisión de escritorio en Chrome aprobó y las pruebas automatizadas contemplan vigencia y navegación.

## Búsqueda directa de productos

28 de noviembre de 2026: el buscador de la cabecera abre /buscar?q=... y presenta directamente la grilla de coincidencias, sin campañas ni secciones de descubrimiento encima. Conserva la consulta visible, permite filtrar por categoría, disponibilidad y precio, e informa cuando no hay coincidencias. Una búsqueda vacía muestra todos los productos publicados. Los enlaces anteriores /?q=... se redirigen conservando los filtros. No cambia datos del catálogo.

## Instructivo de publicación en Vercel

La guía paso a paso está en [publicacion_vercel.md](publicacion_vercel.md). Incluye GitHub/main, Neon, variables por entorno, Clerk, Google OAuth y Público externo, autorización administrativa, migraciones, reservas programadas, validación y diagnóstico de los errores observados. Actualizada el 29 de noviembre de 2026. Distingue las comprobaciones realizadas de los pasos aún pendientes de configuración.

## Envíos y puntos de despacho — 29 de noviembre de 2026

El titular confirmó que el envío siempre está a cargo del comprador y que este podrá elegir entre Correo Argentino — Sucursal San Miguel (B1663) y Correo Argentino de Av. Antártida Argentina 1100, Ciudad Autónoma de Buenos Aires (C1104). Se reemplaza el origen de referencia anterior 1643 por 1663. La última aclaración es que todavía no dispone de acceso a la API; no se consideran activas cotizaciones, etiquetas ni contratación automática.

El componente compartido ShippingInformation informa ambos puntos en ayuda, ficha de producto y revisión de compra. El formulario permite elegir shippingOriginId y el servidor valida que sea san-miguel o caba-retiro. Se conserva en el JSON de entrega del pedido y se muestra en la administración. Las solicitudes anteriores sin origen se mantienen compatibles y el panel indica A confirmar. No se requiere migración. Los puntos de despacho no se presentan como locales o puntos de retiro de Órbita.

La cotización continúa a cargo del equipo antes del pago; no se anuncia una tarifa ni un plazo de transporte inventados. Próximo trabajo: gestionar credenciales específicas de integración, verificar los identificadores operativos de ambos puntos, completar embalajes y conectar la cotización según origen elegido, destino y bultos. Mantener el costo a cargo del comprador.

## Validación operativa — 2 de diciembre de 2026

El titular acepta el catálogo comercial para la primera etapa y confirma el inicio de sesión con Google funcionando. Estos puntos dejan de estar pendientes de confirmación para esa etapa.

Al intentar probar el mantel Horizon Negro, /checkout muestra la pausa de solicitudes. La revisión pública confirmó que el endpoint responde 503 en el control previo de CATALOG_SOURCE/PUBLIC_CHECKOUT_ENABLED, antes de procesar datos o reservar. El catálogo real está publicado; revisar PUBLIC_CHECKOUT_ENABLED=true en Production de Vercel y CHECKOUT_TRUST_PROXY=true, luego redeploy. La ficha del mantel muestra la variante 200 × 140 cm en stock con cinco disponibles al momento de la consulta; no se atribuye esta pausa a falta de stock. No se crearon pedidos ni reservas en la comprobación. El recorrido completo permanece pendiente hasta habilitar y probar esa configuración.

## Formulario de solicitud — 2 de diciembre de 2026

Datos personales y domicilio separados, DNI y email obligatorios para nuevas solicitudes de tienda, validación de nombres con letras y espacios, ejemplo de teléfono y errores accesibles por campo. El DNI se conserva en la entrega privada y no en el comprobante público. Las validaciones también se aplican en el servidor. No se implementó una supuesta validación postal por API: se confirmó que la integración de Correo se anuncia gratuita, pero requiere credenciales y no equivale a certificar un domicilio. Ver evidencia y límites en docs/VALIDACIONES.md.

## Domicilio estructurado y sugerencias — 2 de diciembre de 2026

Se implementó provincia/localidad seleccionable con calle, altura, piso y departamento separados. Georef ofrece sugerencias por acciones explícitas del comprador. La búsqueda utiliza el identificador de localidad censal para evitar confundir, por ejemplo, San Miguel con San Miguel del Monte. Solo se aplican los datos al confirmar una sugerencia; se conserva la alternativa manual con revisión del equipo si el servicio falla, no hay coincidencias o se usa S/N. Modificar los datos invalida la confirmación. El pedido conserva las partes y el tipo de confirmación en su entrega privada, visibles para el operador. El código postal continúa siendo informado por el comprador; no se declara certificado por Georef. Sin integración de Correo ni tarifas automáticas por este cambio.

## Checkout guiado — 2 de diciembre de 2026

Se reemplazó la presentación de un formulario largo por tres pasos: Tus datos, Entrega y Revisar y confirmar. Los campos se mantienen montados y solo se ocultan; no se deshabilitan por cambiar de paso, para conservar datos y la selección/confirmación de Georef. Las transiciones validan únicamente las etapas que deben estar completas; los pasos futuros no se pueden abrir antes de llegar a ellos. Se puede volver con Atrás, los indicadores de etapas alcanzadas o los botones de edición del resumen final. Al regresar hacia adelante se vuelven a validar los datos. Enter en los dos primeros pasos avanza con validación y no crea un pedido.

Solo el último paso permite confirmar y reservar. Conserva la validación completa, revisión de stock/precios, protección de duplicados y recuperación de solicitudes existente. Muestra los datos personales y de entrega y explica que Mercado Pago se coordina después de cotizar el envío, sin cobrar durante la solicitud. No se almacena DNI, contacto ni domicilio en localStorage/sessionStorage por este cambio; solo en el estado/DOM del formulario y en el pedido al confirmarse.

En escritorio permanece el resumen lateral. En móvil es desplegable y se abre al llegar a la revisión final. Los problemas de disponibilidad o conexión también aparecen junto al formulario aunque el resumen esté cerrado. Piso y departamento se agrupan en una sección opcional. Los errores redirigen al paso y campo correspondiente; el encabezado recibe foco al navegar y se respeta la reducción de movimiento en el desplazamiento.

## Domicilio del comprador y logística del operador — 2 de diciembre de 2026

Criterio vigente: el comprador informa únicamente el destino. Se retiran del checkout el origen de despacho y la modalidad local/nacional; tampoco se les asignan valores ocultos por defecto. Las solicitudes web nuevas conservan esas decisiones pendientes, con envío a cotizar. Al revisar un pedido, Administración > Pedidos > Confirmar envío exige que el operador elija San Miguel o Ciudad de Buenos Aires y la modalidad de entrega, además de informar el importe acordado y confirmar que se comunicó al cliente. Esa operación guarda las decisiones junto con el domicilio y habilita la coordinación del pago. El envío continúa a cargo del comprador. Los pedidos ya cotizados conservan sus datos.

La búsqueda sugerida se habilita al completar provincia, localidad, calle y altura numérica. Un solo clic resuelve primero la localidad exacta y luego consulta la dirección en Georef. Si los nombres son ambiguos o solo similares, requiere selección explícita; nunca usa otra localidad por aproximación. Con S/N, sin cobertura o ante un fallo externo, permite solicitar revisión manual. Modificar el domicilio invalida la confirmación; optar por revisión manual cancela una búsqueda en curso. Código postal, piso y departamento siguen siendo responsabilidad del comprador; Georef no certifica cobertura ni existencia de una vivienda.

Los apartados anteriores que permitían al comprador elegir el origen describen el funcionamiento histórico y quedan reemplazados por este criterio. No requiere migración. Actualizar la página si quedó abierta antes del despliegue: el endpoint público ya no acepta modalidad u origen enviados por el comprador.

## Código postal con asistencia y revisión operativa — 2 de diciembre de 2026

Entrega incorpora Consultar mi código postal, un enlace al buscador oficial de Correo Argentino que se abre en otra pestaña y permite conservar el formulario. No conozco mi código postal permite continuar con el domicilio completo y deja el código vacío, marcado como pendiente. Si había un valor escrito, se conserva solo en el estado del formulario para recuperarlo al desmarcar la opción; no se envía como un código conocido mientras la opción esté marcada. El resumen final informa la revisión pendiente.

El pedido web queda en Envío a cotizar y conserva el indicador postal en su entrega privada. En Administración > Pedidos > Confirmar envío el operador puede completar o corregir el código y debe declarar que lo revisó con el domicilio. El servidor exige un formato aceptado y esa confirmación explícita, junto con origen, modalidad e importe, antes de habilitar el pago. La revisión se registra en la misma operación que confirma el envío y conserva los demás datos privados. El comprador no puede inyectar una revisión aprobada. Los códigos informados por el comprador también se revisan; los pedidos históricos ya confirmados no se alteran. No requiere migración.

Pendiente de una etapa posterior: evaluar el servicio corporativo de Correo Argentino para normalización de domicilios y asignación de CPA. Solicitar condiciones, costo, cobertura, acceso de desarrollo y documentación antes de estimar e integrar. Es distinto de asumir que MiCorreo devuelve automáticamente el CPA. Hasta entonces se mantiene Georef para las sugerencias geográficas y la revisión operativa para el código postal; no se certifica un CPA por validar solamente su formato.

## Checkout compacto y sugerencias opcionales — 2 de diciembre de 2026

El checkout oculta el menú de categorías de la cabecera, conserva la marca/búsqueda/compra y usa un título menor con el subtítulo Completá tus datos y contanos dónde querés recibir tu compra. Se retiró la frase de campaña del encabezado del formulario y el nombre duplicado de la etapa. El indicador activo y Paso X de 3 identifican el avance; al navegar el foco pasa al indicador de pasos. La reserva se explica en una nota discreta al final del tercer paso.

Buscar dirección sugerida es ahora un desplegable cerrado por defecto, debajo de calle/altura y antes de piso/departamento. Incluye búsqueda, selección de localidad si hace falta, sugerencias y atribución a Georef. Buscar, aplicar una sugerencia o pedir revisión manual ya no son condiciones para continuar: basta completar un domicilio con formato válido. Las búsquedas fallidas, sin coincidencias o con alternativas no bloquean una dirección escrita correctamente. El código postal continúa informado o explícitamente pendiente según la elección anterior.

Se distingue internamente dirección ingresada por el comprador de sugerencia elegida. Los pedidos históricos que solicitaban revisión mantienen su indicador. Las validaciones de campos, provincia/localidad, coherencia de la dirección y revisión postal del operador permanecen vigentes. Las respuestas de una búsqueda se descartan si el formulario ya pasó a otra etapa, para no alterar los datos después de mostrarlos en el resumen. Estas decisiones reemplazan las referencias anteriores a confirmación de sugerencia/revisión manual obligatoria. Sin migraciones; cambios locales hasta su publicación.
