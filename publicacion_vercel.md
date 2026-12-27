# Publicación de Órbita en Vercel desde GitHub

Actualizado: 29 de noviembre de 2026.

Este instructivo reúne la publicación, la configuración de acceso y los problemas resueltos durante el despliegue de Órbita. Todos los ejemplos de credenciales son marcadores: reemplazarlos únicamente dentro del servicio correspondiente.

## 1. Referencias del proyecto

| Elemento | Dirección o valor |
| --- | --- |
| Repositorio | https://github.com/dev-all/orbita |
| Rama de publicación | `main` |
| Proyecto de Vercel | `shop-orbita` |
| Tienda publicada | https://shop-orbita.vercel.app |
| Acceso administrativo | https://shop-orbita.vercel.app/admin/ingresar |
| Panel de productos | https://shop-orbita.vercel.app/admin |
| Panel de pedidos | https://shop-orbita.vercel.app/admin/pedidos |

El código y los documentos están en GitHub. Los productos, las variantes y los pedidos están en Neon. Las fotografías se almacenan en Cloudinary. Publicar código no copia automáticamente la base ni carga nuevamente los productos.

## 2. Cuentas y plan de alojamiento

Necesitás acceso a GitHub, Vercel, Neon, Clerk y Cloudinary. Para habilitar el inicio de sesión con Google en Clerk Production también necesitás un proyecto en Google Cloud.

Vercel Hobby se limita al uso personal o no comercial. Para Órbita como negocio, seleccionar un plan compatible con uso comercial, como Pro, y revisar sus cargos y límites antes de contratarlo. No asumir que una tienda comercial puede operar en Hobby por tener poco tráfico.

No guardar `.env.local` en GitHub. No pegar contraseñas, conexiones de base ni claves privadas en chats, capturas o documentos. Vercel necesita sus propias variables: las de tu computadora no se transfieren al subir el repositorio.

## 3. Preparar Neon

Para habilitar temporalmente el recorrido de compra con pedido de prueba, publicar la versión que lo incluye y configurar en Vercel `MERCADOPAGO_ENV=test` y `MERCADOPAGO_TEST_ORDERS_ENABLED=true`, manteniendo las claves de Prueba. Hacer redeploy. El acceso es administrativo y se explica en [prueba del flujo de pago](docs/PRUEBA_FLUJO_PAGO.md). No activar production para probar ni crear otra base. Al terminar, deshabilitar la segunda opción y desplegar de nuevo.

Para Órbita se conserva la base comercial actual por decisión del titular; no crear una rama ni una base paralela para este procedimiento:

1. Abrir el proyecto en Neon.
2. Entrar en **Branches** y seleccionar la rama existente que utiliza la tienda.
3. Confirmar la base y el usuario actuales, sin crear otro destino.
4. No ejecutar seeds, resets ni verificadores que creen pedidos ficticios sobre esta base.
5. Abrir **Connect** sobre la rama elegida.
6. Con **Connection pooling** activado, copiar la conexión para `DATABASE_URL`.
7. Desactivar **Connection pooling** y copiar la conexión para `DIRECT_URL`.

Ambas conexiones deben pertenecer a la misma rama, base y usuario. La conexión agrupada suele incluir `-pooler` en el nombre del servidor. Copiar las cadenas completas proporcionadas por Neon, incluidos sus parámetros de seguridad.

Si las URLs contienen `sslmode=require`, reemplazar únicamente ese parámetro por `sslmode=verify-full` en `DATABASE_URL` y `DIRECT_URL`. Esto hace explícita la verificación del certificado y del nombre del servidor; conservar el resto de cada URL, incluido `channel_binding` si existe. En Vercel, editar las variables del ámbito que usa el dominio publicado (Production para el dominio principal) y realizar un nuevo despliegue. Un cambio local no actualiza las variables de Vercel. No desactivar SSL ni la verificación del certificado para eliminar advertencias.

La conexión directa se utiliza para migraciones; la agrupada, para las consultas de la aplicación. No conectar publicaciones de prueba a la base comercial de forma automática.

## 4. Importar el repositorio en Vercel

1. Abrir https://vercel.com e iniciar sesión con GitHub.
2. Seleccionar **Add New → Project**.
3. Buscar `dev-all/orbita` y pulsar **Import**.
4. Si no aparece, usar **Configure GitHub App** y autorizar el acceso al repositorio `orbita`.
5. Comprobar que la rama de producción del proyecto sea `main`.

