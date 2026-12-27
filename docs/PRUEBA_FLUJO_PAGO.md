# Probar el flujo de pago de Órbita

La prueba principal recorre la compra con un pedido de Órbita: carrito → datos → envío → Mercado Pago → comprobante y panel. Se conserva la misma base actual. El pedido y su cliente se identifican como prueba, se excluyen de la vista de ventas reales y no reservan ni descuentan existencias físicas. No se crean productos ficticios ni se modifican los artículos del catálogo.

## A. Compra completa con un pedido de Órbita

### Habilitar una vez

Publicar los cambios y configurar en Vercel, para el ámbito del dominio publicado:

```dotenv
MERCADOPAGO_ENV=test
MERCADOPAGO_TEST_ORDERS_ENABLED=true
```

Mantener el Access Token y la Firma secreta de Prueba existentes. Hacer redeploy y esperar Ready. Para desarrollo local, usar esas mismas dos opciones en `.env.local` y reiniciar el servidor. Este permiso es adicional al modo test: solo admite creación y enlace de pago con una sesión administrativa autorizada. El checkout público normal no se convierte en una prueba por cambiar una URL o enviar un campo adicional.

### Ejecutar el recorrido

1. Abrir una ventana de incógnito e ingresar a la administración con la cuenta de Google autorizada. No iniciar sesión en Mercado Pago dentro de esa ventana.
2. Entrar en la tienda desde esa misma ventana y agregar un producto del catálogo al carrito. Elegir una variante con stock propio disponible.
3. Abrir Administración → Pedidos → **Probar una compra completa**, o entrar en [compra de prueba](https://shop-orbita.vercel.app/admin/compra-de-prueba). Evitar confirmar desde el checkout normal: ese circuito sigue creando solicitudes comerciales.
4. Confirmar que aparezca el aviso **Compra de prueba**. Completar el formulario de tres pasos con los datos del operador para el ensayo y la dirección elegida. El email debe ser válido; no usar datos de un cliente ajeno para probar.
5. Enviar la solicitud. Se genera un número `PRUEBA-…` y su comprobante privado. Conservar esa pestaña. No se reserva stock físico y el precio proviene del catálogo, no del navegador.
6. En otra pestaña de la misma ventana, abrir Administración → Pedidos y activar **Ver pedidos de prueba**. Seleccionar el nuevo número y pulsar **Confirmar envío**. Completar origen, domicilio/CP revisado, paquete y costo. Para un ensayo sin transporte real, usar costo 0, confirmar expresamente ese costo y anotar el motivo “Prueba sin transporte real”. No requiere las claves de Correo.
7. Volver al comprobante y esperar su actualización. Se habilita **Probar pago con Mercado Pago** cuando el total y el envío estén confirmados y queden más de dos minutos de vigencia. Se necesita mantener la sesión administrativa al pedir el enlace.
8. Completar el checkout del proveedor sin iniciar sesión, con la tarjeta oficial de la tabla de este documento, titular `APRO` y una cuota. El operador confirma personalmente el último botón y los términos que muestra Mercado Pago.
9. Volver al comprobante. La vuelta de URL no aprueba el pedido: el servidor recibe la notificación firmada, consulta la API y comprueba cuenta, aplicación, referencia, importe, moneda e intento guardado. Tras esa verificación debe mostrar **Pago de prueba aprobado**. El panel de pedidos de prueba debe reflejarlo con una sola acreditación identificada como simulación.
10. Verificar que el pedido no figure en la lista comercial normal, que el stock y las reservas físicas no hayan cambiado y que no se habiliten preparación ni despacho real desde su ficha. Se puede cancelar el ensayo desde su pedido de prueba; no requiere devolver dinero real.

Si el pago queda aprobado en Mercado Pago y no cambia el pedido, revisar el POST del webhook en Vercel. `TEST_PAYMENT_APPLIED` confirma que se aplicó al pedido de prueba; `TEST_ACCEPTED` con `applied=false` solo confirma recepción o repetición. Compartir únicamente status, reason y traceId, sin claves, firmas ni datos personales. El comprobante se actualiza cada 30 segundos y también al volver a la pestaña.

Para rechazo o pendiente, crear otro pedido de prueba desde la misma entrada y usar `OTHE` o `CONT`. Un resultado no acreditado debe conservar el pedido pendiente y no registrar un pago aprobado. Las repeticiones de notificaciones no generan dos pagos. Si vence la prueba, iniciar otra: no se utiliza para retomar stock real ni completar despachos.

### Desactivar al terminar

Poner `MERCADOPAGO_TEST_ORDERS_ENABLED=false` y desplegar de nuevo. Los pedidos de prueba ya creados conservan su identificación y no se convierten en comerciales. Pasar a cobros reales requiere homologación, credenciales de producción y una decisión independiente; no hacerlo para finalizar un ensayo.

## B. Ensayo aislado del proveedor, opcional

Los comandos siguientes crean una order externa y guardan su seguimiento en `.payment-qa/`, excluido de Git. No crean pedidos ni clientes en Órbita. Se conservan para diagnosticar la API; no sustituyen el recorrido A ni consultan el pedido creado desde el formulario. Los registros de cada circuito son independientes.

## Preparación

1. Mantener en `.env.local` `MERCADOPAGO_ENV=test` y las dos claves privadas de Prueba. No compartirlas en el chat ni cambiar a production para hacer aparecer un botón.
2. Publicar la versión que incorpora el email del comprador y la página `/pruebas/pago`. En Vercel conservar el modo test y esperar Ready. La página de retorno no está disponible fuera de test y no confirma un pago a partir de parámetros de URL.
3. La herramienta comprueba primero la cuenta con la API: debe estar identificada como `test_user` de Argentina. Si no lo está, detiene la operación antes de crear una order. El prefijo del token no determina el ambiente.

## 1. Crear o recuperar el enlace

```powershell
npm run payments:test:create
```

Se elige por defecto el escenario approved. Se utiliza un importe fijo de **$1.000 ARS de prueba** y un artículo explícito de integración, ajeno al catálogo comercial. El email del ejemplo es `qa.orbita@example.com`; no es una credencial ni se toma de un cliente real.

La salida incluye `id` empezando por `ORDTST`, `checkoutUrl` y estado inicial `created`, `approved=false`. Abrir únicamente el `checkoutUrl` validado del dominio de Mercado Pago. La sesión dura aproximadamente dos horas desde su creación. Si se repite el comando, recupera el recurso existente; si la creación se cortó antes de recibir respuesta, conserva la misma clave y cuerpo para recuperar el intento sin duplicarlo.

No editar ni publicar los archivos de `.payment-qa/`. Guardan los IDs y el enlace de esta prueba, sin Access Token ni Firma secreta.

## 2. Completar el checkout

Abrir el enlace en una ventana de incógnito, sin sesión iniciada en Mercado Pago. No hace falta crear una cuenta de comprador de prueba para Checkout Pro vía Orders. Si solicita email, utilizar el del ejemplo de QA o un email válido propio.

Datos oficiales de tarjeta de prueba:

| Campo | Valor |
| --- | --- |
| Visa crédito | `4509 9535 6623 3704` |
| Código de seguridad | `123` |
| Vencimiento | `11/30` |
| Nombre del titular para aprobación | `APRO` |
| DNI de prueba | `12345678` |

Confirmar una cuota. Estos datos son exclusivamente de prueba publicados por Mercado Pago; no usar una tarjeta real. Fuente: [compra de prueba con tarjetas](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/integration-test/test-purchase-with-card), [introducción de pruebas](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/integration-test-introduction).

El retorno a `/pruebas/pago` solo informa que se regresó a Órbita. No determina el resultado. Si la nueva página aún da 404, publicar su versión; el estado del proveedor puede consultarse igualmente con el comando siguiente.

## 3. Verificar el resultado en la API

```powershell
npm run payments:test:status
```

El comando consulta la order guardada, verifica vendedor, aplicación si está configurada, referencia, importe, moneda y ambiente, sin leer la base comercial. Para una aprobación se espera `status=processed`, `statusDetail=accredited`, `approved=true`. La mera apertura del enlace, una captura, el retorno o un cuerpo de notificación no acreditan el pago.

La notificación emitida por Mercado Pago debe verse en Vercel como `TEST_ACCEPTED`. Su respuesta `test=true, applied=false` es correcta: la prueba no debe registrar una venta en la tienda. Correlacionar por el ID de order dentro del panel de Mercado Pago; no copiar firmas ni cuerpos con datos personales en el chat.

## 4. Rechazo y pendiente

Crear un enlace independiente para cada escenario. El escenario del comando identifica el registro local; el resultado lo elige Mercado Pago según los datos de tarjeta ingresados.

```powershell
npm run payments:test:create -- --scenario=rejected
npm run payments:test:status -- --scenario=rejected

npm run payments:test:create -- --scenario=pending
npm run payments:test:status -- --scenario=pending
```

En el checkout, usar titular `OTHE` para rechazo general o `CONT` para pendiente, según la misma tabla oficial. Un intento rechazado o pendiente no debe producir `approved=true` ni una venta en el panel de Órbita. Si la API omite datos que necesitamos para verificar un estado, el comando devuelve un error de revisión; no inventa una acreditación.

## 5. Repetir otro día

```powershell
npm run payments:test:create -- --new
```

Conserva una copia de la sesión anterior y genera un intento nuevo. Para otros escenarios, combinar `--new` con `--scenario=rejected` o `--scenario=pending`. No usar --new para resolver un simple corte de conexión: repetir create sin ese indicador recupera el mismo intento.

## Alcance pendiente

El recorrido A permite comprobar la actualización de un pedido identificado como prueba en la misma base y el B diagnostica el proveedor por separado. La salida de stock físico y el cobro real siguen deshabilitados para estos ensayos. Antes de activar producción, se requiere homologar y acordar una operación comercial real para comprobar su conciliación con inventario real.

Una falla debe registrarse con escenario, ID de prueba, paso, HTTP si está disponible y mensaje seguro. No copiar valores de `.env.local`, token de cliente, Firma secreta ni datos de tarjeta reales.
