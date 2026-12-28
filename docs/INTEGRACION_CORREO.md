# Preparación de envíos e integración con Correo Argentino

## Actualización: módulo MiCorreo

El PDF aportado con encabezado `2026-05-18` incorpora agrupación de presentaciones y apilamiento, y fija límites de 50 kg, 200 cm por lado y 300 cm sumando los lados. La implementación y las instrucciones vigentes están en [Módulo reutilizable de Correo](MODULO_CORREO.md). Abrir Configuración → Correo Argentino → Abrir integración. Los apartados siguientes conservan el diagnóstico anterior; donde difieran los límites, capacidades o procedimiento QA, seguir el documento del módulo actualizado. La agrupación lógica no se interpreta como varios bultos físicos.

Actualizado el **7 de diciembre de 2026**. El titular solicitó la integración; las credenciales están pendientes. No se consultaron tarifas reales ni se dieron de alta envíos mediante API.

Para ejecutar las verificaciones y el recorrido manual, seguir [Cómo probar envíos y acceso administrativo](PRUEBAS_ENVIOS_Y_ACCESO.md).

## Uso del panel

En **Administración → Pedidos**, abrir una solicitud **Envío a cotizar** con reserva vigente:

1. Elegir **Preparar envío** y el origen que realmente atenderá el pedido: San Miguel, CP 1663, o CABA, CP 1104.
2. Revisar el código postal con el domicilio. Se conserva el CPA completo; el cotizador utiliza sus cuatro números.
3. Si el pedido tiene **una única unidad**, el peso y las medidas se completan desde **Paquete para envío** del producto. Los pedidos nuevos conservan una copia de esos datos al crearse; para pedidos anteriores se consulta el catálogo actual. Una preparación ya guardada conserva sus ajustes. **Actualizar desde el producto** permite traer una corrección reciente sin volver a escribir los números.
4. Revisar los datos y guardar. Al editar una medida o agregar otro bulto se pasa a armado manual y se pide confirmar nuevamente. Para una copia automática dentro de los límites del cotizador, esa aceptación viene seleccionada; un paquete fuera de límites se muestra con aviso y requiere aceptación explícita. Se admiten hasta diez bultos para organizar el despacho; esto no garantiza aceptación del transportista.
5. Usar **Consultar tarifa de Correo** cuando esté habilitada la integración. Mientras tanto, consultar en el portal y cargar el importe acordado en **Confirmar envío**.

Guardar no contrata transporte ni registra pagos. Conserva el vencimiento, los importes y las unidades reservadas. La operación controla versión e idempotencia, bloquea el pedido y registra un evento. Conserva los datos del destinatario. Se guarda en el JSON privado del domicilio, sin migraciones nuevas y fuera del comprobante público.

Solo puede editarse antes de confirmar el envío. Si cambia origen o CP respecto de la preparación, actualizarla antes de confirmar el importe. La consulta muestra tarifas a domicilio y su vencimiento; **no aplica automáticamente el importe al pedido**. El operador lo acuerda y confirma por el circuito manual vigente.

### Alcance de la carga automática

Una unidad significa una línea con cantidad 1; un juego vendido como una unidad también usa su paquete de venta. No se suman lados ni se multiplican dimensiones para varias unidades o productos: su embalaje se registra según el bulto final. Si faltan peso o medidas válidos, se conserva el armado manual.

La procedencia queda registrada en la preparación. El servidor comprueba que una copia automática corresponda al artículo y a sus medidas; si el catálogo cambia mientras se completa el formulario, exige actualizar o elegir un ajuste manual. No se modifican importes, stock ni plazos por cargar un paquete. Los datos nuevos se guardan en el JSON privado existente; no requieren migraciones.

Las medidas son del paquete exterior cerrado. Por ejemplo, un dato de **140 × 200 cm** se conserva como fue cargado, pero activa un aviso porque supera los 150 cm por lado que admite el cotizador implementado. Para un mantel se debe medir su presentación embalada; la app no inventa las dimensiones del doblado. El aviso aparece tanto en el editor del producto como en el pedido, incluso con Correo deshabilitado.

## MiCorreo y PAQ.AR son APIs diferentes