No es necesario crear otro proyecto si `shop-orbita` ya existe: revisar su configuración y sus despliegues.

### Configuración de construcción

| Campo | Valor |
| --- | --- |
| Framework Preset | `Next.js` |
| Root Directory | Raíz del repositorio, `./` |
| Install Command | `npm ci` |
| Build Command | `npx prisma generate && npx next build` |
| Output Directory | Valor automático de Next.js |
| Node.js Version | `24.x` |

El comando genera Prisma y compila Next.js para la integración nativa de Vercel. No ejecutar `npm run dev` como comando de construcción. No seleccionar `.next/standalone` como directorio de salida: esa preparación corresponde al circuito de Docker/VPS.

## 5. Configurar variables de entorno en Vercel

Abrir **Settings → Environment Variables** dentro de `shop-orbita`. Agregar cada nombre y su valor; pegar solo el valor, sin comillas ni el prefijo `NOMBRE=` cuando el formulario tiene campos separados.

### Variables de la aplicación

| Nombre | Valor para la publicación inicial |
| --- | --- |
| `CATALOG_SOURCE` | `database` |
| `APP_ENV` | `production` |
| `NEXT_PUBLIC_SITE_URL` | `https://shop-orbita.vercel.app` |
| `DATABASE_URL` | `<CONEXION_NEON_AGRUPADA>` |
| `DIRECT_URL` | `<CONEXION_NEON_DIRECTA>` |
| `DATABASE_IPV4_ONLY` | `false` como configuración inicial del alojamiento |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | `<CLAVE_PUBLICA_CLERK>` |
| `CLERK_SECRET_KEY` | `<CLAVE_PRIVADA_CLERK>` |
| `ADMIN_USER_IDS` | `<USER_ID_AUTORIZADO>`; varios IDs separados por comas |
| `CLOUDINARY_CLOUD_NAME` | `<NOMBRE_DEL_ENTORNO_CON_LAS_FOTOS>` |
| `CLOUDINARY_API_KEY` | `<API_KEY_CLOUDINARY>` |
| `CLOUDINARY_API_SECRET` | `<API_SECRET_CLOUDINARY>` |
| `SHIPPING_ORIGIN_POSTAL_CODE` | `1663`; origen de referencia de San Miguel |
| `WHATSAPP_NUMBER` | `<NUMERO_COMERCIAL_CON_PAIS_Y_AREA_SOLO_DIGITOS>`; vacío si no se habilita |
| `PUBLIC_CHECKOUT_ENABLED` | `false` durante la configuración inicial |
| `CHECKOUT_TRUST_PROXY` | `true` para acceso directo mediante Vercel, según sus encabezados documentados |
| `STORE_RESERVATION_MINUTES` | `1440` |
| `PAYMENT_RESERVATION_MINUTES` | `120` |
| `CRON_SECRET` | `<SECRETO_PRIVADO_ALEATORIO>` cuando se programe el vencimiento |

`NEXT_PUBLIC_SITE_URL` debe coincidir con el origen exacto utilizado por el navegador, con HTTPS y sin rutas como `/admin`. La aplicación compara ese origen al recibir solicitudes y subir fotos. Al cambiar a un dominio propio, actualizar esta variable y volver a desplegar; redirigir las direcciones alternativas al dominio elegido.

`DATABASE_IPV4_ONLY=true` fue un ajuste de red local. No copiarlo al alojamiento sin comprobar que sea necesario. No desactivar la validación TLS para resolver problemas de conexión.

### Entornos de Vercel

| Entorno | Uso |
| --- | --- |
| Production | Publicación principal de `main` |
| Preview | Publicaciones de prueba de otras ramas |
| Development | Configuración local mediante herramientas de Vercel |

Seleccionar **Production** para las variables de la tienda principal. Por decisión vigente se conserva la base de producción actual y no se crea otra en paralelo. No usar los previews para ejecutar fixtures, seeds o compras ficticias contra ella. Una variable guardada solo en Preview no estará disponible en Production, y viceversa.

Los cambios de variables requieren un nuevo despliegue. En especial, las variables `NEXT_PUBLIC_` se incorporan durante la construcción: cambiar el valor sin reconstruir no actualiza el código enviado al navegador.

### Variables de integraciones pendientes

Por ahora, no son necesarias para mostrar el catálogo ni para ingresar al panel:

