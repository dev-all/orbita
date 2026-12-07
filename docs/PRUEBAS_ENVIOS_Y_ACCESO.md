# Cómo probar la preparación de envíos y el acceso administrativo

Actualizado el **7 de diciembre de 2026**. Este instructivo cubre lo implementado: carga automática del bulto para una unidad, preparación manual de varios, cotización manual, adaptador MiCorreo, emulación sin claves y comprobación del acceso local.

**Para empezar hoy:** ejecutá las pruebas automáticas de los apartados 2 y 3. Para guardar datos desde la web, continuá con el apartado 4 usando una base de pruebas separada. Las cotizaciones comerciales de Correo siguen pendientes de accesos y homologación.

## 1. Preparar el entorno

Abrí PowerShell o la terminal de VS Code en la carpeta del proyecto:

```powershell
Set-Location E:\2026\Ecommerce
git status --short --branch
node --version
npm --version
```

En otra PC, cambiá la ruta por la carpeta donde clonaste Órbita. El proyecto requiere Node >=22.12.0; el entorno comprobado utiliza Node 24.20.0. Conservá `package-lock.json`.

Si todavía no instalaste las dependencias en esa PC, ejecutá una vez:

```powershell
npm ci
```

Las variables se completan en `.env.local`, que no viaja por GitHub. Si el archivo ya existe, conservá sus valores. Para prepararlo desde cero, seguí [Continuar en otra PC](CONTINUAR_EN_OTRA_PC.md).

### Qué necesita cada tipo de prueba

| Prueba | Requisitos adicionales | ¿Escribe datos comerciales? |
| --- | --- | --- |
| `npm test` | Dependencias instaladas | No; utiliza datos aislados en memoria |
| `npm run shipping:emulate` | Dependencias instaladas | No; tampoco lee `.env.local` ni contacta Correo |
| TypeScript y ESLint | Dependencias instaladas | No; TypeScript genera archivos locales ignorados por Git |
| `npm run build` | Configuración local del proyecto | No; genera `.next` y el standalone |
| `npm run test:admin:http` | Build vigente, claves Development de Clerk y conexión a Internet | No; verifica acceso anónimo y contacta Clerk |
| `npm run test:store:db` | Base de pruebas con el esquema vigente y `APP_ENV=development` | Sí; crea y retira registros temporales, reservas y pagos internos de prueba |
| Guardar bultos o confirmar envío desde el panel | Usuario administrador y base de pruebas | Sí; actualiza pedidos y puede modificar reservas |

**La URL abierta en el navegador no determina qué base se usa.** `localhost` puede apuntar al mismo Neon que la tienda publicada. Antes de las pruebas con escrituras, verificá que `DATABASE_URL` y `DIRECT_URL` correspondan a una rama/base separada para pruebas. Una rama llamada `production` no se vuelve de pruebas por poner `APP_ENV=development`.

Para las pruebas manuales locales, comprobá estos valores sin imprimir ni compartir claves:

| Variable | Configuración para esta guía |
| --- | --- |
| `CATALOG_SOURCE` | `database` |
| `APP_ENV` | `development` |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` |
| `DATABASE_URL`, `DIRECT_URL` | Destino de pruebas autorizado, con el esquema vigente |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Claves de la misma instancia Development de Clerk |
| `ADMIN_USER_IDS` | ID del usuario administrador de esa instancia |
| `PUBLIC_CHECKOUT_ENABLED` | `true`, si crearás una solicitud local desde el checkout |
| `CHECKOUT_TRUST_PROXY` | `false` para el acceso local directo mediante `npm run dev` |
| `CORREO_API_ENV` | `disabled` mientras no se homologue el acceso a Correo |

Estas instrucciones no requieren recargar seeds, reiniciar la base ni aplicar migraciones nuevas. Si preparás otra base, su esquema debe estar previamente configurado según la guía de continuidad.

## 2. Pruebas automáticas sin claves de Correo

Ejecutá los comandos uno por uno. Si alguno falla, revisá su resultado antes de continuar. En PowerShell, `$LASTEXITCODE` muestra el código del comando recién ejecutado: `0` significa que terminó correctamente.

### A. Comprobar reglas y regresiones

```powershell
npm test
```

**Resultado esperado:** `fail 0`; al incorporar la carga automática del bulto fueron 93 pruebas aprobadas. El número puede aumentar con cambios posteriores. Algunas pruebas provocan errores controlados y pueden imprimir mensajes de conexión; el resultado final indica si aprobaron.

Incluye validaciones de clientes, checkout, reservas, reglas de pedidos, preparación de bultos y contrato MiCorreo.

Para ejecutar únicamente las pruebas de envíos:

```powershell
npx tsx --test tests/micorreo.test.ts tests/shipment-preparation.test.ts tests/product-package.test.ts tests/product-package-fields.test.ts
```

**Resultado esperado en esta versión:** 24 aprobadas, ninguna fallida. Comprueban copia del paquete, conservación de ajustes manuales, pedidos anteriores, cantidades múltiples, límites, códigos postales, separación QA/producción, respuestas inválidas, importes, vencimientos y timeout del proveedor. Las pruebas de formulario verifican el renderizado inicial; no reemplazan el recorrido interactivo en un navegador.

### B. Emular una cotización sin credenciales

```powershell
npm run shipping:emulate
```

**Resultado esperado:** mensajes de emulación aprobada, un importe de prueba de **100,01 ARS** y confirmación de que no hubo llamadas a Correo ni cambios en pedidos.

Ese importe es un fixture del verificador, no un precio comercial. La emulación utiliza respuestas en memoria dentro del adaptador; no aparece una tarifa emulada en el panel ni en el checkout. No necesitás habilitar QA ni inventar credenciales para ejecutarla.

### C. Comprobar tipos y estilo del código

Con el servidor de desarrollo detenido:

```powershell
npm run typecheck
npm run lint
```

**Resultado esperado:** ambos terminan con código `0`, sin errores. TypeScript puede finalizar sin un mensaje adicional después de generar los tipos.

### D. Compilar la aplicación

```powershell
npm run build
```

**Resultado esperado:** compilación y tipos aprobados, listado de rutas y mensaje final `Standalone preparado con assets estáticos y public/.`

Si ya existe un build correcto de las mismas fuentes, se puede reutilizar para el apartado siguiente. No compiles al mismo tiempo que ejecutás `npm run dev`.

## 3. Comprobar el acceso local automáticamente

Con el build vigente y las claves Development de Clerk configuradas:

```powershell
npm run test:admin:http
```

No hace falta iniciar `npm run dev` ni `npm start`: el verificador arranca su propio standalone, reserva un puerto libre y lo detiene al terminar.

**Resultados esperados:**

- `/admin/ingresar`: 200 y pantalla de acceso.
- `/admin/pedidos`: 200 y acceso restringido para el visitante anónimo.
- Navegaciones iniciales: redirecciones de verificación de Clerk correctas.
- Ida y vuelta anónima a Clerk: regreso a ingreso 200 y pedidos todavía protegidos.
- Mensaje final de acceso local verificado.

Un 200 en `/admin/pedidos` significa que se mostró la pantalla de acceso restringido; no que se entregaron pedidos al visitante.

El script no usa tu sesión del navegador ni inicia sesión con Google. Mantiene las cookies anónimas solo en memoria y no imprime sus valores. Para comprobar tu cuenta autorizada, usá el recorrido manual del apartado 4.

El timeout anterior se reprodujo al iniciar el servidor de prueba con `HOSTNAME=127.0.0.1`, mientras NextURL/Clerk reescribían a `localhost`. Este verificador usa `localhost` de forma consistente. No es necesario cambiar claves o permisos para corregir ese problema de arranque.

## 4. Recorrido manual en una base de pruebas

### A. Iniciar la aplicación y comprobar Google

Después de confirmar el destino de pruebas:

```powershell
npm run dev
```

Mantené esa terminal abierta. Visitá [Acceso local](http://localhost:3000/admin/ingresar), iniciá sesión con Google y abrí **Pedidos**. Debe cargar el panel si el ID de esa cuenta figura en `ADMIN_USER_IDS`.

Si Next anuncia otro puerto, actualizá `NEXT_PUBLIC_SITE_URL` para ese origen y reiniciá el servidor. Usá la misma dirección durante el recorrido.

En una ventana privada sin sesión, visitá `/admin/pedidos`: debe pedir acceso o mostrar el acceso restringido, sin listar pedidos. No ingreses con Google en esa ventana si querés mantenerla como visitante anónimo.

### B. Crear una solicitud de prueba desde la tienda

Este paso reserva stock en la base seleccionada. Usá el catálogo de la base de pruebas y una variante publicada, con stock propio suficiente y precio positivo. Los artículos bajo pedido pueden requerir otro circuito de disponibilidad.

1. Anotá la disponibilidad inicial de la variante.
2. Agregá una unidad a **Mi compra** y avanzá al checkout.
3. Completá **Tus datos**, **Entrega** y **Revisar y confirmar**. Podés usar datos técnicos como los siguientes únicamente en el entorno aislado:

| Campo | Ejemplo de prueba |
| --- | --- |
| Nombre y apellido | Cliente Prueba |
| Teléfono | +54 11 0000-0000 |
| Email | pruebas@example.test |
| DNI | 30123456 |
| Provincia y localidad | Buenos Aires / San Miguel |
| Calle y altura | Calle de Prueba / 123 |
| Código postal | 1663 |

La dirección de ejemplo no se usa para una entrega real. Georef es opcional; podés avanzar con el domicilio escrito. Para probar un CP pendiente, marcá **No conozco mi código postal** y verificá que el operador deba completarlo después.

4. Pulsá **Confirmar solicitud y reservar** una sola vez y esperá el resultado.
5. Conservá el enlace privado del comprobante en esa sesión de prueba.
6. En Administración → Pedidos, abrí la nueva solicitud.

**Resultado esperado:** estado **Envío a cotizar**, reserva vigente y envío pendiente. Todavía no hay un cobro. Anotá subtotal, total de productos y vencimiento; sirven para comparar el próximo paso.

### C. Guardar un bulto

1. En el pedido, elegí **Preparar envío**.
2. Seleccioná San Miguel o Ciudad de Buenos Aires como origen.
3. Completá/revisá el CP y marcá su confirmación.
4. Al llevar una sola unidad, el bulto debe aparecer completo con los datos de **Paquete para envío** del producto. Anotá esas medidas antes del ejercicio y comparalas: `Largo` del producto se copia a `Largo` del bulto. En un pedido nuevo se usan los valores capturados al comprar; un pedido anterior sin copia utiliza el catálogo actual. En operación comercial deben ser las medidas reales del paquete cerrado.
5. Agregá una nota de embalaje de prueba si querés comprobar su persistencia.
6. Revisá **Confirmo que estos datos corresponden al paquete del envío**. Una copia automática dentro de límites viene aceptada; si modificás una medida, agregás bultos o el paquete supera el límite, confirmala explícitamente.
7. Pulsá **Confirmar operación**.

**Resultado esperado:** aparece **Envío preparado**, con origen, CP, bulto, nota y fecha. El historial agrega la preparación. El estado sigue en **Envío a cotizar** y se conservan el importe, la reserva y su vencimiento.

Recargá el panel y comprobá que los datos sigan guardados. Abrí nuevamente Preparar envío: deben prevalecer los valores guardados para ese pedido. La revisión postal se confirma de nuevo; la aceptación del paquete guardado se conserva hasta editar sus medidas.

Para verificar una corrección del catálogo en el entorno aislado, cambiá una medida del producto después de crear la solicitud. La copia original del pedido nuevo debe mantenerse. Pulsá **Actualizar desde el producto** dentro de Preparar envío: debe traer los valores nuevos sin cambiar origen, CP ni notas; recién se aplican al pedido al guardar. Si modificás manualmente el bulto y guardás, al reabrir deben mantenerse tus ajustes, aunque exista una propuesta del producto.

Probá también un pedido con dos unidades: no debe inventar un paquete único a partir de las medidas de una unidad. Si un paquete tiene un lado de 200 cm, debe precargarse con el aviso del límite de MiCorreo y sin aceptación automática.

### D. Probar validaciones y varios bultos

Probá estos casos en el pedido de prueba, corrigiendo el formulario entre intentos:

| Caso | Resultado esperado |
| --- | --- |
| Origen vacío o CP inválido, por ejemplo `123` | Error al confirmar; no se guarda |
| No confirmar revisión postal | Error; no se guarda |
| Peso vacío, `0`, negativo o fraccionario | Error; requiere gramos enteros positivos |
| Una medida vacía, `0`, negativa o fraccionaria | Error; requiere centímetros enteros positivos |
| Desmarcar la aceptación del paquete | Error; no se guarda |
| Agregar un segundo bulto y completar todos sus campos | Se guardan ambos bultos |
| Quitar el primer bulto de varios antes de guardar | Se conservan los valores de los restantes y se renumeran |
| Llegar a diez bultos | Ya no aparece la opción de agregar otro |

El registro interno admite pesos de 1 a 99999 g y lados de 1 a 999 cm. Estos límites no acreditan aceptación de Correo. El adaptador MiCorreo aplica otros límites: un bulto, hasta 25000 g y 150 cm por lado. Los avisos se muestran en producto/pedido sin necesitar claves. Al consultar con la integración deshabilitada, el panel informa primero que el servicio todavía no está habilitado.

Después de un intento inválido, recargá cuando hayas descartado los cambios pendientes: debe conservarse la última preparación válida, sin un nuevo evento por el intento rechazado.

### E. Comprobar cambios sin guardar y edición simultánea

Para cambios pendientes, modificá una medida y pulsá **Volver**. Debe aparecer el aviso de cambios sin guardar. **Seguir editando** conserva el formulario; **Salir sin guardar** vuelve al pedido con los valores persistidos anteriores.

Para una edición simultánea:

1. Abrí el mismo pedido de prueba en dos pestañas administradoras.
2. Entrá en Preparar envío y modificá un campo en ambas; así mantienen cambios pendientes.
3. Guardá en la pestaña A.
4. Intentá guardar la versión anterior desde B.

**Resultado esperado:** B informa que el pedido cambió y necesita actualizarse. No debe sobrescribir lo guardado en A. La prueba automática de persistencia también comprueba esta regla y la repetición concurrente de la misma solicitud.

### F. Consultar tarifa mientras faltan las claves

Con la preparación guardada y el formulario cerrado, pulsá **Consultar tarifa de Correo**.

**Resultado esperado con `CORREO_API_ENV=disabled`:** aviso de que la cotización automática todavía no está habilitada y posibilidad de continuar manualmente. No aparece el importe del emulador, no cambia el total y no se contrata un envío.

Con varios bultos el circuito sigue siendo manual. No esperes una cotización multibulto ni cambies el ambiente a producción para hacer esta prueba.

### G. Confirmar un envío manual

En el pedido aislado:

1. Elegí **Confirmar envío**.
2. Conservá el mismo origen y CP de la preparación.
3. Elegí la modalidad, confirmá la revisión postal e ingresá un importe de prueba, por ejemplo **1000 ARS**. Es solo un dato del ejercicio.
4. Marcá que confirmaste modalidad e importe y pulsá Confirmar operación.

**Resultado esperado:** estado **Pendiente de pago**, total igual al subtotal de productos más 1000 ARS y reserva renovada según `PAYMENT_RESERVATION_MINUTES` —120 minutos con la configuración habitual—. El registro no ejecuta un cobro. Preparar envío deja de estar disponible en ese estado.

Para probar el rechazo por inconsistencias, antes de la confirmación válida elegí otro origen o CP, completá los demás campos y confirmá: debe pedir actualizar la preparación, conservando el estado e importe anteriores. Luego usá los datos coincidentes para el caso válido.

### H. Comprobar privacidad, móvil y limpieza

- Abrí el comprobante privado del comprador. Debe reflejar el estado e importes; no mostrar DNI, domicilio, notas internas ni preparación de bultos.
- Probá el formulario en un celular o una vista de aproximadamente 390 px de ancho. Campos, checks y botones deben verse completos, sin desplazamiento horizontal ni controles superpuestos. El teclado numérico debe facilitar la carga de medidas.
- Cancelá únicamente la solicitud creada para este ejercicio desde el panel, con un motivo como `Prueba finalizada`. La reserva de esa solicitud debe liberarse y la disponibilidad recuperarse. El pedido cancelado queda en el historial; cancelar no lo borra.

Para este recorrido no hace falta registrar pagos ni devoluciones. Si ya había una reserva previa en la variante, compará su disponibilidad con el valor inicial anotado, no con una existencia supuesta.

## 5. Prueba automática con escrituras en base

Usala para verificar transacciones y persistencia, únicamente después de confirmar el destino aislado de pruebas y su esquema. Detené el servidor de desarrollo antes de ejecutarla:

```powershell
npm run test:store:db
```

El script exige `APP_ENV=development`, pero no comprueba que Neon sea una base separada. Es responsabilidad de la preparación del entorno verificar las conexiones.

El verificador crea registros temporales con identificadores propios. Comprueba solicitudes, reservas, preparación de dos bultos, idempotencia concurrente, versiones desactualizadas, privacidad, confirmación de envío, registro interno de pago y vencimiento. El pago es un registro de prueba: no se envía dinero a Mercado Pago. Al terminar retira sus fixtures.

**Resultado esperado:** mensajes de verificación correcta y `Fixtures web retirados; sin cambios en artículos ni pedidos del negocio.` Esperá ambos y el código de salida `0`. Si se interrumpe o falla la conexión durante la limpieza, no des por retirados los registros: conservá la etapa/código del error para una revisión puntual.

No ejecutes seeds, reinicios de esquema ni borrados generales para limpiar una prueba.

## 6. Qué comprobar después de publicar

1. En Vercel, verificá que el despliegue corresponda al commit esperado y haya terminado en Ready.
2. Abrí la tienda, el checkout y el acceso administrativo.
3. Iniciá sesión con tu cuenta autorizada y verificá que cargue Pedidos. Para probar el formulario sin guardar, abrí una solicitud a cotizar y descartá cualquier edición al salir.
4. Conservá `CORREO_API_ENV=disabled` hasta la homologación.

Las pruebas de creación, reserva, importes de ejemplo y cancelación de esta guía corresponden al entorno aislado. En la tienda comercial se guardan únicamente decisiones operativas y medidas reales. Los scripts `test:admin:http` y `test:store:db` se ejecutan en tu terminal; no se ejecutan visitando una URL de Vercel.

## 7. Cómo interpretar problemas frecuentes

| Síntoma | Qué revisar |
| --- | --- |
| Falta el standalone | Ejecutar `npm run build` antes de `test:admin:http` |
| El verificador pide claves Development | Revisar que ambas claves locales sean de esa instancia; no sustituirlas por las de producción |
| Se puede iniciar sesión, pero no acceder al panel | `ADMIN_USER_IDS` y usuario de la misma instancia Clerk |
| No aparece Preparar envío | Pedido gestionado en Envío a cotizar, sin confirmación previa y con reserva vigente |
| La reserva venció | Usar otra solicitud de prueba vigente o retomar la propia mediante el circuito autorizado; no modificar fechas de pedidos comerciales |
| No aparece Consultar tarifa de Correo | Guardar la preparación y cerrar el formulario; el pedido debe seguir a cotizar |
| La cotización automática no está habilitada | Es el resultado esperado sin claves o con ambiente deshabilitado |
| Las solicitudes online están pausadas | Para el checkout local usar `npm run dev`, revisar `PUBLIC_CHECKOUT_ENABLED`, `CATALOG_SOURCE` y el origen. El standalone de producción exige un proxy confiable para recibir solicitudes; no simularlo activando flags en acceso directo |
| Georef devuelve 403 | Revisar que `NEXT_PUBLIC_SITE_URL` coincida con el origen donde se abrió el checkout |
| El pedido cambió | Recargar y comprobar el historial antes de repetir el guardado |
| Corte de conexión con datos | Registrar etapa/código y revisar conexión y disponibilidad del servicio; no repetir escrituras o cambiar TLS por suposición |

Cuando lleguen las claves de Correo, seguí [Integración con Correo](INTEGRACION_CORREO.md). QA está limitado a pedidos marcados de prueba y a `APP_ENV=development`; las solicitudes del checkout normal no llevan esa marca. El panel actual no ofrece crear esos pedidos QA, por lo que habrá que preparar un fixture técnico controlado. PAQ.AR y MiCorreo requieren adaptadores y accesos distintos.

## 8. Registrar el resultado

Completá esta tabla para cada versión que pruebes. Anotá fecha y commit (`git log -1 --oneline`); los resultados del cierre anterior no reemplazan una nueva ejecución tras cambiar código.

| Comprobación | Resultado observado | Estado |
| --- | --- | --- |
| Pruebas automáticas, emulación, tipos y lint | | Pendiente |
| Build y verificador de acceso HTTP | | Pendiente |
| Ingreso Google y acceso restringido sin sesión | | Pendiente |
| Guardado de un bulto y persistencia al recargar | | Pendiente |
| Validaciones, varios bultos y cambios sin guardar | | Pendiente |
| Edición simultánea y rechazo de versión anterior | | Pendiente |
| Servicio deshabilitado y confirmación manual | | Pendiente |
| Privacidad, móvil y liberación de la reserva de prueba | | Pendiente |
| Persistencia automática y retirada de fixtures, si se ejecutó | | Pendiente |

Para reportar un fallo, indicá el caso, la pantalla, el resultado esperado, el observado y el mensaje exacto. Compartí capturas recortadas sin datos de clientes, cookies, claves ni enlaces privados de comprobantes.
