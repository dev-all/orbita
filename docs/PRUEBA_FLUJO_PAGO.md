# Probar el flujo de pago de Órbita

Se conserva la base comercial actual. Esta prueba crea una order externa de prueba en Mercado Pago y guarda su seguimiento en `.payment-qa/`, excluido de Git. No crea pedidos, clientes, reservas ni movimientos de stock en la tienda. La conciliación comercial se comprueba por separado con las transacciones en memoria de `npm run payments:emulate`; un pago de prueba no acredita un pedido real.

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

Esta prueba permite comprobar credenciales de prueba, creación, formulario del proveedor, retorno, consulta de estado y recepción firmada. La actualización de un pedido comercial, la salida de stock y el pago real siguen deshabilitados en test. Antes de activar producción, se requiere homologar y acordar una operación comercial real para comprobar su conciliación completa, sin introducir pedidos ficticios en la base actual.

Una falla debe registrarse con escenario, ID de prueba, paso, HTTP si está disponible y mensaje seguro. No copiar valores de `.env.local`, token de cliente, Firma secreta ni datos de tarjeta reales.