```text
MERCADOPAGO_ACCESS_TOKEN
MERCADOPAGO_WEBHOOK_SECRET
CORREO_API_USERNAME
CORREO_API_PASSWORD
```

Actualización de pagos del **15/12/2026**: el receptor y el flujo de Orders están implementados en las fuentes locales. La publicación debe respetar `MERCADOPAGO_ENV=disabled` hasta completar la configuración; `test` valida entregas firmadas sin modificar pedidos comerciales. La habilitación comercial requiere `production`, claves reales e IDs `MERCADOPAGO_APPLICATION_ID` / `MERCADOPAGO_SELLER_ID` verificados. Seguir [Pruebas de Mercado Pago](docs/PRUEBAS_MERCADO_PAGO.md) antes de cambiar el modo. El modo de Mercado Pago es independiente del alcance Production/Preview de las variables de Vercel.

Mercado Pago requiere publicar y homologar el código nuevo antes de habilitar cobros comerciales. La cotización automática de Correo sigue pendiente de accesos y validación. Completar claves por sí solo no acredita que alguna integración esté operativa.

## 6. Obtener las claves de Clerk

1. Abrir https://dashboard.clerk.com/.
2. Seleccionar la aplicación de Órbita.
3. Elegir **Development** o **Production**, según el entorno que se esté preparando.
4. Abrir **API Keys**.
5. Copiar **Publishable key** a `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` en Vercel.
6. Copiar **Secret key** a `CLERK_SECRET_KEY` en Vercel.

Las dos claves deben ser de la misma aplicación e instancia:

| Clerk | Clave pública | Clave privada |
| --- | --- | --- |
| Development | Comienza con `pk_test_` | Comienza con `sk_test_` |
| Production | Comienza con `pk_live_` | Comienza con `sk_live_` |

En nuestro código, `CLERK_PUBLISHABLE_KEY` no sustituye a `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`. Si una integración crea el primer nombre, agregar manualmente el segundo con el mismo valor público.

Si Vercel no admite marcar una variable `NEXT_PUBLIC_` como **Sensitive**, dejar esa opción desactivada solo para la clave pública. Mantener la clave privada sin prefijo `NEXT_PUBLIC_` y protegida.

Clerk Development puede utilizarse para pruebas técnicas alojadas. La palabra **Production** en Vercel indica el entorno del despliegue; no transforma claves de prueba en claves comerciales. Antes del lanzamiento, completar la configuración de Clerk Production, sus dominios y los requisitos que muestre su panel. Para una tienda estable, preparar también el dominio propio.

## 7. Configurar Google en Clerk Production

Development utiliza credenciales compartidas de Google proporcionadas por Clerk. Production requiere credenciales propias.

### 7.1. Abrir la conexión en Clerk

1. Seleccionar **Órbita → Production**.
2. Entrar en **SSO connections → Google**. Los nombres de las secciones pueden variar según el idioma del panel.
3. Si la conexión no existe, agregarla para todos los usuarios.
4. Comprobar **Enable for sign-up and sign-in** y **Use custom credentials**.
5. Copiar la **Authorized Redirect URI** indicada por Clerk. Usar la dirección exacta, sin inventar una ruta de callback.

### 7.2. Preparar Google Auth Platform

1. Abrir https://console.cloud.google.com/.
2. Seleccionar o crear el proyecto de Órbita.
3. Abrir **Google Auth Platform** y comenzar su configuración si se solicita.
4. En la información de la aplicación, indicar **Órbita**, el correo de soporte y el correo de contacto correspondientes.
5. En **Público / Audience**, seleccionar **Externo / External** para admitir cuentas personales de Gmail.
6. **Interno / Internal** se reserva a usuarios de una organización de Google Workspace.
7. Completar la configuración inicial.
8. Mientras se realizan pruebas, agregar las cuentas autorizadas en **Público → Usuarios de prueba / Test users** y mantener el estado **En pruebas / Testing**.
9. Antes del uso comercial, revisar los requisitos de publicación de Google y pasar a **En producción / In production** cuando corresponda.

Para este ingreso básico no solicitar acceso a Gmail, Drive ni otras APIs ajenas a la identificación del usuario. Registrar una aplicación externa no concede acceso al panel de Órbita: la autorización administrativa se controla por separado.

### 7.3. Crear el cliente OAuth

