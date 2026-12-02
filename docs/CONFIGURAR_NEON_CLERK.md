# Conectar Neon y habilitar administración

Las credenciales se completan en `.env.local` en tu computadora. No se pegan en el chat, no se incluyen en capturas y no se guardan en Git. El panel permite probar borradores sin configurar servicios; esos cambios no modifican el catálogo público.

## Neon de desarrollo

1. Crear una cuenta y un proyecto en [Neon](https://console.neon.tech). Elegir una base o rama dedicada a desarrollo.
2. En Connect, copiar la conexión con pooling a `DATABASE_URL` y la conexión directa del mismo proyecto a `DIRECT_URL`. Conservar las opciones TLS que provee Neon.
3. Mantener `APP_ENV=development` y `CATALOG_SOURCE=demo` hasta aplicar migraciones y cargar la muestra.
4. Ejecutar desde el proyecto:

```powershell
npm run db:deploy
$env:SEED_DEMO = 'CONFIRM_DEVELOPMENT'
npm run db:seed
Remove-Item Env:SEED_DEMO
npm run db:check
```

`db:check` solo consulta la conexión y presencia de tablas. No imprime la URL, usuario, contraseña ni contenido de tablas. Si falla, no repetir migraciones sin revisar el diagnóstico. El seed no sobrescribe productos existentes y contiene pedidos ficticios, por lo que solo se usa en desarrollo.

## Clerk de desarrollo

1. Crear una aplicación Development en [Clerk Dashboard](https://dashboard.clerk.com).
2. Completar `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` y `CLERK_SECRET_KEY` con sus claves de desarrollo. No usar producción.
3. Reiniciar Next.js. Abrir `/admin/ingresar` e iniciar sesión; crear el usuario mediante el flujo configurado en Clerk si todavía no existe.
4. En Clerk Dashboard, abrir ese usuario y copiar su ID `user_…` a `ADMIN_USER_IDS` en `.env.local`. Para varios administradores, separar IDs con comas. No se autoriza automáticamente al primer usuario ni a todos los usuarios registrados.
5. Ejecutar `npm run env:check`. Muestra únicamente si cada variable está configurada; no muestra valores ni garantiza que una clave sea válida.
6. Cambiar `CATALOG_SOURCE=database` y reiniciar Next.js. Entrar a `/admin` con el usuario autorizado.

Las claves públicas de Clerk se incorporan al build: al cambiarlas, reconstruir antes de usar `npm start` o Docker. En desarrollo basta reiniciar. Los permisos se verifican en servidor al acceder y nuevamente al guardar. Ocultar botones no sustituye la autorización.

## Comportamiento del editor

- Modo demo: guarda borradores por navegador, permite restaurarlos y descartarlos; no escribe en PostgreSQL ni altera la tienda pública.
- Modo database: edita nombre, descripción, categoría, visibilidad, destacados, precios, colores, presentación, stock físico y reglas de abastecimiento de variantes existentes.
- El stock físico incluye unidades reservadas; no puede bajarse por debajo de ellas.
- Una edición sobre una versión antigua se rechaza y requiere recargar. Variantes de otro producto o repetidas no se aceptan.
- Cada guardado real registra administrador, producto y valores anteriores y posteriores en `AdminAudit`. Los ajustes físicos generan movimientos de stock, todo dentro de una transacción.

El panel ya permite crear productos ocultos, agregar variantes y ocultarlas. No elimina variantes con historial. Proveedores y cobros automáticos continúan pendientes. Pedidos de WhatsApp y reservas de stock propio ya están implementados; ver el circuito de pedidos al final de esta guía.

## Cuando termines

Podés avisar únicamente «variables completadas». No enviar valores. La configuración real de cuentas, el login externo y la escritura en Neon deben verificarse con tus servicios; las pruebas locales no se presentan como integración externa completada.

## Conexión verificada en este proyecto

Se utiliza por decisión del titular la rama de Neon llamada production como entorno de desarrollo inicial. Se verificó que estaba vacía antes de aplicar las tres migraciones. Se cargaron veinte productos, cuarenta variantes, un cliente ficticio, un proveedor ficticio y tres pedidos de prueba. No se cargaron ventas ni datos personales reales.

La configuración local ya utiliza CATALOG_SOURCE=database. Clerk y ADMIN_USER_IDS están configurados. Se verificó que el ID autorizado pertenece a la aplicación; el titular confirmó el ingreso al panel y un guardado en PostgreSQL.

En esta computadora, la autoselección IPv4/IPv6 de Node produjo ETIMEDOUT. Las conexiones directas por IPv4 con certificado TLS verificado funcionaron. DATABASE_IPV4_ONLY=true habilita un ajuste optativo de los valores de red por defecto del proceso Node. No cambia DNS ni firewall del sistema, no fija una IP de Neon y no reduce la validación TLS. La plantilla lo deja en false para otros entornos.

El seed abre la conexión antes de su transacción y permite 20 segundos de espera y hasta 120 segundos de ejecución para la carga inicial remota. No volver a ejecutar el seed para actualizar productos editados: conserva registros existentes.


## Fotos e Instagram

Cloudinary conserva los archivos; Neon guarda las referencias, descripciones, orden y asociación a variantes. Crear una cuenta en [Cloudinary](https://cloudinary.com/pricing) y usar un entorno dedicado a desarrollo. En Settings > API Keys obtener los tres valores y completarlos únicamente en `.env.local`:

```dotenv
CLOUDINARY_CLOUD_NAME=TU_CLOUD_NAME
CLOUDINARY_API_KEY=TU_API_KEY
CLOUDINARY_API_SECRET=TU_API_SECRET
```

Las variables están incluidas en las plantillas. En esta computadora el titular ya configuró Cloudinary y confirmó el funcionamiento de las fotos; en otra PC hay que completarlas privadamente. No compartirlas en el chat ni subirlas a Git. No hace falta un preset de carga sin firma: el servidor firma las subidas y verifica el permiso administrativo. Ver [autenticación de Cloudinary](https://cloudinary.com/documentation/authentication_signatures).

1. Reiniciar `npm run dev` al completar las variables. El nombre del entorno también configura qué imágenes puede servir Next.js.
2. Abrir un producto en `/admin`. Seleccionar fotos JPG, PNG o WebP de hasta 3 MB cada una, con un máximo de ocho por producto.
3. Escribir una descripción de cada foto. Usar las flechas para ordenar: la primera será la portada del catálogo. Elegir todas las variantes o una variante concreta; la galería de esa variante muestra sus fotos y las generales.
4. Guardar los cambios para publicar la selección junto con los datos del producto. Subir archivos solamente no los incorpora al catálogo público.
5. Quitar una foto y guardar la retira de la tienda. El archivo permanece en Fotos disponibles y en Cloudinary para poder recuperarlo. No se elimina físicamente ni se libera espacio automáticamente.
6. Pegar un enlace HTTPS a un reel o publicación en Video en Instagram y guardar. La ficha muestra Ver video en Instagram, que abre otra pestaña. No se descargan videos ni se carga un reproductor externo. Vaciar el campo quita el enlace. Los parámetros de seguimiento se eliminan al guardar.

Las fotos se decodifican en el servidor, se convierten a WebP hasta 2000 × 2000 píxeles sin ampliar y se eliminan metadatos EXIF. No se admiten SVG, GIF, archivos animados ni imágenes que superen 40 megapíxeles. Una carga parcial conserva las fotos que alcanzaron a subirse. Si se cambia de producto sin guardar, se pueden recuperar después desde Fotos disponibles.

El límite de cuarenta fotos sin publicar por producto evita acumular cargas indefinidamente. La limpieza física de archivos, incluidos archivos huérfanos si una subida remota termina pero falla su registro en Neon, queda como tarea de mantenimiento manual; no borrar en Cloudinary fotos todavía referenciadas por la tienda. Usar fotos y videos propios o con autorización.

Para otra PC, ejecutar `npm ci` y `npm run db:deploy` para obtener la nueva tabla ProductImage y el campo instagramUrl sin repetir el seed. Para desplegar o cambiar el nombre del entorno de Cloudinary, volver a compilar. En Docker pasar el nombre como argumento de build; API Key y API Secret solo se necesitan al ejecutar:

```powershell
docker compose --env-file .env.local build
docker compose --env-file .env.local up -d
```

El plan gratuito tiene límites de uso: revisar almacenamiento, transformaciones y transferencia en Cloudinary antes del lanzamiento. Las copias de Neon no contienen las fotos; conservar respaldo de los archivos y sus referencias.

`npm run test:media:db` comprueba publicación, orden, variantes, retiro, conflictos y auditoría sobre PostgreSQL. Requiere `APP_ENV=development`; crea datos temporales dentro de una transacción que siempre se revierte. No necesita subir archivos a Cloudinary.


## Crear productos y administrar variantes

1. Abrir `/admin` y elegir Nuevo producto. Completar nombre, descripción, categoría, SKU, presentación y color de la primera variante. Si no se conoce el precio, dejarlo vacío; cero representa un dato pendiente y no una oferta gratuita.
2. Crear producto oculto. Se asigna una URL estable y se abre el editor. Este primer guardado permite subir fotos vinculadas al nuevo producto.
3. Agregar fotos y variantes. Cada variante tiene su propio SKU, precio, color, presentación y stock. Los SKU se normalizan a mayúsculas y no pueden repetirse en toda la tienda, incluso entre variantes ocultas.
4. Completar peso y medidas del paquete embalado. Revisar los días de preparación y la confirmación del proveedor si se venderá bajo pedido.
5. Para publicar un producto real: quitar Datos de muestra, reemplazar textos pendientes, agregar al menos una foto, completar el paquete y definir precios positivos para todas las variantes visibles. Marcar Publicado y guardar. Puede publicarse sin existencias: se mostrará sin disponibilidad, sin aceptar unidades inexistentes.
6. Quitar Variante visible para retirarla del catálogo. Conserva inventario, reservas, movimientos y pedidos anteriores. Si una foto está asociada a esa variante, reasignarla o retirarla antes de guardar un producto publicado. Una variante nueva todavía sin guardar puede descartarse.
7. Quitar Publicado y guardar para ocultar el producto completo. Su ficha deja de estar disponible en el catálogo público. Los cambios mantienen auditoría y control de versión.

Los filtros Todos, Publicados, Ocultos, Con precio pendiente y De muestra permiten revisar el avance. La búsqueda reconoce nombre y SKU. Si el servidor informa que otra edición se guardó primero, recargar para recuperar la versión vigente.

## Cincuenta propuestas navideñas

El titular pidió una carga inicial sin disponer todavía de productos o proveedores definidos. Se crearon cincuenta propuestas ocultas con identificadores NAV-2026-001 a NAV-2026-050: doce de vajilla, quince de mesa, quince de cocina y ocho de organización. Las veinte fichas anteriores y sus fotos se conservaron; hay setenta productos en la base al cerrar esta carga.

La selección es orientativa de bazar y regalos de Navidad, no un ranking verificado de ventas. Se tomaron como referencias de surtido los listados de [bazar navideño de Mercado Libre Argentina](https://listado.mercadolibre.com.ar/bazar-navide%C3%B1o) y la colección de [Navidad de CasaAmor](https://casaamor.com.ar/productos?cat=Navidad). No se copiaron sus precios, stock, fotografías ni descripciones comerciales.

Cada propuesta tiene una variante inicial con SKU propio. Precio y stock internos son cero, embalaje pendiente y presentación/color a confirmar. Para publicarla hay que reemplazar la descripción del borrador y completar los datos reales. No hay pedidos ni proveedores ficticios nuevos en esta carga.

Usar [catalogo-navidad-50.csv](../data/catalogo-navidad-50.csv) como hoja de trabajo para conseguir cotizaciones y completar datos; el archivo no se importa automáticamente al editarlo. El panel es el medio para guardar los datos definitivos.

La carga se conserva al cambiar de PC y no necesita repetirse. Si se usa otra base de desarrollo, aplicar las cinco migraciones y ejecutar explícitamente:

```powershell
$env:SEED_CHRISTMAS = 'CONFIRM_DEVELOPMENT'
npm run db:seed:christmas
Remove-Item Env:SEED_CHRISTMAS
```

El comando requiere APP_ENV=development. Omite los IDs ya presentes, no sobrescribe modificaciones ni publica productos. Es independiente del seed original con veinte artículos y pedidos ficticios. `npm run test:catalog:db` verifica creación, variantes, publicación, SKU duplicados, reservas y auditoría en una transacción que se revierte.


## Pedidos de WhatsApp y reservas

El menú Pedidos en `/admin/pedidos` exige la misma sesión y permiso administrativo del catálogo. La lista tiene acciones y filtros fuera de su área desplazable. Permite buscar por número, cliente y teléfono; filtrar por estado y recorrer páginas de cincuenta pedidos. Los datos de clientes y el historial solo se consultan después de verificar acceso.

### Crear y cobrar un pedido

1. Elegir Nuevo pedido. Completar nombre y teléfono con código de país; el email es opcional. Informar dirección, localidad, provincia y código postal.
2. Agregar variantes publicadas con precio positivo y stock propio. No se aceptan artículos ocultos, precios pendientes ni abastecimiento bajo pedido. La disponibilidad mostrada descuenta reservas vigentes.
3. Registrar el costo de envío acordado y confirmar su modalidad. No hay consulta automática a Correo: escribir cero solamente si el envío se acordó sin cargo.
4. Elegir duración de reserva: treinta minutos, dos horas, seis horas o veinticuatro horas. Crear pedido y reservar stock guarda cliente, entrega, precios, variantes y condiciones como una fotografía de la venta. Los precios se verifican otra vez en el servidor.
5. Copiar resumen permite pegar el detalle en WhatsApp. La aplicación no envía mensajes, genera enlaces de pago ni realiza cobros.
6. Verificar la acreditación en Mercado Pago. Registrar pago verificado exige referencia de operación, importe exacto del pedido y confirmación de verificación. El registro es manual y no constituye una validación automática del proveedor. Una referencia no puede acreditarse en dos pedidos.
7. Iniciar preparación, registrar transportista y seguimiento al despachar y confirmar la entrega. El seguimiento es obligatorio para envío nacional y opcional para reparto local.

Al crear se incrementa la reserva y no se descuenta stock físico. Al registrar el pago durante la reserva se descuentan ambos. Los cambios invalidan versiones abiertas del editor de productos para evitar que un formulario viejo reponga unidades vendidas. Reintentar la misma solicitud no duplica el pedido, pago, movimiento ni evento. Las acciones sobre una versión desactualizada requieren recargar.

### Vencimiento pagos tardíos y cancelación

Al vencer una reserva pendiente, las unidades se liberan y el pedido pasa a Reserva vencida. Un pago registrado después de vencer o cancelar pasa a Requiere revisión; no toma stock automáticamente. Asignar stock y confirmar comprueba la disponibilidad de todos los artículos y descuenta las unidades en una transacción. Si no alcanza, revisar abastecimiento o cancelar y gestionar la devolución.

Cancelar exige motivo. Antes del pago libera la reserva; después del pago y antes del despacho restituye las unidades y marca devolución pendiente. La devolución de dinero debe realizarse y verificarse en Mercado Pago; Registrar devolución verificada solo conserva referencia e importe. No se cancela ni reintegra stock automáticamente después del despacho o la entrega: el circuito de devoluciones físicas queda pendiente.

No se admiten pagos parciales, reservas de proveedor, edición de líneas de un pedido creado ni despachos parciales en este hito. Para corregir artículos antes del pago, cancelar y crear un pedido nuevo; el anterior conserva su historial. El módulo no sustituye la facturación.

### Procesar los vencimientos

El panel revisa vencimientos al abrirse, cada sesenta segundos mientras esté visible y con Actualizar reservas. Crear un pedido también procesa las reservas vencidas de los artículos solicitados. Registrar un pago comprueba su vencimiento dentro de la operación, aunque todavía no se hubiera ejecutado la liberación periódica.

Para liberar reservas con el navegador cerrado, iniciar en otra terminal local:

```powershell
npm run orders:watch
```

El proceso revisa cada sesenta segundos mientras la PC y el comando estén activos. Ctrl+C lo detiene. Consultar periódicamente la base puede mantener activo el cómputo de Neon; usarlo durante las pruebas y detenerlo cuando termine la sesión de desarrollo. Para una sola pasada usar `npm run orders:expire`.

En VPS, el perfil workers de Docker ejecuta el mismo proceso sin abrir un puerto adicional:

```powershell
docker compose --env-file .env.local --profile workers up -d --build
```

Otra opción de despliegue es programar GET `/api/internal/reservations/expire` con cabecera Authorization Bearer y el secreto privado CRON_SECRET. La variable quedó vacía en las plantillas y debe configurarse privadamente al elegir ese mecanismo. Sin secreto el endpoint responde 503; no admite llamadas anónimas. Disponer de la ruta no implica tener un programador externo configurado. Cada pasada procesa hasta veinticinco reservas por HTTP y hasta cien desde el proceso local. El retraso de liberación depende del intervalo y de posibles lotes pendientes; nunca se confirma un pago tardío como si tuviera una reserva vigente.

### Pruebas y muestras

En desarrollo, Nuevo pedido ofrece Pedido de prueba para usar únicamente artículos marcados como muestra. Los artículos reales y de prueba no se pueden mezclar. Las tres muestras originales son de solo lectura: no se les asignaron reservas retrospectivas. El resto de las listas muestra los pedidos reales por defecto; activar Ver pedidos de prueba para ver muestras y pruebas nuevas.

`npm run test:orders:db` requiere APP_ENV=development. Crea registros ficticios con identificadores aleatorios, usa conexiones concurrentes para comprobar competencia por stock y retira solamente sus registros al terminar. No ejecuta pagos, envíos ni llamadas a WhatsApp. Los pedidos operativos sí pueden guardar datos personales: usar únicamente datos ficticios en la base de desarrollo compartida y separar producción antes del lanzamiento.

## Solicitudes desde la tienda y envío pendiente

La migración `20261128000000_store_checkout` debe aplicarse antes de habilitar este circuito. Ejecutar `npm run db:deploy` y `npm run db:generate` al actualizar otra computadora. No volver a ejecutar seeds sobre datos comerciales.

Variables nuevas, sin credenciales adicionales:

- `PUBLIC_CHECKOUT_ENABLED=true`: habilita solicitudes y reservas; no habilita cobros. Dejar `false` hasta validar el entorno de publicación.
- `CHECKOUT_TRUST_PROXY=false`: opción local con límite por navegador y techo general; las solicitudes quedan pausadas en producción hasta verificar el proxy. En hosting, activar únicamente si el proxy reemplaza el encabezado `x-forwarded-for` por la dirección real del visitante; no habilitar confiando en encabezados enviados directamente por clientes. Verificar esta condición en Vercel o en el proxy del VPS antes del lanzamiento.

Flujo de prueba: publicar un producto real completo con stock propio → agregar su variante al carrito → completar datos ficticios en desarrollo → crear solicitud → conservar el enlace privado → abrir Administración / Pedidos (los pedidos web son reales, no aparecen en el filtro de muestras) → seleccionar Envío a cotizar → confirmar costo y modalidad con el cliente → registrar el costo. El pedido pasa a pendiente de pago y renueva la reserva dos horas. La acreditación se comprueba manualmente en Mercado Pago hasta integrar sus notificaciones verificadas.

El precio se calcula nuevamente en el servidor y el stock se reserva una sola vez por solicitud. No se acepta precio, identidad de operador ni costo de entrega suministrados por el navegador. Si se pierde una respuesta, reintentar desde la misma página o usar Comprobar si mi solicitud se creó. El enlace de recuperación no implica que el pedido exista: puede responder no encontrado si la solicitud nunca llegó a guardarse.

El enlace del comprobante actúa como acceso privado: no compartirlo públicamente ni incorporarlo a analítica, capturas o registros externos. No muestra datos de contacto ni domicilio; sí los productos y estado. El equipo ve los datos de entrega únicamente en el panel autenticado. Definir retención y eliminación de datos de clientes antes del lanzamiento.

Mantener `npm run orders:watch` activo en desarrollo/VPS o configurar el programador protegido en hosting. Las reservas no se liberan por el mero paso del tiempo sin que un proceso revise sus vencimientos; la creación de pedidos también revisa las variantes involucradas. El proceso muestra el tipo/código de fallos sin imprimir credenciales. Una ejecución exitosa no demuestra estabilidad durante toda una noche.

La cotización automática de Correo requiere acceso de prueba, contrato/modalidades, paquetes reales y validación de tarifas. No se sustituyó esa tarifa por un importe inventado. Para comenzar a probar una venta, completar fotos, precio, variantes, stock y medidas de un artículo, sin cambiar su condición de publicación hasta completar los datos.

## Actualización operativa: productos reales y reservas configurables

Se aplicaron ocho migraciones. Al actualizar otra PC ejecutar migraciones y generar el cliente. El titular confirmó los productos como reales: se conservaron sus datos y los pedidos históricos de prueba siguen separados. No volver a ejecutar el seed original sobre el catálogo comercial.

STORE_RESERVATION_MINUTES=1440 define el plazo inicial, PAYMENT_RESERVATION_MINUTES=120 el plazo tras confirmar el envío; admiten enteros de 15 a 1440. El comprobante muestra el vencimiento real. En Pedidos, Retomar solicitud exige reserva vencida sin pagos, confirmación del cliente y comprobación atómica de precio y stock. Si cambió el precio, crear una solicitud nueva acordada con el cliente.

El panel informa la última revisión automática y las reservas vencidas o próximas a vencer. Mantener npm run orders:watch activo localmente; para VPS utilizar el servicio con reinicio y para otro alojamiento configurar el cron protegido. Los errores quedan registrados como códigos sin datos de conexión. Sin ejecución reciente, el panel avisa aunque un operador lo haya abierto.

El límite local es por navegador (cinco nuevas solicitudes por quince minutos), con un techo general de cien. Detrás de proxy se agrega un límite de veinte por dirección, para no tratar a toda la tienda como un único visitante. En producción, solicitudes habilitadas requieren CHECKOUT_TRUST_PROXY=true y una dirección de origen válida suministrada por un proxy que reemplace el encabezado: de lo contrario se responde 503. Verificar explícitamente el proxy y la prueba de límites antes de publicar. No usar encabezados suministrados directamente por visitantes.

La recuperación automática conserva el identificador de solicitud y la firma del carrito en sessionStorage; no persiste nombre, dirección ni teléfono. No compartir el enlace privado. WhatsApp abre un mensaje preparado a partir del teléfono registrado; verificar su código de país antes de enviarlo. No se envían mensajes desde la aplicación sin acción del operador.

La comprobación de producción detectó que Next puede construir request.url con la dirección interna del servidor. Se cambió la validación de origen de solicitudes y fotos para usar NEXT_PUBLIC_SITE_URL como origen canónico en producción. Configurar su dirección pública exacta, con HTTPS en el alojamiento, antes de compilar; al cambiarla, volver a construir la aplicación. No se confía en el Host recibido para aprobar un origen externo. Desarrollo también admite el origen de la petición local.

## Próxima integración de Correo Argentino

El envío de Órbita está a cargo del comprador. Puede elegir despacho desde San Miguel (referencia B1663) o CABA, Av. Antártida Argentina 1100 (referencia C1104). La selección se guarda en el pedido; no confundir estos puntos con un domicilio de retiro público.

Según la última aclaración del titular, todavía no hay acceso a la API. Tener cuenta en el portal MiCorreo no equivale a contar con las credenciales de integración. Solicitar a Correo el alta y el manual de la API habilitada; distinguir MiCorreo (usuario/contraseña de integración y cuenta de cliente) de PAQ.AR con acuerdo/API Key. No compartir claves por chat ni guardarlas en archivos versionados. Los campos CORREO_API_USERNAME y CORREO_API_PASSWORD siguen pendientes; corresponden a la alternativa MiCorreo, no a cualquier contrato de PAQ.AR.

Antes de activar cotizaciones:

1. Confirmar el ambiente y el contrato de integración con Correo.
2. Cargar credenciales exclusivamente en el servidor y en el entorno correspondiente del alojamiento.
3. Confirmar los puntos de admisión y sus identificadores según el servicio; no usar sus direcciones como si fueran IDs de sucursal.
4. Completar peso y dimensiones del paquete por presentación, cajas y reglas de consolidación para pedidos mixtos o de varios bultos.
5. Cotizar según el origen elegido, destino y paquete real; mostrar modalidades y total vigentes antes de confirmar el pago.
6. Si se cambia origen, destino o contenido, invalidar y recalcular la cotización. No reutilizar precios anteriores por aproximación.
7. Probar fallos, expiración de tarifas y cobertura sin informar costo cero como si fuera envío gratis.
8. Incorporar contratación y rótulos en una etapa posterior con confirmación e idempotencia; una cotización no equivale a comprar el envío.

Manual oficial de MiCorreo: https://www.correoargentino.com.ar/MiCorreo/public/img/pag/apiMiCorreo.pdf
Información de integración: https://www.correoargentino.com.ar/MiCorreo/public/preguntas-frecuentes

## Datos personales y domicilio — 2 de diciembre de 2026

El checkout separa datos personales de domicilio de entrega. Nombre y apellido admiten letras Unicode, tildes, ñ y espacios; rechazan números y símbolos. Teléfono muestra un ejemplo con país y área, y conserva su validación y normalización. Email pasa a obligatorio y se valida su formato. DNI obligatorio: 7 u 8 dígitos, sin puntos ni espacios. Los campos personales se revisan al perder foco y, si tienen error, al corregirse; el servidor exige las mismas reglas al recibir una solicitud pública. El domicilio mantiene sus validaciones de longitud y código postal/CPA y los campos se marcan requeridos.

El DNI del destinatario se guarda como recipientDni en el JSON privado de entrega del pedido y se consulta en el detalle administrativo autenticado. No se agrega al perfil general, al almacenamiento del navegador, al comprobante público ni a mensajes. Los pedidos existentes sin documento siguen consultables. No requiere migración de base de datos. Se actualiza el texto de privacidad de la ayuda; email obligatorio y DNI aplican a solicitudes nuevas de la tienda, sin imponerlos retroactivamente a pedidos anteriores o al registro manual de WhatsApp.

La validación de formato no comprueba titularidad del DNI, existencia del buzón de email ni existencia física del domicilio. Correo informa integración gratuita y pago por envío, con credenciales específicas. El manual público de MiCorreo documenta cotizaciones, sucursales y gestión de envíos; /users/validate valida un usuario de MiCorreo, no la calle/altura de un comprador. No se implementa una supuesta certificación de domicilio mediante ese endpoint.

Fuentes: https://www.correoargentino.com.ar/MiCorreo/public/faqs y https://www.correoargentino.com.ar/MiCorreo/public/img/pag/apiMiCorreo.pdf

## Sugerencias de domicilio con Georef — 2 de diciembre de 2026

El checkout permite elegir provincia de una lista de 24 jurisdicciones, buscar y seleccionar localidad, y separar calle, altura, piso y departamento. Las búsquedas se realizan con botones explícitos, no por cada tecla. El servidor consulta Georef por una URL fija, valida las entradas, acota resultados por provincia y localidad censal, descarta alturas y jurisdicciones ajenas y limita el tiempo de respuesta. Solo se envía información de ubicación; no se envían nombre del comprador, DNI, teléfono ni email. La UI atribuye el Servicio Georef y conserva carga manual ante errores, falta de coincidencias o direcciones sin número.

No se reemplaza ningún dato automáticamente. El comprador elige una sugerencia con Usar esta dirección o marca que prefiere revisión manual. Cambiar cualquier parte, localidad, provincia o código postal invalida su confirmación anterior. Las respuestas tardías de consultas anteriores se descartan. La confirmación significa aceptación del comprador, no certificación postal ni de entrega. El código postal no se deriva de Georef ni se declara verificado por obtener una coincidencia.

El pedido conserva addressParts y addressReview en el JSON privado de entrega; el servidor verifica formato, coherencia entre provincia/datos estructurados y dirección compuesta, y exige confirmación para las nuevas direcciones estructuradas. No requiere migración y admite los pedidos anteriores. Administración muestra si la dirección sugerida fue confirmada o requiere revisión del equipo. El comprobante público conserva su selección explícita y no expone domicilio ni metadatos de ubicación.

El endpoint POST /api/delivery/georef valida origen y limita cuerpo a 2000 bytes, no registra direcciones en logs de la aplicación y no guarda resultados en caché persistente. El límite de 30 consultas por minuto es por instancia, no una cuota global garantizada en Vercel. Georef publica cuotas compartidas; antes de escalar, implementar presupuesto distribuido o proveedor/instancia dedicados. La degradación manual permite continuar cuando no se puede consultar. No se integra ni se contrata un envío de Correo por este cambio.

Fuentes oficiales: https://www.argentina.gob.ar/node/473623 y https://www.argentina.gob.ar/georef/condiciones-de-uso-y-licencia
