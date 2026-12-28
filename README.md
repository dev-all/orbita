# Órbita Tienda Versión Publicada en Vercel

Administración renovada: [uso y verificación](docs/ADMINISTRACION.md). El panel está en `/admin`, el catálogo en `/admin/catalogo`, con Pedidos, Ventas y Configuración en el sidebar.

E-commerce propio para Argentina, con catálogo conectado, administración autenticada, fotos, variantes, carrito y pedidos con reserva de stock. El titular confirmó que los productos son reales. Las fichas incompletas permanecen ocultas hasta completar sus datos; consultar cantidades y disponibilidad actuales en el panel.

Estado de cierre del 2 de diciembre de 2026 y próximo módulo: [Estado actual y continuidad](docs/ESTADO_ACTUAL.md). Para retomar en otra PC, usar ese resumen y los instructivos actualizados que enlaza.

## Arrancar en Windows

Requisitos: Node.js compatible con package.json, npm y Git. Docker es opcional para desarrollar.

Si ya existe .env.local, conservarlo. En otra computadora, recuperar sus valores por un canal privado y seguir docs/CONTINUAR_EN_OTRA_PC.md.

```powershell
cd E:\2026\Ecommerce
npm ci
npm run db:generate
npm run env:check
npm run db:check
npx prisma migrate status
npm run dev
```

Revisar las migraciones pendientes y el destino antes de aplicar `npm run db:deploy` si corresponde. El catálogo conectado usa CATALOG_SOURCE=database. No ejecutar seeds sobre la base comercial existente.

En una segunda terminal se puede ejecutar `npm run orders:watch` para revisar vencimientos, después de comprobar la base y el proceso que la atiende: libera reservas vencidas y se detiene al apagar la PC. Abrir la URL Local que imprima Next.js, normalmente http://localhost:3000.

## Qué funciona

- Catálogo, búsqueda y filtros conservados en la dirección de la página.
- Productos, variantes, fotos e Instagram administrados con acceso autorizado.
- Carrito persistente con actualización de precios y disponibilidad.
- Solicitudes web y pedidos de WhatsApp con reserva atómica de stock propio.
- Envío a cotizar antes del pago; comprobante privado sin domicilio ni contacto.
- Reactivación de reservas vencidas sin pagos, previa confirmación y revisión de precios/stock.
- Registro manual de pagos, preparación, despacho, seguimiento, cancelación y devolución.
- Reservas próximas a vencer y supervisión de la ejecución automática.
- Preparación de mensajes de WhatsApp para revisión y envío por el operador.
- Protección de cambios pendientes, controles de versiones e historial.
- Configuración standalone, Docker y guías de despliegue.

## Qué sigue pendiente

Mercado Pago automático y sus notificaciones verificadas, tarifas automáticas de Correo, facturación, mensajes transaccionales, políticas comerciales y validación del respaldo/restauración. Los cobros automáticos continúan desactivados; el webhook devuelve 503 hasta integrar su verificación.

La publicación debe configurar el proxy confiable y el programador de vencimientos. Consultar GUIA_CENTRAL.md y docs/CONFIGURAR_NEON_CLERK.md. La reserva inicial dura 24 horas y, luego de confirmar el envío, dos horas; ambos plazos son configurables.

## Inicializar una base nueva en Neon

Esta sección se usa exclusivamente para una base nueva y vacía. La base existente ya está configurada: aplicar migraciones y conservar datos; no ejecutar el seed.

1. Crear un proyecto de desarrollo en Neon y obtener sus conexiones.
2. Completar `DATABASE_URL` con la conexión pooled y `DIRECT_URL` con la conexión directa del mismo proyecto. Mantener los parámetros TLS provistos por Neon.
3. Mantener `APP_ENV=development` y ejecutar:

```powershell
npm run db:deploy
$env:SEED_DEMO = 'CONFIRM_DEVELOPMENT'
npm run db:seed
Remove-Item Env:SEED_DEMO
```

4. Cambiar `CATALOG_SOURCE=database` en `.env.local` y reiniciar el servidor para leer el catálogo de PostgreSQL.

El seed crea registros ausentes y conserva los existentes. No es un comando para actualizar precios ni restaurar inventario. Los fixtures incluyen un proveedor, un cliente con correo `example.test` y tres pedidos ficticios; no tienen relación con pagos reales.

## Comandos