1. Abrir **Google Auth Platform → Clientes / Clients → Crear cliente**. Otra entrada posible es **APIs y servicios → Credenciales → Crear credenciales → ID de cliente OAuth**.
2. Seleccionar **Aplicación web / Web application**.
3. Darle un nombre reconocible, por ejemplo **Órbita web**.
4. En **Authorized JavaScript origins**, agregar:

   ```text
   https://shop-orbita.vercel.app
   ```

5. En **Authorized redirect URIs**, pegar la dirección exacta copiada desde Clerk.
6. Crear el cliente y guardar de forma privada su **Client ID** y **Client Secret**.
7. Volver a **Clerk → Production → Google** y completar esos dos campos.
8. Guardar y probar desde un navegador normal, como Chrome. Google no admite determinados navegadores integrados para el flujo OAuth.

El Client ID y el Client Secret de Google se guardan en la conexión de Clerk. No reemplazan las claves de Clerk en Vercel ni se agregan a `ADMIN_USER_IDS`. Cambiar esa conexión en Clerk no requiere modificar el código de Órbita; volver a intentar el acceso después de guardar.

## 8. Crear o localizar el usuario administrador

Clerk distingue identificación de autorización: registrarse identifica al usuario; `ADMIN_USER_IDS` le da permiso para administrar Órbita.

1. Abrir https://shop-orbita.vercel.app/admin/ingresar.
2. Iniciar sesión con una cuenta existente o registrarse mediante un método habilitado. Para Google, completar primero la sección anterior. También puede utilizarse correo si está habilitado en Clerk.
3. Si el registro de la página no está disponible o lleva a un Account Portal sin configurar, completar esa configuración en Clerk o crear/invitar al usuario desde su panel, según las opciones disponibles. No desactivar la protección del administrador.
4. En Clerk, seleccionar la misma instancia de la que se copiaron las claves a Vercel.
5. Abrir **Users**, seleccionar al usuario y copiar su **User ID**, con formato `user_...`.
6. En Vercel, agregar o actualizar `ADMIN_USER_IDS` en **Production** con ese ID exacto.
7. Guardar y ejecutar **Redeploy**.
8. Al terminar, volver a `/admin`.

Los usuarios de Development no se copian automáticamente a Production. Al cambiar de instancia, el ID puede cambiar aunque se use el mismo correo. Si se conserva Development y el usuario ya existe allí, reutilizar su ID; no crear otro innecesariamente.

No usar el correo, el Client ID de Google ni el identificador de la aplicación Clerk como valor de `ADMIN_USER_IDS`.

## 9. Aplicar migraciones sin repetir la carga inicial

El comando de construcción indicado no aplica migraciones. Si se copia una rama existente de Neon, se copia también su estructura y el historial de migraciones; comprobar que estén actualizados.

Antes de ejecutar una migración, confirmar el destino de `DIRECT_URL`, disponer de una recuperación adecuada de la base y usar la versión de código que se va a publicar.

Desde la carpeta del proyecto, en PowerShell:

```powershell
Set-Location E:\2026\Ecommerce
npm ci
npx prisma migrate status
npm run db:deploy
```

Si las dependencias ya están instaladas y actualizadas, no hace falta repetir `npm ci`. Revisar el resultado de cada comando antes de continuar. Si se cambiaron temporalmente las conexiones locales para migrar otra base, restaurarlas al terminar.

No ejecutar `db:seed` ni `db:seed:christmas` como parte de una publicación normal. No usar `prisma migrate reset` sobre la base de la tienda.

## 10. Publicar y comprobar la dirección

1. Pulsar **Deploy** en la importación, o **Deployments → despliegue → Redeploy** en un proyecto existente.
2. Esperar el estado **Ready**. Ante un error, abrir **Build Logs** y revisar la primera causa concreta.
3. Confirmar que el despliegue corresponde a `main` y al commit esperado.
4. Revisar la dirección estable en **Settings → Domains**.
5. Verificar que `NEXT_PUBLIC_SITE_URL` coincide con ella.
6. Si se cambia la variable, volver a desplegar.
7. Abrir inicio, búsqueda, una ficha y `/admin/ingresar`.

Cuando se incorpora un dominio propio, agregarlo en Vercel, configurar exactamente los registros DNS que solicite y comprobar HTTPS. Revisar también los dominios de Clerk y los orígenes/callback de Google; no copiar valores DNS supuestos.

## 11. Programar vencimientos de reservas

