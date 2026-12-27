# Preparar y verificar Mercado Pago en Órbita

Actualizado: **15 de diciembre de 2026**. Checkout Pro vía Orders API. Se conserva la base de producción actual; no se crea otra base ni se utilizan pedidos ficticios en ella.

## Qué está implementado

- El comprador puede solicitar el enlace desde su comprobante privado cuando el envío y el total están confirmados y quedan más de dos minutos de reserva.
- El servidor calcula el importe con las líneas e importe de envío guardados; el navegador no envía precios ni decide qué pedido se acredita.
- La preparación del enlace conserva una clave para reintentos y no registra un cobro por sí sola. Los datos de ese enlace quedan en información interna del pedido.
- La notificación debe tener firma válida. Para acreditar en producción, el servidor consulta la orden a Mercado Pago y comprueba ambiente, vendedor, aplicación, moneda, referencia e importes.
- La acreditación y el descuento de stock se registran en una transacción. Una repetición no vuelve a registrar el mismo pago ni descontar unidades.
- Un pago tardío queda en Requiere revisión. Si el inventario no coincide con una reserva vigente, se registra la acreditación y se detiene la preparación para revisión, sin inventar existencias.
- Acreditaciones adicionales y devoluciones/contracargos informados después de un pago generan una incidencia visible. Resolverla sigue siendo una operación manual verificada en Mercado Pago; no se ejecutan reembolsos automáticos.

La vuelta del navegador desde Mercado Pago no marca el pedido como pagado: se usa la confirmación verificada del servidor. La consulta pública excluye DNI, dirección interna, referencias de pago y metadatos del enlace.

## 1. Elegir el modo

| MERCADOPAGO_ENV | Comportamiento |
| --- | --- |
| `disabled` o sin definir | Se conserva el circuito manual; no se ofrece el botón de pago online |
| `test` | Valida notificaciones sin acreditar pedidos comerciales. Con `MERCADOPAGO_TEST_ORDERS_ENABLED=true` permite conciliar exclusivamente pedidos administrativos marcados Prueba, sin inventario físico ni ventas reales |
| `production` | Habilita el flujo comercial cuando existen credenciales e identidades completas; requiere homologación y credenciales del vendedor real |

Un Access Token que empieza con `APP_USR` puede pertenecer a Prueba. El modo se elige explícitamente y la respuesta de Mercado Pago se valida; el prefijo del token no se usa como prueba de ambiente.

## 2. Completar las claves localmente

El titular ya obtuvo las claves en Mercado Pago. En la comprobación local inicial de esta etapa todavía no estaban completadas las dos variables del archivo de esta PC. Guardarlas en el panel de Mercado Pago o en Vercel no las copia a `.env.local`.

En `.env.local`, completar con los valores del **entorno Prueba**:

```dotenv
MERCADOPAGO_ENV=test
MERCADOPAGO_ACCESS_TOKEN=<ACCESS_TOKEN_DEL_ENTORNO_PRUEBA>
MERCADOPAGO_WEBHOOK_SECRET=<FIRMA_SECRETA_DE_WEBHOOKS_DE_PRUEBA>
```

Los marcadores se reemplazan únicamente en el archivo privado. No duplicar nombres ni reemplazar el resto del entorno, incluyendo Neon y Clerk. La Public Key no es necesaria para el esquema de redirección implementado.

Verificar desde la terminal del proyecto:

```powershell
npm run payments:check
```

El comando muestra presencia de claves y modo, sin imprimir sus valores. En test debe indicar ambas claves configuradas. No prueba que Mercado Pago acepte esas claves; esa comprobación es posterior.

## 3. Ejecutar las simulaciones sin tocar el comercio

```powershell
npm run payments:emulate
npm test
npm run typecheck
npm run lint
npm run build
```

`payments:emulate` utiliza transacciones en memoria, credenciales explícitamente ficticias y respuestas simuladas. Verifica acreditación, repetición concurrente, vencimiento, diferencias de inventario, importe, vínculo con el pedido, enlace y rutas HTTP. El hijo de pruebas tiene las conexiones de base vacías y bloquea la red al comprobar las rutas de prueba. No contacta Mercado Pago ni procesa dinero.