| Aspecto | MiCorreo | PAQ.AR API 2.0 |
| --- | --- | --- |
| Manual consultado | [apiMiCorreo.pdf](https://www.correoargentino.com.ar/MiCorreo/public/img/pag/apiMiCorreo.pdf), documento servido con fecha 8/8/2022 | [apiPaqAr-v2.pdf](https://www.correoargentino.com.ar/MiCorreo/public/img/pag/apiPaqAr-v2.pdf), abril de 2023 |
| Autenticación | `POST /token`: Basic; luego Bearer | `GET /v1/auth`: API-Key y `agreement` |
| Tarifas | `POST /rates` | El PDF aportado no documenta un cotizador; pedir documentación/condiciones vigentes |
| Alta de envío | `/shipping/import`, pendiente de implementar | `/v1/orders`, pendiente de implementar |
| Accesos necesarios | Usuario/contraseña de integración y `customerId` | API-Key, acuerdo comercial, hosts y servicios habilitados |

No son credenciales intercambiables. Si entregan acceso PAQ.AR, no colocar la API-Key en `CORREO_API_PASSWORD`: habrá que implementar su adaptador con el acuerdo y host confirmados. El PDF PAQ.AR oculta los hosts como `https://***`; no se inventan.

La página 15 del manual PAQ.AR advierte que, si se cargan varios `parcels`, solo procesa el primero. No enviar varios bultos suponiendo que todos serán aceptados. La consulta MiCorreo implementada también admite inicialmente **un bulto**; varios mantienen la cotización manual. No suma cotizaciones individuales como si fueran una tarifa multibulto.

Confirmar la documentación vigente con Correo. Una tarifa o validación de provincia/CP no certifica un domicilio. Antes de emitir etiquetas también faltan los datos reales del remitente y las sucursales habilitadas; una sucursal de despacho no reemplaza automáticamente el domicilio del remitente.

## Emulación sin claves

```powershell
npm run shipping:emulate
npm test
```

La emulación inyecta respuestas en memoria en el mismo adaptador de token/tarifas. **No lee `.env.local`, no conecta Neon, no contacta Correo y no modifica pedidos.** El importe 100,01 ARS es ficticio y exclusivo del fixture, sin relación con precios comerciales. No existe un modo de tarifas emuladas que pueda activarse en la tienda.

Las pruebas cubren unidades, origen/CPA, dimensiones no admitidas, multibulto, autenticación, respuestas inválidas, errores de acceso/límite/disponibilidad, vencimientos, centavos y separación QA/producción. Validan nuestro código contra el contrato; cobertura, precios, permisos y aceptación del proveedor requieren QA con claves auténticas.

## Configuración al recibir accesos MiCorreo

Completar localmente y después en las variables privadas de Vercel. No compartir valores por chat ni Git:

```dotenv
CORREO_API_ENV=disabled
CORREO_API_USERNAME=<USUARIO_DE_INTEGRACION_MICORREO>
CORREO_API_PASSWORD=<CONTRASENA_DE_INTEGRACION_MICORREO>
CORREO_CUSTOMER_ID=<IDENTIFICADOR_DEL_CLIENTE_MICORREO>
```

Los nombres están en `.env.example`; no se modificó `.env.local` ni Vercel. El `customerId` lo informa Correo o se obtiene mediante `/users/validate`, procedimiento no implementado en la app. No confundir credenciales de integración con las de acceso al portal.

- **`disabled`, ausente o incompleto:** no se contacta al proveedor; sigue la cotización manual.
- **`qa`:** solo pedidos explícitamente de prueba con `APP_ENV=development`. Nunca pedidos reales. El panel actual no ofrece crear pedidos de prueba; preparar un fixture controlado en una base de desarrollo para homologar.
- **`production`:** solo pedidos reales, con credenciales productivas, después de homologar.

Hosts MiCorreo fijados según el manual: QA `https://apitest.correoargentino.com.ar/micorreo/v1`; producción `https://api.correoargentino.com.ar/micorreo/v1`.

El cliente consulta únicamente token/tarifas, sin datos personales. Plazo total: ocho segundos; respuesta máxima: 64 KiB. Sin caché, redirecciones ni reintentos automáticos. Solicita token por consulta porque el vencimiento de ejemplo no indica zona horaria; no se deduce ni se reutiliza una autorización con vencimiento ambiguo. Descarta respuestas vencidas, de otro cliente, sin tarifas a domicilio o inválidas, y no expone mensajes crudos del proveedor.

La acción exige administrador autorizado y comprueba estado, reserva y versión antes/después de la consulta. Limita repeticiones durante diez segundos por operador/pedido en cada instancia; no es un límite global entre instancias.

## Próximos trabajos

1. Confirmar qué API habilitó Correo, ambientes, documentación y servicios. Homologar con datos aislados de prueba, ambos orígenes, cobertura, pesos/dimensiones e importes contra el portal.
2. Persistir servicio/evidencia de tarifa, vincularla a origen, destino y paquete, invalidarla ante cambios y comprobar vigencia al aplicarla automáticamente. Hoy la consulta es orientativa y el importe se confirma manualmente.
3. Definir embalajes y multibulto. Completar remitente/sucursales antes de implementar alta idempotente, etiquetas y seguimiento.
4. Automatizar cobros Mercado Pago con total definitivo. Mientras tanto, conservar el circuito manual.
5. Verificar programador de reservas en producción y backup/restauración: siguen pendientes e independientes de las claves de Correo.
