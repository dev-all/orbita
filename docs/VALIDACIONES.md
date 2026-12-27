# Estado técnico y validaciones

## Compra completa con pedido de prueba de Órbita

Se conectó el recorrido administrativo de carrito/formulario con un pedido marcado Prueba, confirmación de envío, comprobante privado, enlace y conciliación de Mercado Pago test en la misma base. Requiere activación explícita `MERCADOPAGO_TEST_ORDERS_ENABLED=true` además de modo test, y cuenta administrativa autorizada para crear y pedir el enlace. La clave del comprobante no permite convertir un pedido comercial en prueba. La API de pago comercial conserva el bloqueo de credenciales test.

Los nuevos pedidos usan ID interno TEST, número PRUEBA, isDemo=true y un marcador de inventario virtual guardado por el servidor. Se crea un cliente también marcado Prueba sin modificar clientes existentes. Se utilizan las variantes reales del catálogo con precios del servidor; no se escriben productos ficticios. La reserva, aprobación, cancelación y vencimiento de estas pruebas no modifican Variant, Product ni StockMovement. Los contadores comerciales existentes filtran isDemo=false. Se bloquean pago manual, preparación, despacho y devolución reales desde esa ficha.

Verificaciones en memoria: creación y repetición sin duplicar pedido/cliente, envío confirmado, enlace con email e importe del catálogo, aprobación duplicada con una sola acreditación de prueba, comprobante actualizado sin email privado, cancelación y vencimiento sin tocar inventario, bloqueo de activación implícita y rechazo de un recurso test sobre un pedido comercial o ambiente production. `npm test`: **119 aprobadas, 0 fallos**; `npx tsc --noEmit` y lint aprobados durante la implementación. Los verificadores nuevos no se conectaron a la base real ni realizaron pagos externos.

La activación local se agregó únicamente a `.env.local`, conservando las demás variables. No se cambiaron variables remotas ni se publicó desde esta sesión. Falta el recorrido autenticado con Google y un pedido creado voluntariamente por el operador después de publicar; procedimiento en [PRUEBA_FLUJO_PAGO.md](PRUEBA_FLUJO_PAGO.md).

Validación final de esta etapa: `npm run build` aprobado con TypeScript y standalone generado, incluidas `/admin/compra-de-prueba`, `/admin/api/test-orders` y `/admin/api/test-orders/[token]/payment`. `npm run test:admin:http` aprobado: ingreso anónimo 200 en 2037 ms, pedidos protegidos 200 en 3855 ms, ambas APIs de prueba rechazan al anónimo con 403 y el mensaje de acceso administrativo, redirecciones de Clerk correctas y vuelta anónima en 2653 ms. El verificador solo comprueba acceso denegado, no crea pedidos ni pagos. Se verificaron 48 enlaces locales en seis documentos y `git diff --check` sin errores. No se instaló ninguna dependencia ni se requiere migración.

## Preparación y apertura del checkout real de prueba

- Consulta autenticada a `/users/me`: HTTP 200; vendedor identificado como `test_user` y país MLA. No se imprimieron email, nombre, credenciales ni el cuerpo privado de la cuenta.
- Se añadió `payer.email` a la creación de Checkout Pro, obligatorio según la documentación actual. Se usa el email válido del pedido guardado; los pedidos antiguos sin email no ofrecen pago online. La consulta privada del comprobante utiliza ese campo internamente pero lo excluye de su respuesta pública.
- Creación efectiva de la order externa de prueba: HTTP 201, ID `ORDTST01MAW2HXBSCQGV1DTKR4J6199P`, importe $1.000 ARS, estado created. La API real omite `status_detail` y `total_paid_amount` en esta respuesta inicial. El validador ahora permite esa ausencia solo en created; no infiere importes de acreditación para otros estados.
- El primer intento creó el recurso pero el validador anterior rechazó la respuesta incompleta. La recuperación usó la misma clave y el mismo cuerpo. El recurso se guardó en `.payment-qa/approved.json`, excluido de Git, sin tokens. No se crearon pedidos, reservas, clientes ni movimientos en PostgreSQL.
- `payments:test:status`: consulta autenticada correcta del mismo recurso, todavía `status=created`, `approved=false`. No se considera pagado por haber generado o abierto el enlace.
- Se abrió el checkout del proveedor sin iniciar sesión, se ingresó la tarjeta Visa oficial de prueba con titular APRO y DNI de ejemplo y se seleccionó una cuota de $1.000. Se llegó a Revisá tu pago. El botón Pagar todavía no se pulsó; la pantalla indica que al hacerlo se aceptan los términos de Mercado Pago. No se guardaron tarjetas ni se aceptaron esos términos mediante la automatización.
- `npm test`: **116 aprobadas, 0 fallos**. Incluye validación de vendedor test/país, bloqueo de producción antes de la red, reintentos idempotentes, estado consultado, aislamiento de la base, obligatoriedad del email y respuesta real inicial sin campos de pago. Lint completo aprobado, más verificación dirigida de los últimos ajustes y `git diff --check`.
- `npm run build`: aprobado con TypeScript y standalone preparado; incluye `/pruebas/pago`. Dependencias consistentes con el lockfile, sin paquetes nuevos ni migraciones. Los archivos de sesión de QA están excluidos de Git. Estos últimos cambios siguen locales, pendientes de publicación.

Procedimiento: [prueba del flujo de pago](PRUEBA_FLUJO_PAGO.md). Pendientes: publicar los últimos cambios, incluido el retorno `/pruebas/pago`, confirmar la aprobación de prueba, consultar la acreditación real de sandbox y verificar la notificación originada por ese pago. Después quedan los escenarios rechazado y pendiente; la homologación comercial continúa sin activar.

## Receptor publicado: prueba con el contenido aportado por el titular

Se volvió a enviar el mismo contenido de notificación compartido por el titular, con `live_mode=false`, ID `ORDTST01M4V4VSXCTN8ZN1FJ02KKMFGE` y firma calculada conservando sus mayúsculas originales. El receptor publicado respondió **HTTP 200 en 816 ms**, `received=true`, `test=true`, `applied=false`. Traza: `5dc88094-f59a-4a4e-89c5-aa5308e912aa`. Esto confirma que la corrección ya está activa y que ese cuerpo es aceptado en test. No se consultó la API de pagos ni se aplicaron pagos o escrituras comerciales. El envío fue generado desde esta PC con el secreto local; el JSON compartido por el titular es el cuerpo del evento, no la respuesta HTTP de Mercado Pago. La recepción desde el simulador del proveedor se confirma con su respuesta 200 o el registro `TEST_ACCEPTED` correspondiente a ese envío.

## Corrección de firma de Orders: conservar el Data ID

Los logs del proveedor mostraron `INVALID_DATA_ID` para el ID numérico y después `SIGNATURE_MISMATCH` con el ID de formato válido. Al comparar el receptor con el código y las pruebas del SDK oficial de Node se identificó una diferencia reproducible: nuestro manifiesto aplicaba `toLowerCase()` a `data.id`; el SDK conserva su valor original. La corrección elimina esa conversión. No se desactiva la firma ni se aceptan dos versiones del manifiesto para el mismo ID. Se actualizó el emulador para usar el contrato correcto y se añadió un fixture fijo con una firma de prueba pública, independiente del generador de solicitudes de la aplicación. Ese fixture fue rechazado antes de corregir el receptor.

La entrega HTTP 200 registrada en el seguimiento anterior usaba la misma conversión incorrecta en emisor y receptor: acreditaba el circuito local/servidor y coincidencia de secreto, pero no interoperabilidad con el proveedor. Es necesario publicar la corrección y repetir el envío desde Mercado Pago. No se renovaron credenciales, consultó la API de pagos ni modificó la base comercial por esta corrección.

Validación local: `npm test` **110 aprobadas, 0 fallos**, incluida la regresión con mayúsculas y las rutas de webhook en memoria; `npm run lint` aprobado; `npm run build` aprobado con TypeScript y standalone generado. En esa instancia la corrección estaba pendiente de publicación; la comprobación posterior del apartado anterior confirma que ya está activa en el receptor publicado.

## Verificación SSL explícita de PostgreSQL

Se confirmó que ambas URLs de `.env.local` usaban `sslmode=require` sin compatibilidad libpq explícita. Se cambió únicamente a `sslmode=verify-full` en `DATABASE_URL` y `DIRECT_URL`, conservando los demás componentes y variables. El archivo sigue excluido de Git. `npm run db:check` terminó correctamente, sin la advertencia: conexión PostgreSQL correcta y esquema de catálogo/auditoría presente. Solo ejecuta consultas de lectura; no se modificaron productos, pedidos ni esquema. No se modificaron variables remotas de Vercel ni configuraciones globales. Para eliminar el aviso en el dominio publicado hay que realizar el mismo ajuste en las variables de Vercel y redeploy; esto no acredita una entrega del simulador de Mercado Pago.

## Seguimiento del simulador de Mercado Pago