No ejecutar los antiguos verificadores con fixtures de base comercial para probar pagos. Tampoco crear un pedido comercial y abonarlo con una cuenta de prueba.

## 4. Comprobar el Webhook desde Mercado Pago

Este apartado requiere **publicar el código nuevo**. El servidor actualmente desplegado no recibe las mejoras por guardar archivos locales. Un 503 de la versión anterior no se corrige renovando claves.

1. Publicar la versión y comprobar que Vercel termine en Ready.
2. En las variables del despliegue que recibirá las notificaciones, configurar `MERCADOPAGO_ENV=test` y las dos claves de prueba. Después, hacer redeploy.
3. En Mercado Pago → aplicación de Órbita → Configuración de Webhooks, seleccionar **Prueba**.
4. Configurar la URL completa del receptor publicado:

   ```text
   https://shop-orbita.vercel.app/api/webhooks/mercadopago
   ```

5. Seleccionar **Order (Mercado Pago)**. Verificar que la firma guardada en el servidor corresponda a esta configuración.
6. En la simulación del panel, elegir el evento de order y el Data ID del envío de prueba. El receptor espera un identificador con formato `ORD…`, el mismo ID en URL y cuerpo, `live_mode=false` y firma válida. Si el simulador utiliza un cuerpo diferente, revisar el ejemplo sin revelar claves antes de atribuir el error a la base.
7. Una notificación de prueba aceptada debe devolver HTTP 200 y:

   ```json
   { "received": true, "test": true, "applied": false }
   ```

Este resultado comprueba la entrega y la firma; **no confirma un pago ni valida el Access Token contra la API**. El modo test no recupera órdenes de pago de la base comercial. Es válido usarlo en el dominio publicado siempre que el servidor esté explícitamente en test; el nombre Production de Vercel es independiente del modo de Mercado Pago.

### Si el simulador solo muestra un aviso genérico

El Data ID `20261226` es rechazado por el formato de Orders. Para una simulación de entrega, la documentación oficial muestra `ORDTST01M4V4VSXCTN8ZN1FJ02KKMFGE`. Ese identificador de ejemplo no acredita un pedido de la tienda ni debe usarse para procesar un pago real.

Se comprobó una entrega no real firmada desde esta PC contra el receptor publicado: **HTTP 200**, `received=true`, `test=true`, `applied=false`, en 704 ms. Esto acreditó conectividad y que el secreto local coincidía con el servidor publicado. Esa comprobación usaba la misma conversión a minúsculas del receptor anterior, por lo que **no acreditó interoperabilidad con Mercado Pago**. No demuestra que sea el secreto de la aplicación/entorno elegidos en el panel.