| Comando | Resultado |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run typecheck` | Generar cliente Prisma y tipos Next; comprobar TypeScript estricto |
| `npm run lint` | ESLint de Next.js y TypeScript |
| `npm test` | Pruebas de validación y cotización |
| `npm run build` | Generar cliente y compilar producción |
| `npm start` | Servir el build en el host |
| `npm run db:deploy` | Aplicar migraciones ya versionadas |
| `npm run db:migrate -- --name cambio` | Crear una migración en desarrollo |
| `npm run db:seed` | Cargar muestra con controles de entorno y confirmación |
| `npm run catalog:export` | Exportar catálogo ficticio y plantilla CSV a `data/` |

Se eligió npm para este proyecto nuevo y se versiona un único `package-lock.json`. No se reutilizaron los lockfiles del repositorio de referencia.

## Documentos

- [Estado actual y continuidad](docs/ESTADO_ACTUAL.md)
- [Guía central y Gantt](GUIA_CENTRAL.md)
- [Continuar en otra computadora](docs/CONTINUAR_EN_OTRA_PC.md)
- [Prompt para una nueva sesión](docs/PROMPT_CONTINUIDAD.md)
- [Despliegue con Docker y VPS](docs/DESPLIEGUE_DOCKER.md)
- [Conectar Neon y Clerk](docs/CONFIGURAR_NEON_CLERK.md)
- [Propuestas iniciales de marca](docs/MARCA.md)
- [Validaciones y estado técnico](docs/VALIDACIONES.md)

## Git

El desarrollo actual está en `main`. El remoto `origin` ya apunta a `https://github.com/dev-all/orbita.git`. Antes de trabajar desde otra PC, revisar cambios locales y actualizar sin forzar:

```powershell
git status --short --branch
git switch main
git pull --ff-only origin main
```

Si hay cambios locales o ramas divergentes, conservarlos y revisar la situación antes de cambiar de rama o actualizar. Al cerrar un avance autorizado para `main`, revisar el diff, crear el commit y ejecutar `git push origin main`. Los secretos se guardan en archivos `.env` ignorados por Git; no se incluyen en el remoto ni en una imagen Docker.


## Fotos y enlaces de Instagram

El editor admite hasta ocho fotos por producto, portada por orden, descripción y asociación a variantes. El catálogo, el carrito y la ficha muestran las fotos guardadas; sin fotos conservan las ilustraciones de muestra. Un enlace a un reel o publicación agrega el botón Ver video en Instagram, que abre otra pestaña.

Configurar Cloudinary y seguir los pasos de [Fotos e Instagram](docs/CONFIGURAR_NEON_CLERK.md#fotos-e-instagram). La carga real depende de las claves del titular. Subir no publica: guardar el producto confirma la selección. Las fotos retiradas permanecen disponibles para recuperarlas.


## Crear el catálogo propio

En el editor de cada producto, **Quedan bien juntos** permite conservar las sugerencias automáticas por categoría, elegir y ordenar hasta cuatro complementos de cualquier categoría, u ocultar la sección. Guardar cambios publica esta configuración junto con la ficha. Los productos ocultos o sin opciones disponibles no se recomiendan. En modo manual se respeta el orden y no se rellenan lugares con sugerencias automáticas; una selección vacía oculta el bloque. Cambiar de modo conserva la selección manual.

Nuevo producto crea una ficha oculta y su primera variante. El editor permite sumar variantes con SKU único, completar fotos y paquete y publicar cuando los datos están listos. Ocultar una variante conserva su historial y reservas. Ver [instrucciones del panel](docs/CONFIGURAR_NEON_CLERK.md#crear-productos-y-administrar-variantes).

La base de desarrollo compartida contiene cincuenta propuestas navideñas adicionales, todas ocultas y con precio y stock pendientes; se conservaron las veinte muestras anteriores. No son un ranking comprobado de ventas. La [hoja de trabajo](data/catalogo-navidad-50.csv) ayuda a completar datos y cotizaciones; editarla no modifica automáticamente la tienda.


## Pedidos de WhatsApp

El menú Pedidos permite registrar ventas con reservas de stock propio y gestionar preparación, despacho, entrega, vencimientos, cancelaciones e historial. Los pagos y devoluciones se verifican en Mercado Pago y se registran manualmente: no se ejecutan cobros ni se envían mensajes desde la aplicación. Ver [el circuito operativo](docs/CONFIGURAR_NEON_CLERK.md#pedidos-de-whatsapp-y-reservas).

Para revisar vencimientos con el panel cerrado, ejecutar `npm run orders:watch` en otra terminal durante las pruebas. Para una sola pasada, `npm run orders:expire`. El despliegue puede usar el perfil workers de Docker o la ruta HTTP protegida; el programador externo debe configurarse por separado.

## Solicitudes de tienda (actualización del 28 de noviembre)

El cierre de compra admite reservas de stock propio con envío pendiente de cotización. El panel confirma el costo antes de registrar un pago; no hay cobros automáticos. Las muestras no se aceptan como ventas reales. Ver el circuito y las variables `PUBLIC_CHECKOUT_ENABLED` y `CHECKOUT_TRUST_PROXY` en [configuración local](docs/CONFIGURAR_NEON_CLERK.md#solicitudes-desde-la-tienda-y-envío-pendiente).

Comprobaciones adicionales: `npm run test:store:db` prueba el recorrido con registros ficticios aislados en desarrollo y los elimina al terminar; `npm run test:orders:db` comprueba concurrencia y movimientos de inventario. Mantener activo el proceso de vencimientos descrito en la guía central.