- El sitio publicado respondió 200 a una notificación sintética `live_mode=false`, firmada en memoria con el secreto local y enviada al dominio fijo de Órbita: `received=true`, `test=true`, `applied=false`, en 704 ms. No se envió el secreto en claro, no se usó el Access Token y no se crearon recursos de pago ni registros comerciales. Acredita conectividad y coincidencia local/servidor, no la entrega desde Mercado Pago.
- Las capturas del simulador siguen mostrando un rechazo genérico incluso con un Data ID de formato `ORD…`. La advertencia de SSL de `pg` no incluye el estado HTTP ni identifica por sí sola la causa. No se alteró SSL ni se desactivó la validación de firma.
- Se agregaron motivos fijos y un identificador por solicitud en los logs del webhook, incluyendo aceptación de test y rechazo por firma, formato, identidad o ambiente. No se imprimen cuerpos, firmas, claves, URL completa ni datos de clientes. Requiere publicar el cambio y repetir el envío del proveedor para determinar su causa real.
- Validación del diagnóstico: `npm run payments:emulate` aprobado; las 7 pruebas de `tests/mercadopago.test.ts` aprobadas, incluida privacidad del log, correlación con `X-Orbita-Trace-Id`, rechazo de notificación alterada y separación de ambientes; `npm run lint` y `git diff --check` aprobados. `npm run build` aprobado con verificación TypeScript y standalone preparado. No hay migraciones, cambios de SSL ni modificaciones de pedidos. Los diagnósticos nuevos siguen locales hasta su publicación.

## Mercado Pago con Orders — 15 de diciembre de 2026

Se implementó el enlace del total confirmado desde el comprobante, el receptor de notificaciones firmadas y la conciliación automática contra la API de Mercado Pago. El modo inicial es disabled; test confirma entregas firmadas sin acceder a la base comercial. Producción requiere configuración explícita, credenciales reales e identidad de aplicación/vendedor. No se activaron cobros comerciales ni se publicaron estos cambios desde esta sesión.

Comprobaciones realizadas:

- `npm test`: 109 aprobadas, 0 fallos. Reglas comerciales, firma, importes, cuenta/aplicación/moneda, redirección, renderizado del comprobante y controles de entrega conservados.
- `npm run payments:emulate`: aprobado. Transacciones serializadas en memoria para acreditación, repetición concurrente, reserva vencida, pago de un enlace anterior después de retomar una reserva, inventario inconsistente, fallo transaccional con rollback, comparación con pago manual, devolución para revisión, preparación de enlace con clave y cuerpo estables, privacidad del comprobante y rutas HTTP reales ejecutadas con base vacía/red bloqueada. Los últimos casos se repitieron después de los ajustes correspondientes.
- `npm run typecheck`: aprobado durante la implementación. TypeScript también se verificó en las compilaciones de la aplicación.
- `npm run lint`: aprobado sin advertencias. Tras los últimos ajustes se verificaron también los archivos modificados de forma dirigida, sin errores.
- `npm run payments:check`: lectura local inicial en disabled; las dos claves y los IDs no estaban completados en esta PC. No muestra sus valores, no consulta Mercado Pago y no se conecta a PostgreSQL.
- `npm run build`: aprobado con las fuentes finales, incluida la última revisión de reserva/enlace y cancelación de la solicitud del botón al abandonar el comprobante. TypeScript aprobado y standalone generado con la ruta `/api/checkout/orders/[token]/payment` y el nuevo Webhook.
- Dependencias y lockfile consistentes; no se agregaron paquetes ni migraciones.
- `npm run test:admin:http`: aprobado al repetir la comprobación. Ingreso anónimo 200 en 3233 ms, pedidos protegidos 200 en 6800 ms, redirecciones de Clerk correctas y vuelta anónima en 3263 ms. Un intento anterior agotó los 45 segundos de espera de salud; no se reprodujo: un arranque diagnóstico respondió 200 en 4022 ms y la ejecución completa posterior terminó correctamente. La causa de ese primer timeout no quedó determinada; no se cambiaron plazos ni configuración para ocultarlo. No se inició sesión con Google ni se consultaron pedidos comerciales.

Las simulaciones no crean pedidos ficticios, pagos, reservas ni movimientos en producción. No se validó una credencial real contra Mercado Pago ni se creó una order externa o un cobro. Tampoco acreditan el recorrido con un comprador real, el envío firmado desde el panel del proveedor o la publicación en Vercel. Procedimiento en [Pruebas de Mercado Pago](PRUEBAS_MERCADO_PAGO.md).

## Gestión y cierre de pedidos — 7 de diciembre de 2026

Se implementaron vistas y métricas de entregados, fechas de recepción en día argentino, cierre con hitos y constancia manual, confirmación conjunta de paquete/servicio/costo, distinción despacho/recepción y validación expresa del costo cero. Se conserva la base de producción actual por decisión del titular; no se crearon bases paralelas ni fixtures comerciales.

Validaciones finales:

- `npm test`: **100 aprobadas, 0 fallos**. Incluye transacciones simuladas sin conexión para confirmación atómica, idempotencia, versión, vigencia, medidas alteradas, preservación de preparaciones anteriores, multibulto manual y cierre; renderizado de hitos y controles, fechas y salud del proceso.
- `npm run typecheck`: aprobado durante la implementación; `npx tsc --noEmit` también aprobado. El build final volvió a comprobar TypeScript con las fuentes finales.
- `npm run lint`: aprobado sin advertencias en la ejecución final.
- `npm run build`: aprobado, páginas generadas y standalone preparado.
- `npm run shipping:emulate`: aprobado sin red ni base, sin claves de Correo.
- `npm run test:admin:http`: aprobado. Ingreso anónimo 200 en 916 ms, pedidos protegidos 200 en 1415 ms, verificación de Clerk y vuelta anónima en 2106 ms. El proceso se detuvo al terminar; no se inició sesión con Google ni se consultaron pedidos mediante ese verificador.
- Workflow de reservas: YAML y sintaxis del código Node comprobados con `js-yaml` y el constructor AsyncFunction, sin ejecutar la llamada autorizada. Activa solo tras configuración y publicación; no hay una ejecución programada acreditada.
- Lectura de producción: el pedido ORB-20261207-DF10B10C sigue DELIVERED, versión 5, total 1100000 centavos, envío 0, un pago y seis eventos. El filtro del día de entrega devuelve un pedido por $11.000. No se modificaron ese registro ni su stock.
- Consulta HTTP sin autorización al proceso publicado: 503 sin configurar; no se envió un secreto ni se liberaron reservas. Se requiere la activación indicada en [RESERVAS_AUTOMATICAS.md](RESERVAS_AUTOMATICAS.md).

No se ejecutaron los verificadores con fixtures contra la base comercial ni se requieren migraciones. Sigue pendiente el recorrido interactivo del nuevo formulario con sesión administradora y pedidos reales. No se probó una tarifa auténtica de Correo ni se contrataron envíos o cobros. La lectura de Neon emitió una advertencia existente sobre futuros modos SSL de pg; se mantuvo la configuración actual sin desactivar TLS.

## Paquete automático para una unidad — 7 de diciembre de 2026

Se conectaron las medidas de Paquete para envío del producto con la preparación del pedido. Una línea con cantidad 1 permite precargar gramos, alto, ancho y largo; varias unidades o artículos mantienen armado manual. Los pedidos nuevos capturan una copia privada dentro del JSON de entrega existente; los anteriores utilizan el catálogo actual. Una preparación guardada prevalece sobre la propuesta automática. Actualizar desde el producto consulta datos recientes sin escribir en el pedido hasta confirmar la operación. El servidor comprueba procedencia, SKU/variante, cantidad y medidas para aceptar una copia automática; una diferencia exige actualizar o usar ajuste manual.

`npm test`: 93 aprobadas, incluidas 12 nuevas pruebas de reglas y renderizado. Verifican conservación de la copia al cambiar catálogo, pedidos anteriores, varias unidades, paquete incompleto/ajeno, prevalencia de ajustes manuales y el ejemplo de 140 × 200 cm sin inventar un embalaje menor. TypeScript y ESLint aprobaron. `npm run build` aprobó compilación, tipos, rutas y standalone con las fuentes finales. No se agregaron migraciones ni dependencias.

Se hizo una consulta de solo lectura al pedido pendiente del SKU MANT.GASA250.NEGRO: una unidad, sin preparación guardada, con propuesta actual de 500 g, alto 5, ancho 140 y largo 200 cm. Se verificó que el nuevo resolvedor obtiene esa propuesta para el pedido existente. No se imprimieron datos de clientes ni se alteraron artículos, pedidos o reservas. El lado de 200 cm activa el aviso compartido de límites tanto en editor de producto como en preparación; la app conserva el valor hasta que el operador corrija o confirme su paquete.

El verificador `test:store:db` se amplió para comprobar la captura al crear una solicitud de una unidad, conservación tras editar catálogo, rechazo de una copia adulterada o desactualizada, actualización desde catálogo, ajuste manual y exclusión del paquete del comprobante. Esa ampliación no se ejecutó sobre el destino compartido del negocio. Por decisión vigente no se crea otra base; se utilizan transacciones simuladas en memoria para las verificaciones nuevas. Las pruebas de renderizado no acreditan el recorrido interactivo autenticado en navegador. El acceso real de MiCorreo continúa pendiente de claves/homologación.

`npm run test:admin:http` aprobó sobre el primer build de esta etapa: ingreso anónimo 200 (1050 ms), pedidos protegidos 200 (1691 ms), redirecciones correctas y vuelta anónima a Clerk (2357 ms). Después se protegió la actualización del paquete para que una respuesta tardía no deje un indicador de cambios pendientes al abandonar el formulario; se repitieron sus 12 pruebas específicas, lint del componente y build final, aprobados. Los procesos del verificador se detuvieron al terminar.

