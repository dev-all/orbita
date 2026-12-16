# Crear la aplicación de Órbita y obtener las credenciales de prueba

Actualizado: **15 de diciembre de 2026**, Argentina. Procedimiento para el titular de la tienda, desde el navegador.

El titular ya creó la aplicación y obtuvo las claves. La integración local incorpora receptor firmado, simulaciones sin base y botón comercial condicionado a producción. Para configurar y validar esta entrega, seguir [Pruebas de Mercado Pago](PRUEBAS_MERCADO_PAGO.md). La publicación y homologación real se verifican por separado.

**Resultado de esta etapa:** aplicación creada en Mercado Pago y Access Token de prueba guardado en `.env.local`. Crear la aplicación no habilita por sí solo pagos automáticos en Órbita: todavía hay que implementar y verificar la integración.

## 1. Entrar con la cuenta del comercio

1. Abrí [Mercado Pago Developers Argentina](https://www.mercadopago.com.ar/developers/es).
2. Presioná **Ingresar** e iniciá sesión con la cuenta del titular que usará Órbita para recibir los cobros.
3. Completá la verificación de acceso que te solicite Mercado Pago, en su propio sitio.
4. Entrá a **Integraciones / Tus integraciones**. También podés abrir el [panel de aplicaciones](https://www.mercadopago.com.ar/developers/panel/app).

Para administrar la integración usá tu cuenta habitual. Las cuentas de comprador de prueba se preparan después, para simular pagos; no hace falta iniciar sesión como comprador de prueba para crear esta aplicación.

## 2. Crear la aplicación

1. Seleccioná **Crear aplicación** o la opción equivalente para crear tu primera integración.
2. Si ofrece distintas formas de creación, elegí **Crear manualmente** para seguir este recorrido desde el navegador.
3. Completá los datos que aparezcan usando las decisiones de Órbita de la tabla siguiente. El asistente puede distribuirlos en varias pantallas o variar sus etiquetas.

| Si el asistente pregunta por… | Elección para Órbita |
| --- | --- |
| Nombre de la aplicación | `Orbita` — nombre sugerido para identificar esta tienda |
| Solución o tipo de pagos | Pagos online |
| Cómo está desarrollada la tienda | Desarrollo propio; Órbita usa Next.js |
| Producto de cobro | Checkout Pro |
| Modalidad de API, si ofrece esa selección | Checkout Pro vía Orders API para la integración nueva; si no lo pregunta, continuar con Checkout Pro |
| Dirección del sitio | `https://shop-orbita.vercel.app` |
| País, si lo solicita | Argentina |
| Rubro, si lo solicita | La categoría disponible que corresponda a bazar y artículos para el hogar |

Estas son las elecciones del proyecto; no todos los campos aparecen obligatoriamente. Si la pantalla usa otros nombres, buscá su equivalente. Si solo ofrece un producto distinto de Checkout Pro, conservá la pantalla para revisar esa diferencia antes de crear otra integración.

4. Revisá los términos y autorizaciones que muestre el sitio y aceptalos si corresponden.
5. Confirmá **Crear aplicación** y abrí su panel.

La documentación oficial reúne las opciones de creación en [Crear aplicación](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/create-application). Este instructivo utiliza la opción manual.

## 3. Seleccionar el entorno Prueba

1. Dentro de la aplicación, buscá el selector **Prueba / Producción**, normalmente en la parte superior.
2. Seleccioná **Prueba**.
3. Abrí **Credenciales** en el menú lateral o el bloque Credenciales del inicio.
4. Comprobá que siga indicando **Prueba** antes de copiar nada.

Las credenciales se generan al crear la aplicación. La pantalla muestra **Public Key** y **Access Token**. En el esquema actual de Checkout Pro, el token de prueba puede comenzar con `APP_USR`; ese prefijo por sí solo no distingue el ambiente. La referencia debe ser el selector **Prueba**. [Documentación oficial de credenciales](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/resources/credentials).

## 4. Identificar cada valor

| Nombre en Mercado Pago | Para qué sirve | Qué hacer ahora en Órbita |
| --- | --- | --- |
| Access Token del entorno Prueba | Autenticar llamadas del servidor | Guardarlo como `MERCADOPAGO_ACCESS_TOKEN` en `.env.local` |
| Public Key del entorno Prueba | Inicializar componentes de pago del navegador si la integración los usa | Conservar su referencia de forma privada; el proyecto todavía no define una variable para ella |
| Firma secreta de Webhooks | Verificar las notificaciones que enviará Mercado Pago | Corresponde a `MERCADOPAGO_WEBHOOK_SECRET`; se obtiene en otra configuración, no en el bloque del Access Token |

El Access Token y la firma de Webhooks son valores diferentes. No copies uno en el lugar del otro. No agregues el prefijo `NEXT_PUBLIC_` a estas dos variables privadas del proyecto.

## 5. Guardar el Access Token en tu computadora

1. En Mercado Pago, usá **Copiar** junto al Access Token, con el entorno Prueba seleccionado.
2. Abrí el archivo **`.env.local`** de la carpeta del proyecto. En esta PC está en `E:\2026\Ecommerce\.env.local`.
3. Buscá la línea `MERCADOPAGO_ACCESS_TOKEN=` y pegá el valor a la derecha del signo igual. Si ya existe esa variable, actualizá la línea; no la dupliques.
4. Si ya obtuviste la firma de Webhooks de Prueba, pegala en `MERCADOPAGO_WEBHOOK_SECRET` y configurá `MERCADOPAGO_ENV=test` según la guía de pruebas. Si aún no la tenés, dejá el modo disabled hasta completar esa configuración. No reutilices el Access Token, `CRON_SECRET` ni una clave de Clerk.
5. Guardá el archivo. Si el servidor de desarrollo estaba encendido, reinicialo cuando retomemos la integración para que lea los cambios.

Ejemplo de formato, **con un marcador que tenés que reemplazar localmente**:

```dotenv
MERCADOPAGO_ENV=test
MERCADOPAGO_ACCESS_TOKEN=<PEGAR_AQUI_EL_ACCESS_TOKEN_DEL_ENTORNO_PRUEBA>
MERCADOPAGO_WEBHOOK_SECRET=<PEGAR_AQUI_LA_FIRMA_DE_WEBHOOKS_DE_PRUEBA>
```

Conservá el resto del archivo, incluidas las conexiones de Neon y las claves de Clerk. `.env.local` está excluido de Git: no se sube a GitHub ni se transfiere automáticamente a otra PC.

Para este paso no hace falta sustituir variables de Production en Vercel ni activar credenciales de producción. El nombre del entorno de Mercado Pago no depende de que la aplicación esté alojada en Vercel: se determina en la cuenta y las credenciales elegidas.

## 6. Qué haremos con la clave de Webhooks

En el panel de la aplicación, Mercado Pago ofrece **Configuración de Webhooks**. Dentro del entorno **Prueba** se configura una URL HTTPS y el evento correspondiente. Para Checkout Pro vía Orders, la documentación actual indica **Order (Mercado Pago)**; al guardar se genera la firma secreta. Esa firma se puede revelar y copiar desde la misma sección. [Configuración oficial de notificaciones](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/notifications).

**El receptor ya está implementado en las fuentes locales.** Para recibir pruebas debe publicarse esa versión y configurar `MERCADOPAGO_ENV=test` con las dos claves correctas; sin esa habilitación responde 503. Seguir [Pruebas de Mercado Pago](PRUEBAS_MERCADO_PAGO.md). En esta etapa:

- No hace falta completar una URL ni enviar notificaciones de prueba para obtener el Access Token.
- No marques como fallida la obtención de credenciales porque todavía no tengas la firma de Webhooks.
- No uses el checkout comercial actual para fabricar un pedido o pago de prueba.

Guardar la firma de prueba en `MERCADOPAGO_WEBHOOK_SECRET` y comprobar el envío firmado según la guía nueva. En test la respuesta indica `applied=false` y no escribe en pedidos comerciales. Se conserva la base actual sin crear otra.

## 7. Si no encontrás una opción

| Situación | Cómo continuar |
| --- | --- |
| La aplicación ya existe | Abrila y comprobá nombre y producto antes de crear otra |
| No aparece «Tus integraciones» | Abrí el panel de aplicaciones del apartado 1 y comprobá que estés con la cuenta titular |
| El asistente ofrece IA, asistente y manual | Elegí la opción manual; no necesitás instalar un plugin para este instructivo |
| No ves «Credenciales de prueba» como menú separado | Entrá a Credenciales y buscá el selector Prueba en la parte superior |
| El token comienza con APP_USR | Puede ser válido en Prueba; comprobá el entorno en pantalla, no solo el prefijo |
| Solo ves una pantalla para activar credenciales de producción | Volvé al selector Prueba y comprobá que estés administrando la aplicación correcta |
| Pide completar datos de identidad o del comercio | Completá únicamente los datos reales que correspondan, dentro de Mercado Pago; no inventes información ni la compartas en el chat |
| No tenés firma de Webhooks | Es otra etapa: obtener el Access Token ahora es suficiente para preparar el desarrollo |
| «Enviar prueba» devuelve 503 | Comprobar versión publicada, MERCADOPAGO_ENV=test y presencia de las dos claves; no renovar el token por suposición |

## 8. Comprobar que terminaste esta etapa

- [ ] Aplicación de Órbita creada o identificada dentro de la cuenta del titular.
- [ ] Producto Checkout Pro seleccionado; modalidad ofrecida anotada si el panel la distingue.
- [ ] Entorno **Prueba** comprobado en pantalla.
- [ ] Access Token de prueba guardado en `MERCADOPAGO_ACCESS_TOKEN` de `.env.local`.
- [ ] Public Key localizada, sin agregar variables innecesarias al proyecto.
- [ ] Webhooks reconocido como un paso posterior; sin confundir su firma con el Access Token.
- [ ] Sin cambios en conexiones, stock, pedidos ni pagos de la base de producción.

Para retomar en el chat alcanza con indicar **«Claves de prueba guardadas y modo test configurado»**. No pegues claves, contraseñas ni capturas con valores revelados.

Siguiente trabajo: completar las claves en el entorno correspondiente, verificar la entrega del Webhook de prueba y homologar la integración antes de habilitar pagos comerciales. El código local y las simulaciones no acreditan publicación ni una compra real.