**Actualización 7/12/2026:** está preparado el workflow de GitHub Actions `.github/workflows/reservations.yml`, compatible con la ruta de la tienda actual. Seguí [Activar reservas automáticas](docs/RESERVAS_AUTOMATICAS.md) para guardar el secreto en ambos servicios y verificar la ejecución con el panel cerrado. No crear otra base. La alternativa de Vercel Pro debajo se conserva como referencia; elegir un programador, no activar ambos por rutina.

Publicar Next.js no inicia el proceso local `npm run orders:watch`. No depender de que una computadora personal permanezca encendida para liberar reservas de la tienda.

El proyecto dispone de `GET /api/internal/reservations/expire`, protegido por `CRON_SECRET`. Para programarlo con Vercel Pro:

1. Generar un secreto privado largo y aleatorio con un gestor de contraseñas.
2. Guardarlo como `CRON_SECRET` en el entorno Production de Vercel.
3. Agregar en la raíz el archivo `vercel.json`; si ya existe, integrar la sección sin borrar sus otras opciones:

   ```json
   {
     "crons": [
       {
         "path": "/api/internal/reservations/expire",
         "schedule": "* * * * *"
       }
     ]
   }
   ```

4. Subir el archivo a `main` y esperar el nuevo despliegue.
5. Verificar una ejecución correcta en Vercel y el estado operativo del proceso en el panel de pedidos.

Este documento describe la configuración; no acredita que el archivo o la programación ya estén instalados. Vercel envía el secreto configurado en la cabecera de autorización de sus ejecuciones. No poner el secreto en el JSON ni en la URL. El endpoint procesa lotes acotados; revisar el retraso y el volumen real de reservas.

Hobby permite cron solo una vez al día, insuficiente para este circuito. La programación por minuto requiere un plan que lo admita o un programador externo confiable que invoque la ruta con la autorización correspondiente.

## 12. Validación antes de activar solicitudes

- [ ] El despliegue de `main` termina en Ready.
- [ ] Inicio, búsqueda, categorías y fichas muestran los datos esperados.
- [ ] Las fotos existentes cargan y se puede subir una foto desde el panel.
- [ ] Clerk muestra el formulario y se puede completar el método de ingreso elegido.
- [ ] El administrador autorizado entra; una cuenta sin autorización no accede a datos del panel.
- [ ] Editar un producto guarda correctamente y conserva el inventario.
- [ ] El carrito revisa disponibilidad y precios actuales.
- [ ] Se aplicaron las migraciones necesarias sobre la base correcta.
- [ ] El dominio utilizado coincide con `NEXT_PUBLIC_SITE_URL`.
- [ ] El proceso de vencimiento tiene ejecuciones correctas y libera reservas.
- [ ] Se revisaron envío, cobro, facturación, textos comerciales e indexación para el lanzamiento.

Después de esas comprobaciones, cambiar `PUBLIC_CHECKOUT_ENABLED=true`, volver a desplegar y hacer una solicitud controlada. Comprobar que aparece en el panel y cancelarla al terminar para liberar su reserva si no corresponde a una venta.

La ruta `/api/health` comprueba que la aplicación responde; no acredita por sí sola que Neon, Clerk o Cloudinary funcionen. Verificar cada flujo correspondiente. La solicitud de compra actual coordina envío y cobro: no implica un pago automático aprobado.

## 13. Problemas conocidos y solución

### «El acceso al panel todavía no está disponible»

El código muestra ese aviso cuando no recibe `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` o `CLERK_SECRET_KEY`. Todavía no comprobó los permisos del usuario.

Revisar el proyecto correcto, los nombres exactos, valores no vacíos, el entorno del despliegue y la fecha del último Redeploy. `CLERK_PUBLISHABLE_KEY` sola no sirve para el código actual. `ADMIN_USER_IDS` no corrige una clave ausente.

### Se ve el título de acceso, pero no aparece el formulario

El 29 de noviembre se detectó que Clerk solicitaba este archivo y recibía 404:

```text
/__clerk/npm/@clerk/clerk-js@6/dist/clerk.browser.js
```

La versión instalada usa automáticamente `/__clerk` en determinados despliegues de producción `.vercel.app`. El proxy de Next solo atendía `/admin`. Se corrigió `src/proxy.ts` para incluir ambas rutas:

```typescript
export const config = { matcher: ["/admin/:path*", "/__clerk/:path*"] };
```