## Timeout administrativo local — diagnóstico cerrado, 5 de diciembre de 2026

La prueba anterior arrancaba el standalone con `HOSTNAME=127.0.0.1`. Se reprodujo el timeout tanto sin encabezados de navegación como después de la verificación anónima de Clerk; por eso no bastaba con recibir un 307 inicial. El backend de Clerk resolvía por separado la autenticación anónima en milisegundos y la solicitud a su servicio respondió 200. No hubo evidencia de bloqueo por consultas de pedidos ni por la integración de envíos.

La inspección del SDK instalado y una llamada controlada a `proxy` mostraron que NextRequest/NextURL normalizaba `127.0.0.1` a `localhost`, y Clerk emitía una reescritura a `http://localhost:3000/admin/ingresar`. Al no coincidir con el origen interno de arranque `127.0.0.1`, Next la trataba como destino externo y la solicitud volvía al mismo servidor. Cambiar únicamente el binding del servidor de prueba a `localhost` eliminó el bloqueo: ingreso 200 en 1398 ms y acceso restringido de pedidos 200 en 590 ms. La ida/vuelta anónima a Clerk terminó en ingreso 200.

Se incorporó `npm run test:admin:http`. Aprobó sobre el standalone sin instrumentación: ingreso anónimo 200 en 685 ms; pedidos restringidos 200 en 499 ms; redirecciones de verificación correctas en 30/15 ms; recorrido anónimo completo y conservación del bloqueo de pedidos en 1526 ms. El script reserva su propio puerto, usa binding/origen localhost y detiene su proceso al terminar. No consulta pedidos, envía formularios Google ni utiliza cookies de un usuario; las cookies anónimas quedan solo en memoria y los redirects se restringen al origen local y la instancia Clerk configurada.

Las trazas temporales de aplicación y runtime se retiraron; los runtimes generados se restauraron comparando sus hashes. No se cambiaron controles de acceso, credenciales, TLS, DNS o configuración global. La herramienta de navegador y su alternativa nativa no pudieron inicializar su kernel (`os error 3`); no se atribuye una validación visual ni un ingreso Google a estas pruebas HTTP. Esto cierra el timeout de la comprobación local, no certifica el formulario de bultos visualmente ni un despliegue de Vercel.

El corte de catálogo registrado antes es un incidente separado: no se atribuye a esta causa sin evidencia. El historial de esa comprobación continúa debajo.

## Preparación de envíos y contrato MiCorreo — 5 de diciembre de 2026

`npm test`: 81 aprobadas; después del ajuste para aceptar la fecha de preparación guardada se repitieron las 12 pruebas de envíos, aprobadas. TypeScript y ESLint aprobaron. `npm run build` con las fuentes finales aprobó compilación, tipos, rutas y generación del standalone; no acredita por sí solo un despliegue en Vercel.

`npm run shipping:emulate` aprobó autenticación/cotización mediante transporte inyectado en memoria, sin red, claves locales o base de datos. Sus importes son exclusivamente fixtures y no aparecen en la tienda. Se probaron separación QA/pedidos reales, errores HTTP/red, aborto a los ocho segundos con reloj controlado, respuesta máxima, vigencia, unidades, centavos y rechazo de multibulto. El adaptador no se homologó con Correo.

`npm run test:store:db` aprobó con sus registros temporales retirados. Guardado PACK con dos bultos: dos solicitudes concurrentes con la misma clave producen un evento y una versión; conservan stock, importe, estado, DNI y vencimiento. Se rechazan versiones antiguas, preparación con reserva vencida y confirmación con origen/CP distintos. El comprobante público no incluye preparación ni domicilio. No se modificaron artículos/pedidos comerciales ni se ejecutaron pagos externos.

La revisión del manual PAQ.AR v2 identificó un protocolo diferente y la restricción de procesar solo el primer elemento de parcels. No se inventaron hosts ni se implementó alta de órdenes con credenciales de otro servicio. El formulario administrativo nuevo no se recorrió con sesión de navegador; esa validación visual e interactiva queda pendiente. No hubo publicación Git ni cambios en Vercel o ajustes globales.

Comprobación HTTP del standalone local: la primera tanda de solicitudes agotó 30 segundos. Después respondieron `/api/health` 200 (aproximadamente 1 s), `/checkout` 200 (1,5 s) y `/` 200 (5,5 s), sin indicador de error de aplicación. Antes de recuperarse, el catálogo registró un corte y el agotamiento de su único reintento. Una consulta independiente `pg` con `SELECT 1`, las mismas variables y la misma política de red respondió en unos 3 s; los valores cargados por Node coincidían con el parser dotenv, sin imprimirlos. No se determinó la causa del corte inicial ni se modificaron timeouts, TLS, DNS o credenciales para ocultarlo.

`/admin/pedidos`, consultado sin sesión mediante HTTP, volvió a agotar 30 s. No se atribuye sin evidencia a la API de Correo ni se da por verificado el acceso administrativo del standalone. Reproducir con navegador/sesión e inspeccionar la ruta de autenticación antes de publicar esta versión. El servidor temporal se detuvo al terminar. No se tocó el despliegue actual.

El historial anterior continúa debajo.

Fecha: 22 de noviembre de 2026.

## Entorno

- Node.js detectado: 24.20.0.
- npm detectado: 11.19.0.
- Git detectado: 2.37.0.windows.1.
- Docker CLI detectado: 20.10.17. Motor no disponible al consultar `docker version`; no se inició Docker Desktop ni se modificaron opciones globales.
- No hay credenciales reales de Neon, Mercado Pago, Clerk o Correo configuradas por el agente.

## Resultados observados

| Comando o comprobación | Resultado |
| --- | --- |
| `npm install --no-fund --no-audit` | Correcto; primera descarga y extracción demoró aproximadamente 24 minutos |
| `npm ls --depth=0` | Árbol directo sin dependencias inválidas tras fijar ESLint compatible |
| `node node_modules/tsx/dist/cli.mjs --test tests/commerce.test.ts` | Nueve pruebas aprobadas, cero fallos |
| `npm run typecheck` | Correcto; cliente Prisma, tipos de rutas y TypeScript estricto |
| `npm run lint` | Correcto, sin errores ni advertencias de código |
| `node node_modules/prisma/build/index.js validate` | Esquema válido |
| `prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script` | Migración inicial generada; se agregaron restricciones comerciales en otra migración |
| Migraciones en una instancia efímera de PGlite | Nueve tablas creadas; inventario reservado mayor al stock rechazado por CHECK |
| Seed ejecutado dos veces mediante Prisma y protocolo PostgreSQL local sobre PGlite | Se conservaron 20 productos, 40 variantes, 3 pedidos, 3 líneas, 3 pagos, 1 cliente y 1 proveedor; sin duplicados |
| Seed ejecutado sin confirmación | Bloqueado correctamente con salida 1 |
| `node node_modules/tsx/dist/cli.mjs scripts/export-catalog.ts` | CSV de cuarenta variantes y plantilla vacía generados |
| `npm run build` | Build final correcto; rutas, tipos y assets standalone generados |
| `npm start` | Servidor standalone inició correctamente; health respondió 200 |
| `npm run dev -- --hostname 127.0.0.1` | Inició correctamente; página principal compiló y respondió 200 |
| `npm audit --json` | Cero vulnerabilidades reportadas después del parche transitivo |
| `docker compose config --quiet` | Configuración válida |
| Imagen Docker y contenedor | Sin ejecutar; motor Docker inactivo |

La comprobación con PGlite usa PostgreSQL compilado a WebAssembly y un servidor de protocolo PostgreSQL efímero. No sustituye la prueba en Neon ni en PostgreSQL del VPS. La base de comprobación se cerró y no contiene datos reales.

## Rutas y comportamiento HTTP

En el servidor de producción se verificaron respuestas 200 para `/`, `/productos/platos-playos-alba`, `/checkout`, `/admin`, `/ayuda` y `/api/health`. Un producto inexistente devolvió 404.

`POST /api/checkout/preview` devolvió 200 para una cotización válida, 409 al exceder stock con líneas duplicadas y 400 para JSON inválido o un precio introducido en el cuerpo de la solicitud. `POST /api/webhooks/mercadopago` devolvió 503, indicando integración pendiente sin aceptar falsamente el evento. La cabecera `X-Content-Type-Options: nosniff` se comprobó en la respuesta.

Dos unidades de BAZ-001-01 produjeron subtotal de ARS 85.800, envío simulado de ARS 8.500 y total de ARS 94.300, tanto en HTTP como en la interfaz.

## Revisión del navegador

- Portada, carrito, aumento de cantidad y checkout de prueba verificados en navegador.
- Persistencia del carrito comprobada tras recargar y reiniciar el servidor.
- Una variante bajo pedido mostró siete días de preparación; al cambiar de variante, mostró stock propio y dos días.
- El filtro Organización dejó los dos productos de esa categoría, incluyendo un artículo agotado con botón deshabilitado.
- Vista móvil probada con override de 390 por 844; ancho útil de 375 px y contenido de 375 px, sin desbordamiento horizontal de la página. La navegación y pestañas tienen desplazamiento horizontal propio.
- Se corrigieron altura del título y separación de una frase en móvil.
- Sin errores de consola de la página durante las comprobaciones.