Los registros posteriores identificaron primero `INVALID_DATA_ID` y, tras corregir el ID, `SIGNATURE_MISMATCH`. Se encontró y corrigió un error del receptor: convertía `data.id` a minúsculas antes de calcular HMAC. El [SDK oficial de Node](https://github.com/mercadopago/sdk-nodejs/blob/master/src/utils/webhook/index.ts) conserva exactamente las mayúsculas/minúsculas recibidas; Mercado Pago documentó la misma corrección en [su SDK de PHP](https://github.com/mercadopago/sdk-php/pull/621). Ahora se conserva el ID original, sin aceptar variantes alternativas de la firma. Un fixture público fijo con ID `ORDTST…` reprodujo el rechazo antes de corregirlo y es aceptado después; una firma calculada con el ID convertido sigue siendo rechazada.

**La corrección ya está comprobada en el receptor publicado:** una prueba posterior desde esta PC, con el mismo cuerpo aportado por el titular y la firma con ID original, respondió 200 en 816 ms, `received=true`, `test=true`, `applied=false`. Traza `5dc88094-f59a-4a4e-89c5-aa5308e912aa`. Mantener `MERCADOPAGO_ENV=test` y usar el Data ID `ORDTST01M4V4VSXCTN8ZN1FJ02KKMFGE` completo. El JSON del evento compartido por el titular no incluye su respuesta HTTP: para confirmar el envío originado por Mercado Pago se necesita su respuesta 200 o el registro `TEST_ACCEPTED` correspondiente. Una diferencia adicional de secreto solo se revisará si persiste `SIGNATURE_MISMATCH` con la versión corregida.

El receptor ahora genera un registro JSON con `event: "mercadopago.webhook"`, `status`, `reason` y `traceId`. El identificador también se devuelve en el encabezado `X-Orbita-Trace-Id`. No registra firma, claves, cuerpo, URL completa, identificadores de pago ni datos del cliente. **Estos diagnósticos nuevos requieren publicar este cambio y esperar Ready** antes de repetir la simulación.

1. Abrir Vercel → proyecto Órbita → Logs.
2. Mantener visibles todos los niveles; filtrar la ruta `/api/webhooks/mercadopago` y el método POST.
3. Repetir una sola simulación en Mercado Pago y localizar la solicitud por hora o por `mercadopago.webhook`.
4. Abrir el registro correspondiente y copiar únicamente `status`, `reason` y `traceId`. No copiar credenciales ni encabezados de firma.

Si no aparece el registro, buscar primero la solicitud POST por su ruta y hora en Vercel: un 404 o una ruta diferente requiere corregir la URL completa guardada en Mercado Pago. La fila de una consulta a otra página o una advertencia de arranque no identifica el envío del simulador.

| reason | Interpretación / acción |
| --- | --- |
| `TEST_ACCEPTED` | Prueba firmada aceptada; no aplica un pago |
| `MISSING_DATA_ID` / `INVALID_DATA_ID` | Falta `data.id` en la URL o no cumple el formato `ORD…`; comparar el envío real con Orders |
| `MISSING_REQUEST_ID` / `INVALID_REQUEST_ID` | Falta o no es válido el encabezado `x-request-id` |
| `MISSING_SIGNATURE` / `INVALID_SIGNATURE_HEADER` | Falta `x-signature` o su estructura no es la esperada |
| `SIGNATURE_MISMATCH` | Confirmar primero que el despliegue incluya la corrección que conserva las mayúsculas del ID. Si persiste, verificar la Firma secreta de la misma aplicación y entorno Prueba y `MERCADOPAGO_WEBHOOK_SECRET` del despliegue. No es el Access Token ni el Client Secret |
| `INVALID_PAYLOAD` / `INVALID_BODY` | Revisar el formato del evento recibido sin publicar el cuerpo completo |
| `IDENTITY_MISMATCH` | Los IDs configurados no corresponden a la aplicación/vendedor del envío; en test son opcionales |
| `ENVIRONMENT_MISMATCH` | El receptor está en test y el evento indica `live_mode=true` |
| `DISABLED` | Revisar modo, nombres, presencia de claves y ámbito del despliegue |
| `AUTH` / `UNAVAILABLE` / `RESPONSE` / `INTERNAL_ERROR` | Fallo posterior o de configuración que requiere revisión del servidor; no ignorarlo devolviendo 200 |

Una advertencia de `pg` sobre futuros cambios en `sslmode=require` no es el código HTTP del webhook ni demuestra que la conexión haya fallado. Para hacer explícito el comportamiento seguro actual se puede usar `sslmode=verify-full`, conservando todos los demás datos de la conexión, según [publicación en Vercel](../publicacion_vercel.md#3-preparar-neon). Ya se aplicó a las dos URLs locales y `npm run db:check` confirmó conexión y esquema, sin escrituras. Vercel requiere editar sus variables y redeploy por separado. No desactivar SSL ni la firma para corregir la simulación. La ruta test válida no consulta la base; usar el registro del POST concreto para separar incidentes.

Si todavía no hay un Data ID adecuado en la simulación de Mercado Pago, completar primero las pruebas locales. No fabricar pedidos en la base real para conseguir uno.

## 5. Interpretar respuestas

| Respuesta | Qué revisar |
| --- | --- |
| 200, test=true, applied=false | Entrega firmada de prueba aceptada; sin escrituras comerciales |
| 401 | Firma incorrecta o incompleta, secreto diferente, aplicación/vendedor que no corresponden si sus IDs están definidos |
| 400 | Tipo de evento, cuerpo, ambiente o ID que no coinciden con la notificación esperada |
| 413 | Cuerpo mayor al límite admitido |
| 503 | Código anterior, modo deshabilitado, variables faltantes o fallo de consulta/transacción; distinguirlos con el mensaje y el despliegue |
| 405 al abrir el enlace en una pestaña | El receptor es POST; una visita GET no es una prueba de notificación |
| No aparece el botón de pago en test | Comportamiento esperado: los pedidos comerciales no se pagan con credenciales de prueba |
| Botón rechaza un pago cuando la reserva está por vencer | Requiere más de dos minutos disponibles; revisar la solicitud con el equipo |

No marcar un pedido como pagado únicamente porque la URL de retorno incluya `status=approved`. No copiar claves en una URL, una captura ni el chat.

## Prueba del recorrido de pago

El procedimiento principal de [prueba del flujo de pago](PRUEBA_FLUJO_PAGO.md#a-compra-completa-con-un-pedido-de-órbita) utiliza un pedido administrativo identificado como Prueba en la misma base, con productos del catálogo y sin modificar inventario físico ni ventas reales. Requiere la activación explícita `MERCADOPAGO_TEST_ORDERS_ENABLED=true` y acceso administrativo. Los comandos `payments:test:create` y `payments:test:status` conservan el ensayo aislado opcional, que no se vincula a esos pedidos. El email del comprador se envía en `payer.email`, obligatorio para Checkout Pro. Una respuesta inicial `created` puede omitir `status_detail` y `total_paid_amount`; se acepta esa ausencia únicamente en creación y nunca para acreditar.

## 6. Preparar la habilitación comercial posterior

La activación comercial queda pendiente de homologación. Cuando corresponda:

1. Obtener credenciales del entorno **Producción** de la cuenta real y su firma de Webhooks.
2. Completar `MERCADOPAGO_APPLICATION_ID` con el ID de esa aplicación y `MERCADOPAGO_SELLER_ID` con el ID del vendedor al que pertenecen las credenciales. No confundirlos entre sí ni con una Public Key.
3. Configurar `MERCADOPAGO_ENV=production`, dirección HTTPS pública exacta y las claves correspondientes. No utilizar el vendedor de prueba como vendedor comercial.
4. Configurar el evento Order y el receptor en el entorno Producción de Mercado Pago, y desplegar la versión validada.
5. Verificar una operación comercial acordada y real; no crear fixtures en la base actual. Revisar el importe, la acreditación, el pedido, la salida única de stock y las repeticiones de notificaciones.

Las simulaciones no acreditan la homologación contra Mercado Pago. Antes de habilitar, revisar las respuestas reales del proveedor —incluidos identificadores, importes y firma— y la experiencia del comprador.

## 7. Operación del panel

- El pedido web sigue el circuito Envío a cotizar → Pendiente de pago → Pago registrado. El pago queda disponible en su enlace privado después de confirmar el envío.
- Cuando existe un enlace online vigente, el servidor bloquea un registro manual paralelo. Primero debe revisarse el estado en Mercado Pago para evitar atribuir dos veces una misma operación.
- Si llega un pago fuera de una reserva vigente, revisar disponibilidad o devolución con el comprador. No se asigna stock por suposición.
- Si aparece **Pagos para revisar**, abrir el pedido y verificar las operaciones en Mercado Pago. La preparación y el despacho se bloquean mientras la incidencia siga activa.
- **Registrar revisión de pago** exige confirmar que se resolvió y dejar referencia/resultado. No transfiere dinero ni cambia stock por sí mismo. Si el pedido continúa en Requiere revisión por reserva o inventario, esa situación debe resolverse también.
- Una devolución o contracargo posterior se señala para gestión manual. No se repone stock automáticamente cuando el producto ya fue despachado.

Las reservas conservan los plazos y el programador aceptados por el titular. Su revisión de frecuencia al pasar al VPS sigue siendo P10; no se cambia para habilitar este módulo.

Fuentes técnicas: [creación de orders](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/create-order), [retorno al sitio](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/web-integration/configure-back-urls), [notificaciones](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/notifications), [SDK oficial de firma](https://github.com/mercadopago/sdk-php/blob/master/src/MercadoPago/Webhook/WebhookSignatureValidator.php).