La corrección está integrada en `main`, commit `de05c78`. Se verificaron TypeScript, ESLint y dos pruebas de rutas. Vercel confirmó el despliegue; el script y `/__clerk/v1/environment` pasaron a responder 200 y el formulario se observó con Google y correo.

La modificación conserva las comprobaciones de identidad y de administradores. No eliminar esa ruta al simplificar el proxy. Si el navegador conserva una pantalla anterior, recargar con **Ctrl + F5**.

### Google: «Missing required parameter: client_id», error 400

Google no recibió el identificador OAuth de la aplicación. Revisar **Clerk → instancia utilizada → Google → Use custom credentials** y completar Client ID y Client Secret del cliente web de Google Cloud. Verificar que los cambios se guardaron y que se configuró la instancia correcta.

No reemplazar las claves de Clerk por las de Google. No cambiar `ADMIN_USER_IDS` para resolver este error. La configuración de Google no quedó acreditada como completada al redactar esta guía.

### Google: `redirect_uri_mismatch`

Comparar la URI de redirección del cliente OAuth con la que muestra Clerk. Debe coincidir exactamente, incluidos protocolo, dominio y ruta. No usar `/admin` como callback por aproximación.

### «Tu cuenta no tiene acceso a este panel»

La identidad ya fue reconocida, pero su User ID no está autorizado. Copiar el ID de la misma instancia de Clerk a `ADMIN_USER_IDS`, guardar y volver a desplegar. Comprobar también si se ingresó con otra cuenta.

### No se pueden guardar fotos o enviar solicitudes: 403

Revisar que el origen del navegador coincida con `NEXT_PUBLIC_SITE_URL`, que no siga apuntando a localhost y que la variable se haya configurado antes de la última construcción.

### Solicitudes online: 503

Revisar `PUBLIC_CHECKOUT_ENABLED`, `CATALOG_SOURCE`, el proxy confiable y la conexión a la base. La aplicación pausa solicitudes en producción si no recibe una IP válida del proxy configurado. Diagnosticar el mensaje y los logs antes de modificar opciones.

### Fotografías rechazadas por `next/image`

Comprobar `CLOUDINARY_CLOUD_NAME` durante la construcción. `next.config.ts` permite imágenes del entorno configurado. Cambiar el nombre requiere recompilar; agregar solo la clave privada en ejecución no actualiza esa configuración.

### Catálogo con error de conexión o tablas inexistentes

Comprobar el destino de Neon, las migraciones y los logs del servidor. No reintentar escrituras automáticamente, no ejecutar seeds para reparar una conexión y no desactivar TLS. Evitar divulgar conexiones completas al compartir un error.

## 14. Actualizaciones posteriores desde GitHub

Trabajamos actualmente sobre `main`. Antes de subir una modificación, revisar qué archivos se van a publicar:

```powershell
git status
git diff
```

Agregar los archivos correspondientes por su nombre, crear el commit y enviar `main`:

```powershell
git add <ARCHIVOS_REVISADOS>
git commit -m "Descripción del cambio"
git push origin main
```

`<ARCHIVOS_REVISADOS>` es un marcador: reemplazarlo por las rutas reales. No agregar secretos. Si se trabaja en otra rama, integrar su cambio revisado en `main` antes de publicar la versión principal. No usar push forzado para resolver divergencias sin investigarlas.

Con la integración Git habilitada, Vercel inicia una publicación al recibir cambios en `main`. Verificar su resultado en Deployments; un push exitoso no garantiza un build exitoso. Las otras ramas pueden generar Preview.

Editar productos desde el panel guarda los datos en Neon y no requiere un nuevo despliegue del código. Una nueva publicación tampoco corrige automáticamente precios, stock, configuración de Google ni permisos del usuario.

## 15. Fuentes oficiales

- Git y despliegues de Vercel: https://vercel.com/docs/git
- Variables de Vercel: https://vercel.com/docs/environment-variables
- Node.js en Vercel: https://vercel.com/docs/functions/runtimes/node-js/node-js-versions
- Condiciones y plan Hobby: https://vercel.com/legal/terms
- Encabezados del proxy de Vercel: https://vercel.com/docs/headers/request-headers
- Cron y límites por plan: https://vercel.com/docs/cron-jobs/usage-and-pricing
- Protección de cron: https://vercel.com/docs/cron-jobs/manage-cron-jobs
- Conexiones agrupadas de Neon: https://neon.com/docs/connect/connection-pooling
- Clerk Production: https://clerk.com/docs/guides/development/deployment/production
- Google en Clerk: https://clerk.com/docs/guides/configure/auth-strategies/social-connections/google
- Proxy de Clerk: https://clerk.com/docs/guides/dashboard/dns-domains/proxy-fapi
- Público de Google Auth Platform: https://support.google.com/cloud/answer/15549945?hl=es