Capturas: [portada de escritorio](capturas/inicio-escritorio.jpg) y [catálogo móvil](capturas/catalogo-movil.jpg).

## Advertencias y decisiones técnicas

1. Next.js detectó lentitud del sistema de archivos en E: con benchmark de 576 ms. No se movió el proyecto ni se alteraron exclusiones de antivirus o configuraciones globales.
2. ESLint 9.39.5 emite una advertencia de fin de soporte al instalarse. Se conserva porque los plugins actuales de `eslint-config-next@16.4.6` declaran compatibilidad hasta ESLint 9. Se probó ESLint 10 y se descartó al comprobar peers incompatibles; no se forzó esa combinación. Revisar la cadena de lint como mantenimiento pendiente.
3. npm informó scripts de instalación de Prisma, engines y esbuild no cubiertos por su política `allowScripts`. No se amplió la política global. Generación, pruebas y build se ejecutaron correctamente con el entorno existente.
4. La auditoría inicial detectó `effect@3.20.0` a través de `@prisma/config`. Se fijó `effect@3.22.5` mediante un override acotado a ese paquete. La configuración Prisma y el build se volvieron a comprobar y la auditoría final reportó cero vulnerabilidades. [Aviso y corrección desde 3.22.1](https://github.com/advisories/GHSA-7589-6fvf-x4pw).
5. El arranque usa el servidor standalone y carga `.env.local` explícitamente con Node. Los assets estáticos se copian al finalizar el build; no se copian secretos dentro del artefacto por ese script.

## Límites actuales

El modo demo permite verificar interfaz y cotización sin Neon. El seed requiere una base de desarrollo y confirmación explícita. La imagen Docker necesita un motor activo. Mercado Pago, Correo y la autenticación administrativa real son integraciones pendientes. La tienda no recibe ventas, y los pedidos del seed son exclusivamente fixtures de desarrollo.

## Administración del 23 de noviembre de 2026

- Clerk 7.10.7 instalado con peers compatibles. Claves y lista ADMIN_USER_IDS todavía pendientes, comprobadas sin mostrar valores.
- TypeScript, lint y build aprobados. El build incluye proxy condicional y ruta /admin/ingresar/[[...rest]].
- npm test: trece pruebas aprobadas, incluyendo autorización por ID exacto, importes decimales y entradas administrativas inválidas.
- Cinco comprobaciones con Prisma sobre PGlite efímero: guardado con auditoría y movimiento, rechazo de versión antigua, rechazo de stock inferior a reservas, rechazo de variante ajena y rollback de producto/stock/movimiento ante fallo de auditoría. No se utilizaron datos reales.
- npm audit: cero vulnerabilidades reportadas con Clerk instalado.
- env:check y db:check detectaron variables pendientes; no se intentó conectar a Neon con marcadores ni se aplicaron migraciones remotas.
- Editor demo verificado en navegador: cambio de nombre y precio decimal, guardado, recarga, recuperación y descarte. Sin errores de consola en la instancia de producción local de prueba, puerto 3002; esa instancia se cerró al terminar.
- Se reutilizó para inspección HTTP el servidor de desarrollo ya existente del proyecto, sin detenerlo. La comprobación de formularios se aisló en producción local después de observar envío nativo antes de que el editor estuviera interactivo. Se deshabilitó el envío hasta la hidratación y se fijó método POST para evitar campos en la URL.
- Captura nueva: [editor administrativo](capturas/panel-editor.jpg).

El login externo de Clerk, la autorización con una cuenta real y el guardado en Neon no se consideran verificados. Ya existe su implementación; se validarán cuando el titular complete la configuración. La guía CONFIGURAR_NEON_CLERK.md describe los pasos y los comandos que no revelan secretos.

## Conexión real con Neon

- Las URL directa y pooled fueron comprobadas sin imprimir sus valores. Ambas corresponden al mismo endpoint y base.
- Se comprobó que la base estaba vacía antes de migrar. Se aplicaron correctamente las tres migraciones versionadas.
- La carga inicial se verificó con consultas de conteo: 20 productos, 40 variantes, 3 pedidos ficticios, 1 cliente ficticio y 1 proveedor ficticio. No se utilizaron datos de ventas reales.
- CATALOG_SOURCE=database se activó solo en el archivo local ignorado por Git.
- db:check aprobó la conexión y presencia de tablas de catálogo y auditoría. Claves de Clerk y lista de administradores continúan pendientes.
- La selección automática de direcciones de Node produjo ETIMEDOUT. IPv4 con TLS y hostname verificados funcionó; el ajuste optativo DATABASE_IPV4_ONLY resolvió las conexiones sin cambiar el sistema ni fijar direcciones IP.
- El primer seed agotó la espera al iniciar la transacción. Se añadió apertura previa de conexión y tiempos explícitos; el segundo intento completó la transacción y los conteos fueron correctos.
- La portada, la ficha /productos/platos-playos-alba y /admin respondieron 200 leyendo desde Neon. El panel mostró Administración protegida al no disponer de Clerk.
- Tipos y lint aprobados. El build final se ejecutó con el servidor de desarrollo detenido y pasó correctamente. Un intento concurrente previo falló por archivos de tipos de desarrollo que estaban siendo regenerados; no requirió cambiar el esquema ni la configuración de TypeScript.
- No se publicaron credenciales, no se desactivó TLS ni se habilitaron pagos reales.


## Módulo de imágenes e Instagram del 27 de noviembre de 2026

- `npm run db:deploy`: cuarta migración aplicada en Neon; agrega ProductImage e instagramUrl. No se ejecutó el seed.
- `npm run lint`: sin errores. Después de los ajustes finales se verificaron también los componentes modificados, el procesamiento de imágenes, el seed y el script de persistencia.
- `tsc --noEmit`: aprobado después de adaptar el seed al nuevo campo de relación y sustituir un icono no disponible en la versión instalada de Lucide.
- `npm test`: diecisiete pruebas aprobadas, incluyendo cuatro nuevas de medios (Instagram, pertenencia de fotos y variantes, archivos reales, EXIF y campos inyectados).
- `npm run test:media:db`: escenarios de publicación, portada, orden, variante, Instagram, rechazo de foto o variante ajena, versión desactualizada, retiro y auditoría aprobados en PostgreSQL. Los fixtures y escrituras temporales se revirtieron al terminar.
- `npm run build`: compilación de producción, TypeScript y generación de rutas aprobados. Se preparó standalone con archivos estáticos.
- `npm run env:check`: Neon y Clerk configurados; las tres variables de Cloudinary están pendientes. No se imprimieron valores ni se crearon credenciales.

La subida real, la optimización de una foto servida desde la cuenta del titular y la comprobación visual del editor autenticado requieren completar Cloudinary y probar en el navegador. La herramienta de navegador de esta sesión no abrió la vista de prueba. La carga se mantiene deshabilitada hasta configurar el almacenamiento.

Al reiniciar desarrollo se detectó un fallo interno de Turbopack por referencias obsoletas en la caché persistente. Se detuvo el servidor y se movió únicamente `.next/dev/cache/turbopack` a una carpeta de respaldo dentro del mismo directorio generado, sin cambiar configuraciones globales, productos ni secretos. El build de producción había aprobado antes de ese incidente.

Después de regenerar la caché: `/`, `/productos/platos-playos-alba` y `/admin` respondieron HTTP 200. El panel sin sesión mostró Administración protegida y POST `/admin/api/images` sin sesión respondió HTTP 403. Se dejó iniciado `npm run dev` en http://localhost:3000.


## Alta de productos variantes y carga navideña

27 de noviembre de 2026:

- Quinta migración aplicada: Variant.active, unicidad de SKU sin distinguir mayúsculas y paquete pendiente permitido solo para productos ocultos. Antes de crear el índice se comprobó que no existían SKU duplicados por mayúsculas/minúsculas.
- `npm run typecheck`, `npm run lint` y `npm run build`: aprobados. El build final volvió a comprobar TypeScript después de los últimos ajustes de publicación y disponibilidad.
- `npm test`: veintitrés pruebas aprobadas. Incluyen creación sin identidad ni publicación inyectada, borrador incompleto, requisitos de publicación real, SKU normalizado, fotos de variantes ocultas, cincuenta propuestas únicas y rechazo de compra de variantes ocultas.
- `npm run test:catalog:db`: creación oculta, variante adicional, publicación, SKU duplicado por mayúsculas, ocultamiento, reservas y auditoría aprobados en Neon. Fixtures y escrituras temporales revertidos.
- `npm run test:media:db`: portada, fotos, variantes, retiro y auditoría siguen aprobados con el nuevo esquema.
- `npm run db:seed:christmas`: cincuenta borradores ocultos creados. Segunda ejecución: cero creados y cincuenta existentes conservados. No se ejecutó nuevamente el seed original de pedidos ficticios.
- Consulta posterior: setenta productos totales, cincuenta nuevos ocultos y cincuenta variantes navideñas con precio/stock pendientes en cero. Las veinte fichas y fotos anteriores se conservaron.

El titular confirmó previamente el funcionamiento de las fotos con su cuenta Cloudinary. Al habilitar las claves, reiniciar Next.js actualizó remotePatterns y el optimizador respondió HTTP 200 para la foto existente. El uso visual de Nuevo producto y el guardado de una ficha comercial definitiva quedan para revisión del titular; las pruebas automáticas no sustituyen esa revisión de contenido.

Verificación HTTP final: inicio y producto existente 200; producto navideño oculto 404; administración sin sesión 200 con aviso de acceso protegido. Servidor de desarrollo iniciado en http://localhost:3000, sin errores de compilación en estas rutas.


## Pedidos y reservas del 27 de noviembre de 2026

- Sexta migración 20261127002000_orders_reservations aplicada. Se conservaron los pedidos y clientes existentes; no se ejecutaron seeds.
- TypeScript estricto y generación de tipos aprobados. Build de producción aprobado con `/admin/pedidos` y `/api/internal/reservations/expire`.
- ESLint detectó una actualización de estado iniciada directamente desde un efecto. Se reemplazó por una revisión programada y cancelable al montar, conservando el sondeo cada minuto; la nueva ejecución de lint aprobó sin supresiones.
- `npm test`: veintisiete pruebas aprobadas, incluyendo contacto y envío confirmados, rechazo de importes/identidad inyectados, normalización idempotente cliente-servidor, vencimiento exacto y transiciones permitidas.
- `npm run test:orders:db`: aprobado en PostgreSQL con conexiones concurrentes reales. Se comprobaron competencia por las últimas unidades, solicitudes repetidas concurrentes, rollback de reservas incompletas, precios cambiados, pago exacto e idempotente, referencia duplicada, despacho y entrega, cancelación, expiración repetida, pago tardío, reasignación de stock, devolución, carrera pago-vencimiento y rechazo de mezcla de muestras y productos reales.
- El script de integración creó exclusivamente registros ficticios con un identificador aleatorio propio y retiró sus pedidos, pagos, clientes, movimientos y productos al terminar. No alteró artículos ni pedidos del negocio. Se comprobó que los cambios de inventario invalidan la versión del producto.
- Se inició `npm run orders:watch` localmente. El proceso comprueba vencimientos cada sesenta segundos mientras siga activo. La alternativa HTTP conserva CRON_SECRET vacío: requiere configurar el secreto y un programador externo antes de usarla.

La acreditación y devolución manuales son registros del operador, no verificaciones contra la API de Mercado Pago ni movimientos de dinero. El proveedor automático, despachos parciales y devoluciones físicas posteriores al despacho continúan pendientes. La revisión visual del circuito autenticado con el titular no se presenta como completada por las pruebas de servicio.

HTTP final: `/admin/pedidos` responde 200 con Pedidos protegidos sin sesión; `/api/internal/reservations/expire` responde 503 mientras CRON_SECRET esté vacío; `/api/health` responde 200. Se dejaron activos el servidor de desarrollo y el proceso local de vencimientos.

## Optimización de experiencia y solicitudes de tienda — 28 de noviembre de 2026

- Séptima migración `20261128000000_store_checkout` aplicada en la base de desarrollo existente. No se ejecutaron seeds ni se sustituyeron productos o imágenes.
- `npm run typecheck`: aprobado; `npm run lint`: aprobado sin errores ni advertencias de ESLint. `npm test`: 32 pruebas aprobadas, incluyendo revisión del carrito, precios con centavos, selección disponible, saneamiento del carrito persistido, esquema público estricto y límites de lectura JSON por bytes.
- `npm run test:store:db`: aprobado. Se comprobó creación web con reserva, idempotencia, rechazo de token modificado, comprobante sin contacto/domicilio, bloqueo de pago sin cotizar, confirmación de envío, pago exacto, vencimiento de reserva pendiente y límite de solicitudes. Se eliminaron los registros ficticios propios.
- `npm run test:orders:db`: aprobado nuevamente con concurrencia real, reservas, movimientos, pagos, vencimientos, cancelaciones y devoluciones. Los registros temporales propios se retiraron.
- `npm run build`: aprobado tras los últimos cambios; incluye el comprobante privado y los endpoints nuevos. La compilación comprueba nuevamente TypeScript. El panel y la tienda conservan sus direcciones públicas aunque usan contenedores separados.
- Se mejoraron las validaciones visibles, el guardado del editor, los avisos de cambios pendientes y el lenguaje de las notificaciones. La cobertura del aviso incluye enlaces, cambios de ficha, filtros de pedidos que navegan y cierre/recarga; el botón Atrás interno no se considera cubierto por completo.

La biblioteca de conexión emitió un aviso sobre el cambio futuro de semántica de `sslmode=require`: en la versión instalada mantiene la verificación actual. No se debilitó TLS ni se modificaron credenciales. El proceso de vencimientos había mostrado fallos repetidos en una ejecución anterior; una ejecución nueva de `orders:expire` devolvió cero reservas vencidas y las pruebas de base aprobaron. La causa de los fallos anteriores no pudo reproducirse: se añadió diagnóstico seguro por tipo/código y no se presenta como resuelta la estabilidad prolongada.

No se efectuó una nueva revisión visual autenticada del recorrido completo. Las pruebas de servicio y HTTP no reemplazan la revisión del titular con un producto comercial real. Mercado Pago automático, tarifa automática de Correo y mensajes transaccionales siguen pendientes.

Comprobación HTTP final aprobada: inicio, producto publicado, checkout, ayuda, administración y pedidos respondieron 200 (el panel muestra acceso protegido sin sesión). Revisión de carrito: 200 para consulta válida, 400 para JSON inválido y 413 para cuerpo excesivo. Creación pública: 403 desde otro origen y 400 para datos incompletos. Comprobante y endpoint con token inválido: 404. Ruta de vencimientos: 503 esperado con CRON_SECRET sin configurar. No se crearon pedidos mediante esta comprobación HTTP ni se enviaron mensajes. Servidor y proceso local de vencimientos quedaron activos en http://localhost:3000. Next.js advirtió lentitud del sistema de archivos al iniciar, sin fallo de compilación; el proceso de reservas no mostró fallos durante esta comprobación breve.

## Optimización de catálogo real y operación — 28 de noviembre de 2026

El titular confirmó que los productos son reales. Se actualizaron veinte marcas internas y se retiró el aviso añadido por el seed en veinte descripciones. Se conservaron precios, stock, fotografías y publicación. Comprobación posterior: setenta productos, cero con marca anterior y cero con ese aviso en la descripción. Los pedidos históricos de prueba no se convirtieron en ventas ni se ejecutaron nuevos seeds.

Octava migración `20261128001000_operation_health` aplicada: supervisión de vencimientos e índice del límite de solicitudes. `npm run typecheck` aprobado tras incorporar el modelo y la navegación; la compilación de producción también aprobó. Los ajustes posteriores de presentación se vuelven a compilar antes del cierre.

`npm test`: 35 pruebas aprobadas. El ensayo de Atrás/Adelante inicialmente usaba una espera fija demasiado corta bajo carga; se reemplazó por esperar el estado de navegación, conservando las mismas comprobaciones. La prueba comprueba permanencia al cancelar, salida al confirmar y preservación del estado del enrutador. No sustituye una revisión real en varios navegadores.

`npm run test:store:db`: aprobado, incluyendo el nuevo circuito para retomar una solicitud. Se rechazaron intentos con stock insuficiente y precio modificado; dos reintentos concurrentes de la misma operación reservaron una sola vez y generaron un solo evento. Cancelar liberó esas unidades. `npm run test:orders:db` volvió a aprobar concurrencia, inventario, pagos, vencimiento, revisión, despacho y devoluciones.

`npm run test:store:http`: aprobado contra el servidor local. Creación 201, reintento 201 sin duplicación, reserva de una unidad, comprobante privado 200 sin contacto/domicilio y página de estado 200. El script retiró exclusivamente sus productos, pedido, cliente y contador propios. No cobró ni envió mensajes.

Comprobación HTTP de páginas: inicio, ficha, checkout, ayuda, administración, pedidos y salud respondieron 200. Se verificó ausencia de los avisos anteriores en inicio y ficha y del texto incorrecto sobre datos en ayuda. La revisión del carrito respondió con campos públicos explícitos, sin datos internos de proveedor o reserva. Cotización simulada retirada: 410. Origen externo: 403; solicitud incompleta: 400; comprobante inválido: 404; cron sin secreto: 503 esperado.

El proceso de vencimientos se reinició con supervisión. La consulta posterior confirmó revisión reciente registrada y sin código de error; esto demuestra funcionamiento durante esta prueba, no estabilidad durante toda una noche. Los fallos anteriores siguen sin causa reproducible: no se hicieron cambios especulativos en la conexión.

La revisión visual completa y autenticada no pudo completarse: el navegador integrado agotó el tiempo de respuesta y la alternativa de Chrome estaba minimizada sin poder activarse mediante las funciones disponibles. No se guardaron cambios comerciales ni se enviaron mensajes desde el navegador. Queda pendiente verificar visualmente la disposición móvil, el foco y los avisos con el titular.

La prueba de producción reveló una discrepancia entre el origen público y la dirección interna usada por Next. Se verificó la causa en el código instalado de Next (`next-server.js` y `resolve-routes.js`) y se centralizó la comprobación en request-origin.ts. Solicitudes y fotos usan NEXT_PUBLIC_SITE_URL como origen canónico en producción; las cookies de protección respetan HTTPS del sitio configurado. Dos pruebas nuevas cubren el servidor interno y el rechazo de orígenes ajenos. Resultado final de `npm test`: 37 pruebas aprobadas, ESLint aprobado. Configurar la dirección pública antes de compilar.

Se comprobó el arranque standalone de producción: salud 200, checkout pausado con aviso 200, nuevas solicitudes 503 mientras el proxy no está verificado y solicitudes de otro origen 403. La primera prueba encontró la dirección interna; después de corregir la causa, la verificación pasó usando el origen público configurado. La prueba de navegación también cubre wrappers conservados por Next durante Strict Mode/recarga en desarrollo: los controles retirados se vuelven transparentes y no alteran los índices de una instalación nueva.

Cierre: el build final volvió a aprobar con TypeScript, y ESLint y las 37 pruebas aprobaron después del refuerzo de recarga de navegación. El servidor de desarrollo se reinició en http://localhost:3000 y el proceso supervisado de vencimientos quedó activo. No se efectuó despliegue ni se habilitaron cobros automáticos. La revisión visual móvil y autenticada continúa pendiente por las limitaciones del navegador indicadas arriba.

## Bucle de recarga de desarrollo — 28 de noviembre de 2026

Se confirmó un bucle real: más de mil solicitudes de página y eventos HMR, con recargas cada uno o dos segundos, sin cambios de archivos fuente. No era el sondeo del carrito. La conexión de diagnóstico a /_next/hmr recibió órdenes Turbopack de tipo restart para el mismo chunk de entrada del navegador, sin módulos actualizados ni errores de compilación.

Se detuvo únicamente Next y se movió .next/dev a un respaldo dev-loop-backup fechado dentro de .next, verificando previamente ambas rutas. Con el mismo código y el estado de desarrollo regenerado, la observación de 24 segundos no recibió reinicios. Se desactivó experimental.turbopackFileSystemCacheForDev en next.config.ts para no reutilizar el grafo persistido anterior; la caché de build continúa con su configuración previa.

Después del reinicio con esta configuración: observación adicional de 25 segundos con socket conectado, consultas de inicio y catálogo HTTP 200, cero órdenes de reinicio y cero errores recibidos. npx tsc --noEmit y npm run lint aprobaron. Las pestañas que conservaran archivos del servidor anterior necesitan una recarga completa (Ctrl+F5); durante el cambio se observó un ChunkLoadError de una pestaña que solicitaba el chunk viejo. Se dejó activo el servidor en localhost:3000. No se modificaron datos comerciales, credenciales ni los intervalos de reservas.

## Guardado con conexión lenta — 28 de noviembre de 2026

El titular informó errores al cambiar campos, nombre y fotos en juego-de-vasos-bajos-navidad-2026. Se consultó su estado sin modificarlo: sus fotos estaban conservadas. El servicio de edición utilizaba el límite implícito de transacciones de Prisma (5000 ms); los registros mostraban operaciones de guardado por encima de ese plazo. Las pruebas anteriores usaban un puente sobre una transacción externa de 60 segundos y no ejercitaban el límite real del servicio.

Se reprodujo P2028 antes de corregir: una pausa controlada de 5,2 segundos dentro de una transacción real impidió el guardado y se comprobó rollback sin auditoría ni cambios parciales en un fixture propio. Después se configuraron maxWait=10000 y timeout=30000 únicamente en creación y edición administrativas. No se modificó la configuración global de conexión.

Se redujeron las escrituras: fotos y variantes sin cambios ya no se reescriben; solo se retiran fotos publicadas que quedaron fuera de la selección. La confirmación anterior del proveedor conserva su fecha. Permanecen los controles de versión, pertenencia de fotos, SKU e inventario reservado. Se añadió diagnóstico seguro por código y un mensaje específico de vencimiento que invita a conservar el formulario y reintentar.

npm run test:admin-save:db aprobó el guardado real con la pausa controlada en más de once segundos: cambio de nombre, publicación, selección de fotos, stock, auditoría y rechazo de versión antigua. npm run test:catalog:db y npm run test:media:db aprobaron nuevamente. Los fixtures propios se retiraron o revirtieron sin cambiar artículos comerciales. npx tsc --noEmit y npm run lint aprobaron. La confirmación final del guardado de los campos pendientes del titular requiere que vuelva a pulsar Guardar; no se guardaron valores adivinados en su ficha.

## Apertura de conexión y recuperación del catálogo — 28 de noviembre de 2026

Se observó en Home el error Connection terminated due to connection timeout. Se verificó el origen en pg-pool: ese mensaje se construye cuando vence el plazo para abrir un nuevo cliente y el controlador destruye su socket. La aplicación tenía connectionTimeoutMillis=10000. No corresponde al plazo de ejecución de una transacción que se corrigió en el guardado administrativo.

El diagnóstico de solo lectura confirmó conexión pooled, preferencia IPv4 ya configurada y TLS conservado. Tres aperturas nuevas con SELECT 1 respondieron correctamente en 1347, 1325 y 2035 ms. Esto confirma funcionamiento en esa prueba, pero no identifica si el corte anterior fue causado por red, reactivación del servicio u otra demora externa. No se presenta la suspensión de Neon como causa demostrada.

La aplicación ahora permite 15000 ms para abrir una conexión y conserva conexiones ociosas hasta 30000 ms para reutilizarlas en navegaciones cercanas. El máximo del pool sigue siendo cinco. No se cambiaron credenciales, TLS ni opciones globales del sistema. La lectura del catálogo tiene un único reintento tras 300 ms exclusivamente ante errores transitorios de conexión. Si vuelve a fallar, devuelve un error de disponibilidad, sin inventar un catálogo vacío ni mostrar stock anterior. Los guardados y cobros no se reintentan automáticamente. El carrito admite el margen de la recuperación en el servidor.

El botón de la pantalla de error usa retry, la API estable de Next 16.4.6 que vuelve a solicitar los datos; reset solo limpiaba el estado del error sin volver a obtenerlos.

Pruebas: npm test aprobó 41 casos, incluidos recuperación en dos intentos, corte del reintento después de dos fallos, rechazo de errores permanentes y causas cíclicas. npx tsc --noEmit y npm run lint aprobaron. Se inyectó el error exacto en la primera llamada de la lectura real del catálogo en un proceso aislado: la segunda llamada consultó Neon y devolvió 21 productos publicados. Solo se ejecutaron lecturas; no se alteraron artículos ni pedidos.

Referencias: https://neon.com/docs/connect/connection-latency y https://node-postgres.com/apis/pool. La documentación de error/retry se leyó en node_modules/next/dist/docs de la versión instalada.

Cierre de esta corrección: build de producción aprobado y procesos de tienda y reservas reiniciados para aplicar el nuevo pool. Inicio: dos consultas HTTP 200 con tarjetas de productos renderizadas (14518 ms incluida la compilación inicial y 1383 ms en la segunda). Ficha de vasos: HTTP 200 con contenido completo. API de revisión del carrito: HTTP 200 con los productos actuales. El error original no volvió a aparecer durante estas comprobaciones; no se afirma eliminar posibles fallos futuros de la red o del servicio externo.

## Carrusel de campañas del inicio — 28 de noviembre de 2026

El titular aclaró con una captura que el bloque verde corresponde a la cabecera y la franja inferior a beneficios. Se convirtió solo la cabecera en un carrusel; los beneficios mantienen su componente independiente debajo.

La primera versión incorpora Navidad, vajilla y cocina, con enlaces al catálogo, controles de anterior/siguiente, indicadores, flechas de teclado, deslizamiento táctil y reproducción automática opcional cada 7,5 segundos. Arranca en modo manual. La reproducción se pausa al interactuar con enlaces/controles y mientras el puntero está sobre el carrusel; no avanza con la pestaña oculta. Se respeta la reducción de animaciones. Solo se renderiza una diapositiva y un título principal a la vez.

Las campañas son editoriales: no agregan descuentos ni alteran precios, stock o pedidos. Navidad tiene vigencia hasta el inicio del 26 de diciembre de 2026 en Buenos Aires; las otras dos no tienen fecha de vencimiento. La selección y el orden se definen en src/lib/campaigns.ts. Los productos siguen siendo reales; las composiciones decorativas se identifican como ilustración de colección.

Quedó pendiente la preferencia del titular sobre gestionar campañas desde el panel. Por ahora la configuración está en el proyecto; no se afirma que exista administración de campañas, carga de banners ni una integración de descuentos. El componente recibe datos separados de su presentación para poder conectar ese módulo después.

La revisión en Chrome confirmó cambio manual, avance por teclado, contador/indicadores, reproducción/pausa y separación visual respecto de beneficios. Se utilizó una pestaña de prueba y se cerró al terminar, conservando la pestaña original y su filtro. La disposición móvil tiene estilos específicos y manejo táctil; no se presenta como probado en un teléfono físico.

npx tsc --noEmit y npm run lint aprobaron. npm test aprobó 43 casos, incluidos vigencia, orden, extremos de navegación y carrusel vacío o de una sola campaña.

Cierre: build de producción aprobado. Servidor de desarrollo reiniciado en localhost:3000. La comprobación HTTP final respondió 200 con el carrusel antes de los beneficios, los controles presentes y exactamente un h1 en el inicio. No se aplicaron migraciones ni se modificaron productos, precios, fotos o pedidos para incorporar las campañas.

## Búsqueda directa desde la cabecera — 28 de noviembre de 2026

Se agregó /buscar reutilizando la grilla y sus filtros. La cabecera envía el formulario a esa ruta y conserva el término. El inicio redirige enlaces anteriores con q antes de consultar el catálogo, preservando categoría, orden y disponibilidad. La búsqueda ignora mayúsculas, acentos y espacios exteriores; tiene estado vacío y permite quitar el término o limpiar filtros. Los resultados no incluyen el carrusel ni las secciones editoriales del inicio.

Comprobaciones HTTP: mantel devuelve 200 y una tarjeta; MANTEL con espacios exteriores también devuelve una tarjeta; un término inexistente devuelve 200, cero tarjetas y el mensaje de estado vacío; consulta vacía devuelve 21 tarjetas. El enlace anterior /?q=mantel&sort=asc llega a /buscar?q=mantel&sort=asc. El término permanece en el campo y existe un título principal en resultados. TypeScript aprobó. No se modificaron productos, fotos, precios, stock ni pedidos. Se intentó revisar en el navegador, pero la herramienta no respondió; no se presenta como comprobación visual completa.

Cierre de búsqueda: ESLint y build de producción aprobaron; /buscar figura entre las rutas compiladas. Se reinició el servidor de desarrollo después del build.

## Alta desde proveedor: mantel de gasa negro — 29 de noviembre de 2026

Se creó y verificó el producto real Mantel de gasa de algodón negro, categoría Mesa y textiles, slug mantel-gasa-algodon-negro. Incluye tres variantes (200 × 140, 250 × 140 y 300 × 140 cm), los SKU del proveedor, una foto incorporada al almacenamiento de Órbita y descripción propia. Fuente y observación de precios/disponibilidad en data/mantel-gasa-negro-distrito-blanco.json y en la auditoría del alta. El stock de 13/7/0 observado en el proveedor no se trasladó a inventario propio ni se habilitó como disponibilidad confirmada.

Queda oculto con precio de venta pendiente (valor interno 0), stock propio 0 y proveedor sin confirmar. Antes de publicar: definir precios de venta, confirmar reposición y plazo por medida, completar peso y dimensiones del paquete. La descripción normaliza las medidas desde el texto del proveedor; su selector mezcla metros y cm. No se asumió que el peso de metadatos de una variante represente los tres paquetes. La carga no modifica otros productos, pedidos ni reservas. Script de importación conservador: ante un slug o SKU existente, informa el registro y no lo sobrescribe. Lectura posterior confirmó tres variantes y una foto.

## Alta desde proveedor: mantel Horizon Negro — 29 de noviembre de 2026

Creado y verificado Mantel de gasa de algodón Horizon Negro, slug mantel-gasa-algodon-horizon-negro, categoría Mesa y textiles, tres variantes 200/250/300 × 140 cm y una foto propia del modelo incorporada a Cloudinary. La observación del proveedor indicaba 18/0/0 unidades por medida y precios mayoristas de $8.162/$10.010/$11.550. Se conservaron como referencias internas en data/mantel-gasa-horizon-negro-distrito-blanco.json y en la auditoría del alta. No se asignan a inventario propio ni a precios de venta. Registro oculto, sin precio comercial, sin disponibilidad confirmada, pendiente de plazo y datos de embalaje. Lectura posterior confirmó tres variantes y una imagen; sin modificaciones al mantel negro anterior. El importador admite ahora un archivo de origen explícito y su slug, conservando el comportamiento anterior por defecto y sin sobrescribir productos existentes.

## Alta desde proveedor: mantel Lines Azul — 29 de noviembre de 2026

Creado y verificado Mantel de gasa de algodón Lines Azul, categoría Mesa y textiles, slug mantel-gasa-algodon-lines-azul, tres variantes (200/250/300 × 140 cm) y una foto específica del modelo incorporada al almacenamiento de Órbita. Fuente y precios mayoristas observados ($8.162/$10.010/$11.550) registrados en data/mantel-gasa-lines-azul-distrito-blanco.json y en auditoría. Disponibilidad observada del proveedor: 4/0/0 unidades; no se convirtió en stock propio ni confirmado. Se conserva oculto, con precio de venta pendiente, stock propio cero y pendientes de plazo de reposición y embalaje. Se reutilizó el importador existente sin cambios de código. Lectura posterior confirmó tres variantes y una imagen. No se modificaron los productos anteriores.

## Formulario de Clerk en Vercel — 29 de noviembre de 2026

La publicación shop-orbita.vercel.app/admin/ingresar ya recibía las claves y renderizaba ClerkProvider/SignIn, pero pedía /__clerk/npm/@clerk/clerk-js@6/dist/clerk.browser.js, que respondía HTTP 404. La versión instalada de Clerk activa automáticamente ese proxy en dominios de producción .vercel.app con claves de producción. src/proxy.ts solo coincidía con /admin/:path*, por lo que el SDK no podía atender sus archivos ni su API. Se agregó /__clerk/:path* al matcher, conservando la comprobación de configuración y las validaciones de identidad y ADMIN_USER_IDS. No se agregan claves, cuentas ni permisos administrativos.

Prueba de regresión con el evaluador oficial de rutas de Next: las páginas administrativas y las rutas Clerk de scripts/API pasan por el proxy; catálogo, checkout, recursos de Next y prefijos parecidos ajenos permanecen fuera. La verificación en Vercel requiere desplegar la corrección y comprobar nuevamente el script y el formulario. Referencia: https://clerk.com/docs/guides/dashboard/dns-domains/proxy-fapi

TypeScript, ESLint de los archivos modificados y las dos pruebas de rutas aprobaron antes de publicar la corrección.

## Información de envíos y elección de despacho — 29 de noviembre de 2026

ShippingInformation comparte la información en /ayuda, fichas y checkout, con dos puntos declarados por el titular y el aviso de envío a cargo del comprador. San Miguel utiliza el código de referencia 1663; CABA, 1104 y Av. Antártida Argentina 1100. La UI informa que son puntos de despacho, sin retiro público en Órbita. El comprador selecciona el origen al solicitar; se valida con enum y persiste en deliveryAddress.shippingOriginId por el servicio de pedidos existente. La administración muestra el origen. Los pedidos anteriores, sin campo, no se modifican.

Pruebas: 11 casos de envíos, solicitudes y estados de pedidos aprobados; abarcan ambos orígenes, paso del dato entre schemas, rechazo de un origen ajeno y de importes inyectados, compatibilidad anterior y contenido de la información. TypeScript y ESLint aprobaron; git diff --check sin errores. /ayuda respondió 200 con ambos puntos y política de pago. /checkout respondió 200; su formulario requiere hidratación y selección de productos, por lo que esa consulta HTTP no verifica su interacción. No se generaron pedidos reales, cobros, rótulos ni solicitudes a la API de Correo.

El titular aclaró finalmente que no dispone aún de acceso a la API. La integración automática permanece pendiente; no se usan como credenciales de integración las del portal ni se inventan tarifas. Las direcciones son los puntos indicados por el titular; no se acredita todavía su identificación o admisión operativa en la API. B1663 y C1104 se usan como referencias visibles, no como CPA completo de ocho caracteres.

## Validaciones del checkout — 2 de diciembre de 2026

Se separaron datos personales y domicilio de entrega. Nombre y apellido: solo letras con tildes/ñ y espacios. Email obligatorio con formato válido; teléfono con ejemplo de país/área y validación existente; DNI obligatorio de 7 u 8 dígitos sin puntos. Hay avisos en los campos personales al perder foco y al corregir errores. El servidor valida los mismos datos. Se marca requerido el domicilio y se conserva el control de CP/CPA.

El DNI se guarda únicamente como recipientDni del JSON privado de entrega de cada pedido y se muestra en administración autenticada. No aparece en el comprobante público ni se almacena por la aplicación en localStorage/sessionStorage. No requiere migración. El alta manual sigue admitiendo documentos no informados y los pedidos históricos no se alteran.

npm test aprobó 57 casos. TypeScript aprobó. npm run test:store:db verificó persistencia del documento, exclusión del comprobante público, idempotencia, reservas y estados; los registros temporales propios se retiraron. No se procesaron pagos reales ni se modificaron artículos/pedidos del negocio. La validación de formato no prueba identidad del DNI, existencia del buzón ni validez postal del domicilio. Integración con Correo pendiente de credenciales; su documentación no acredita un servicio general de certificación de calle y altura.

Cierre: ESLint aprobó los archivos modificados del formulario, validaciones, persistencia y pruebas. Cambios preparados localmente sobre main; aún no publicados.

## Georef y domicilio estructurado — 2 de diciembre de 2026

Prueba real de Georef: buscar por nombre San Miguel podía incluir resultados de San Miguel del Monte. Se acotó por provincia e ID de localidad censal; respuestas con provincia, localidad o altura diferentes se descartan. La interfaz requiere selección explícita de sugerencia o aceptación de revisión manual. Consultas canceladas o respuestas antiguas no reemplazan una dirección posterior. La aplicación no envía datos de identificación/contacto a Georef ni guarda sus búsquedas en caché persistente. Se añade atribución al servicio y explicación en ayuda.

npm test: 60 casos aprobados. TypeScript y ESLint aprobaron los archivos nuevos y modificados. Endpoint local comprobado con datos públicos de ejemplo: búsqueda de localidad 200 con cinco opciones; dirección acotada a San Miguel 200 con una opción; provincia inválida 400; origen externo 403. La primera llamada HTTP venció durante la compilación inicial de desarrollo; al finalizar la compilación se repitió y respondió normalmente. No se confunde este retraso de compilación con un fallo del servicio externo.

No se certifica la existencia de una vivienda ni la cobertura postal. Las cuotas de Georef son compartidas y la protección de 30 solicitudes/minuto del endpoint es por instancia, no un límite global distribuido. Se mantiene la carga manual como degradación controlada. No se aplican migraciones ni se crean envíos, rótulos o cobros.

Cierre: la prueba de persistencia de tienda aprobó también addressParts y MANUAL_REVIEW en la entrega privada, junto con privacidad del comprobante y el circuito de reserva. Registros temporales propios retirados. TypeScript y ESLint finales aprobados. Cambios locales en main, pendientes de publicación.

## Checkout por pasos — 2 de diciembre de 2026

63 pruebas automatizadas aprobadas: se agregaron validación de datos personales sin exigir entrega anticipada, confirmación obligatoria del domicilio, conservación de los valores que componen la solicitud y resolución de paso/control ante errores. Se extrajo checkoutDeliverySchema para compartir las mismas reglas de coherencia entre la transición de Entrega y el endpoint de creación; se conserva la compatibilidad de datos anteriores. TypeScript y ESLint aprobaron. Los campos personales y DeliveryAddressFields permanecen montados, incluso ocultos, y no se deshabilitan por etapa. Las reservas solo se solicitan al confirmar el tercer paso; no se hicieron pedidos reales para esta modificación. Recorrido interactivo local aprobado en escritorio y viewport móvil de 390 × 844: errores de datos vacíos, avance al domicilio, confirmación manual obligatoria, resumen final y regreso para editar conservando datos y confirmación. El ancho útil de 375 px no mostró desbordamiento horizontal. Se detuvo antes de confirmar; sin pedidos, reservas, pagos ni cambios de stock. Se retiró el artículo agregado para la prueba y se restauró la selección previa del navegador.

La prueba en navegador detectó que un control llamado method ocultaba la propiedad HTMLFormElement.method usada por la protección de salida. Se corrigió leyendo el atributo HTML mediante getAttribute; se repitió el avance y llegó a revisión final sin repetir ese fallo. ESLint aprobó el componente corregido. No se publica automáticamente; cambios locales sobre main.

## Destino sin decisiones logísticas y sugerencias directas — 2 de diciembre de 2026

65 pruebas aprobadas. Se comprueba que la solicitud pública solo recibe el destino y rechaza origen o modalidad inyectados; la confirmación administrativa requiere ambas decisiones. La búsqueda puede comenzar sin un ID de localidad seleccionado y solo resuelve automáticamente nombres exactos con un único ID censal, incluso ante nombres similares o respuestas duplicadas. TypeScript y ESLint aprobaron.

npm run test:store:db aprobó persistencia de una solicitud sin modalidad ni origen, asignación de ambos al cotizar desde administración y conservación de DNI/dirección privados, idempotencia, stock, reserva, vencimiento y privacidad del comprobante. Registros temporales propios retirados; sin cambios en artículos ni pedidos del negocio ni cobros externos. Sin migraciones.

Recorrido en navegador local: formulario de entrega sin selectores de despacho o modalidad; el botón de sugerencias se habilitó con Buenos Aires, San Miguel, Belgrano y altura 1398, sin búsqueda previa de localidad. La consulta real resolvió la localidad y devolvió una dirección que pudo aplicarse. Editar la calle invalidó su confirmación. Vista móvil de 390 × 844 comprobada, ancho útil y contenido de 375 px sin desbordamiento. Sin errores de consola en la consulta/aplicación. No se crearon pedidos desde el navegador y se conservó su compra existente. Cambios locales sobre main, pendientes de publicación; refrescar clientes abiertos tras desplegar por el cambio del contrato público.

## 403 en sugerencias de producción — 2 de diciembre de 2026

Reproducción pública: POST https://shop-orbita.vercel.app/api/delivery/georef con Origin https://shop-orbita.vercel.app y búsqueda Retiro/provincia 02 devuelve 403 y el mensaje Solicitud no permitida. Un origen externo también devuelve 403. Ese mensaje procede de allowedRequestOrigin antes de consultar Georef; no es un rechazo del proveedor ni un problema del texto Retiro. El valor efectivo de NEXT_PUBLIC_SITE_URL en el despliegue no pudo verificarse mediante CLI (sin CLI de Vercel ni proyecto local enlazado). El código exige en producción coincidencia exacta con el origen configurado: revisar Production y redeploy con https://shop-orbita.vercel.app. No ampliar orígenes ni confiar en encabezados enviados por el cliente para ocultar una configuración incorrecta.

Consulta directa al proveedor público: localidades?provincia=02&nombre=Retiro&max=10 devolvió 200 con Retiro, Comuna 1, ID de entidad 0200701004 e ID censal 02007010, compatibles con las validaciones actuales. El formulario debe seleccionar Ciudad Autónoma de Buenos Aires como provincia. El error de producción se debe resolver antes de poder probarlo allí. No se crearon pedidos ni se alteraron credenciales, variables o despliegues durante estas comprobaciones.

## Código postal pendiente y revisión del operador — 2 de diciembre de 2026

69 pruebas automatizadas aprobadas, TypeScript y ESLint sin errores. Los casos nuevos cubren código vacío únicamente con elección explícita de pendiente, domicilio completo obligatorio, rechazo de códigos inválidos y estados contradictorios, compatibilidad de solicitudes sin el nuevo indicador, conservación del indicador al recopilar el formulario y rechazo de una revisión postal inyectada por el comprador. La operación QUOTE exige código postal y confirmación de revisión del operador.

npm run test:store:db aprobó creación de una solicitud con postalCode vacío, postalCodePending=true y postalCodeReviewed=false; cotizaciones inválidas rechazadas antes de modificar su estado; corrección del código a B1663ABC, persistencia de postalCodePending=false y postalCodeReviewed=true y conservación de DNI/domicilio privados. También aprobó idempotencia, reservas, stock, vencimiento y exclusión de la entrega del comprobante público. Registros temporales propios retirados, sin modificaciones a artículos o pedidos del negocio ni pagos externos.

Navegador local: enlace de consulta con target=_blank y destino oficial, campo postal deshabilitado al marcar la opción, valor enviado vacío mediante campo oculto y checkbox explícito. El valor anterior se recupera al desmarcar; provincia, localidad, calle, altura y elección pendiente se conservan al volver entre pasos. Se comprobó móvil de 390 × 844 sin desbordamiento (375 px de ancho útil y de contenido) y sin errores de consola. No se modificó la compra existente ni se crearon pedidos desde el navegador. El artículo existente estaba bajo pedido y bloqueó la transición a revisión final por su política de disponibilidad; la aceptación del código pendiente y su confirmación administrativa se verificaron con schemas y persistencia, no se atribuyen a ese recorrido visual. No requiere migraciones. Cambios locales en main, pendientes de publicación.

## Checkout compacto y avance sin Georef obligatorio — 2 de diciembre de 2026

69 pruebas, TypeScript y ESLint aprobaron. Casos actualizados verifican que un domicilio completo sin addressReview (o con el valor vacío de clientes anteriores) se registra como CUSTOMER_ENTERED; conservar MANUAL_REVIEW y CUSTOMER_CONFIRMED anteriores sigue siendo válido. Un estado de verificación inventado se rechaza. Se mantienen validación de calle/altura, coherencia de provincia/localidad, domicilio formateado y control postal.

Recorrido local en navegador con un artículo disponible: menú de categorías ausente en checkout y presente en producto; título compacto, subtítulo nuevo, sin título de etapa duplicado ni aviso superior de reserva. Se llegó al tercer paso con Retiro, AV ANTARTIDA ARGENTINA 1480 y CP 1104 sin abrir sugerencias ni marcar revisión. Luego se buscaron sugerencias reales, aparecieron dos alternativas, se cerró el desplegable sin elegir ninguna y se volvió a avanzar con la dirección original. El tercer paso la identifica como ingresada por el comprador. En móvil 390 × 844 también se llegó a revisión con el código postal pendiente, sin errores de consola ni desbordamiento horizontal (375 px de contenido y ancho útil). No se confirmó ningún pedido; la selección original del navegador se restauró y las pestañas temporales se cerraron.

Persistencia: el primer intento terminó con PrismaClientKnownRequestError y retiró sus fixtures. Se agregó al verificador un diagnóstico de etapa y código que no imprime credenciales ni datos de conexión. La segunda ejecución de npm run test:store:db aprobó CUSTOMER_ENTERED, privacidad del comprobante, idempotencia, reserva, cotización, pago de prueba, vencimiento y límites; fixtures retirados. El fallo inicial no se reprodujo y su causa no quedó determinada; no se cambiaron tiempos, reintentos de escritura, credenciales ni configuración global para darlo por resuelto. Las escrituras del verificador afectaron únicamente sus registros temporales de desarrollo.