Los paneles y planes pueden cambiar. Ante diferencias de etiquetas o requisitos, consultar esas fuentes y verificar el estado real del proyecto; no asumir que los pasos pendientes se ejecutaron por estar documentados.


Actualización de despachos al 5/12/2026: el operador elige San Miguel (B1663) o Correo Argentino de Av. Antártida Argentina 1100, CABA (C1104). El comprador solo informa el destino y paga el envío. La solicitud de acceso a Correo está enviada por el titular; las claves siguen pendientes. Se incorporó preparación de bultos y consulta MiCorreo con emulación aislada. Mantener `CORREO_API_ENV=disabled` hasta homologar; ver [configuración y diferencias con PAQ.AR](docs/INTEGRACION_CORREO.md). Las tarifas se acuerdan y registran manualmente.

### Buscar localidad/dirección devuelve 403 en shop-orbita.vercel.app

Consultar también al final la revisión del timeout administrativo local del 5/12/2026.

Si la respuesta de /api/delivery/georef es 403 con Solicitud no permitida, la aplicación rechazó el origen antes de llamar a Georef. Revisar la configuración del despliegue:

1. Abrir Vercel y seleccionar el proyecto que publica shop-orbita.vercel.app.
2. Ir a Settings > Environment Variables y buscar NEXT_PUBLIC_SITE_URL.
3. Establecer en Production el valor exacto https://shop-orbita.vercel.app, sin comillas, sin /checkout ni /admin. No copiar http://localhost:3000 del archivo local.
4. Revisar si existe un valor específico de Production que reemplace el de otros entornos. Guardar el valor correcto.
5. Ir a Deployments y volver a desplegar la rama main como Production. Editar la variable no modifica un despliegue ya construido.
6. Esperar Ready y comprobar que ese despliegue atiende shop-orbita.vercel.app. Recargar con Ctrl + F5.
7. En Entrega, seleccionar Ciudad Autónoma de Buenos Aires, escribir Retiro y pulsar Buscar localidad. La consulta debe devolver Retiro · Comuna 1. Si aparece 503, inspeccionar la respuesta: es un fallo diferente del 403.

No deshabilitar la comprobación de origen para resolverlo. Esa misma configuración protege las solicitudes de compra y la subida de imágenes. Se confirmó que el proveedor Georef reconoce Retiro con provincia 02; no es necesario registrarse ni crear claves de Georef para esta búsqueda.

### Comprobar acceso administrativo local — 5/12/2026

Se diagnosticó un timeout provocado por el arranque del servidor de prueba con `HOSTNAME=127.0.0.1`. NextURL normalizaba esa dirección a `localhost`; Clerk transmitía el estado autenticado/no autenticado mediante una reescritura a ese origen. La diferencia con el origen interno del servidor convertía la reescritura en una nueva solicitud al mismo servidor. Las redirecciones iniciales respondían, pero el renderizado posterior quedaba esperando. No fue necesario cambiar permisos ni claves de Clerk.

Para reproducir el flujo correctamente, con claves Development locales ya configuradas:

```powershell
npm run build
npm run test:admin:http
```

Si el build vigente ya corresponde a las fuentes actuales, no hace falta repetirlo. El verificador inicia un standalone propio en un puerto libre, usa `localhost` de forma consistente y lo detiene al terminar. Comprueba la pantalla de ingreso, el bloqueo de pedidos para un visitante anónimo, las redirecciones esperadas de Clerk y el retorno anónimo a la página de ingreso. No imprime claves, cookies ni enlaces de verificación; no envía formularios Google ni cambia pedidos. Sí necesita conectividad con la instancia de desarrollo de Clerk.

En el trabajo cotidiano, usar `npm run dev` y la URL `http://localhost:3000`. No trasladar el override `HOSTNAME=127.0.0.1` del diagnóstico a las instrucciones de arranque. Esta corrección corresponde a la comprobación local; no se modificó el despliegue de Vercel ni la configuración Docker/VPS.
