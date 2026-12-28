# Módulo reutilizable de Correo Argentino

Abrir **Configuración → Servicios de tu tienda → Correo Argentino → Abrir integración**, o `/admin/configuracion/correo`. La búsqueda global también encuentra “Correo Argentino”. Requiere la cuenta administrativa autorizada.

Se conserva la base actual, sin migraciones ni seeds. Estas herramientas consultan información: no registran pagos, no cambian reservas, no crean envíos ni aplican tarifas al pedido.

## Probar sin claves

1. Dejar **Ejemplo sin conexión** activado. Se completan valores ilustrativos.
2. Consultar cotización. Debe mostrar un servicio de ejemplo de $100,01, identificado como no comercial.
3. Cambiar Cantidad a 2 y consultar. Se recorre el contrato de agrupación en memoria y se muestran 1700 g para el ejemplo inicial.
4. Probar Calcular paquete lógico y Usar medidas en esta consulta. Solo cambia el formulario de la herramienta.
5. En Sucursales seleccionar una provincia, consultar y filtrar el directorio de ejemplo.
6. En Seguimiento consultar `EXAMPLE-ONLY`. Los eventos siguen identificados como ejemplo.
7. Desactivar el ejemplo: si faltan accesos, la consulta al proveedor queda deshabilitada.

La prueba de la web requiere sesión administrativa. No existe una variable que convierta las tarifas del checkout o de pedidos comerciales en importes simulados.

## Configurar cuando lleguen los accesos

Completar de forma privada en `.env.local` y en las variables de Vercel:

```dotenv
CORREO_API_ENV=qa
CORREO_API_USERNAME=<USUARIO_DE_INTEGRACION_MICORREO>
CORREO_API_PASSWORD=<CONTRASENA_DE_INTEGRACION_MICORREO>
CORREO_CUSTOMER_ID=<IDENTIFICADOR_DEL_CLIENTE_MICORREO>
```

No copiar las credenciales de ejemplo del PDF. Los accesos de integración, la cuenta del portal MiCorreo y una API-Key PAQ.AR son conceptos distintos.

1. Reiniciar desarrollo o desplegar nuevamente después de completar las variables.
2. Pulsar Comprobar acceso. Verifica `/token` sin devolver su token al navegador. No certifica todavía el cliente, la sucursal ni los precios.
3. Desactivar Ejemplo sin conexión. Si el ambiente es QA, los resultados siguen marcados como prueba.
4. Cargar embalajes de ensayo y contrastar destinos, modalidades, importes, plazos y vencimientos con Correo.
5. **Homologar ambos orígenes:** el manual advierte que la tarifa usa la sucursal asociada al `customerId`, aunque también se envíe CP de origen. No asumir que seleccionar San Miguel/CABA habilita automáticamente ambos. Confirmar con Correo la asociación necesaria.
6. Usar producción solo después de homologar. La acción existente de pedidos mantiene QA restringido a pedidos de prueba con `APP_ENV=development`; producción queda para pedidos comerciales.

El panel de herramientas puede consultar QA de forma aislada sin modificar pedidos reales. Variables ausentes, marcadores sin reemplazar o modo `disabled` mantienen la alternativa manual. Esta entrega no modifica `.env.local` ni Vercel.

## Módulos y componentes

| Pieza | Uso |
| --- | --- |
| `src/lib/correo/contracts.ts` | Tipos, provincias, configuración, validación y constructores |
| `src/lib/correo/client.ts` | Cliente con transporte inyectable y respuestas normalizadas |
| `src/lib/correo/server.ts` | Factoría de servidor con configuración privada |
| `src/lib/correo/http.ts` | Transporte Node para el GET con cuerpo de seguimiento |
| `src/lib/correo/emulator.ts` | Mismo cliente con respuestas en memoria, sin red/base |
| `src/lib/micorreo.ts` | Adaptador compatible con las consultas existentes de pedidos |
| `CorreoIntegration` | Panel de conexión y consultas |
| `CorreoRates` | Tarifas, vigencia, plazos y modalidad |
| `CorreoAgencies` | Directorio filtrable y servicios de sucursales |
| `CorreoTrackingResult` | Eventos sin reinterpretar fechas ni mostrar firmas |
| `OrderCorreoTracking` | Consulta desde el detalle de un pedido con Correo y código registrado |

Uso desde código de servidor:

```ts
import { miCorreoIntegrationClient } from "@/lib/correo/server";

const client = miCorreoIntegrationClient();
const agencies = await client.agencies("B");
```

Antes de llamarlo desde una ruta/acción, verificar autorización, validar entradas y limitar frecuencia, como hacen las acciones del panel. No exponer credenciales ni la factoría en el navegador.

## Contrato seguido

Fuente: PDF aportado por el titular **Correo Argentino: API MiCorreo**, encabezado `2026-05-18`, 23 páginas. No se copia el original al repositorio.

| Operación | Contrato | Entrega |
| --- | --- | --- |
| Autenticación | `POST /token`, Basic; resto con Bearer | Cliente y diagnóstico |
| Identificador de cuenta | `POST /users/validate`, email/contraseña de la cuenta MiCorreo | Método `validateAccount` en servidor; sin formulario público ni almacenamiento de contraseñas |
| Sucursales | `GET /agencies`, cliente/provincia por query | Cliente y panel |
| Un paquete | `POST /rates` | Cliente, panel y pedidos |
| Agrupar presentaciones | `POST /rates/packages` | Cliente y panel |
| Apilamiento | `POST /rates/calculate` | Cliente y panel |
| Seguimiento | `GET /shipping/tracking` con JSON en el cuerpo | Transporte Node y consulta desde panel/pedido |

**Límites del PDF, página 8:** 1–50000 g, 200 cm por lado y 300 cm sumando los lados. Se validan enteros sin redondear medidas o importes inesperados. La consulta agrupada se acota a 20 presentaciones y 100 unidades, hasta 50 kg totales.

Agrupar presentaciones genera un **paquete lógico**, no una tarifa de varios bultos físicos. Estos últimos conservan la cotización manual. Se descarta una respuesta que pierda peso de artículos o carezca de dimensiones válidas.

El PDF documenta seguimiento como GET con cuerpo, que `fetch` de Node no admite. Se usa `node:https` solo para ese endpoint, con validación TLS normal y sin seguir redirecciones. Debe homologarse ese comportamiento con Correo; no se sustituye por parámetros de query sin evidencia.

Plazo total por operación: ocho segundos, incluida autenticación. Sin reintentos automáticos ni caché de tokens con vencimiento ambiguo. Respuestas máximas: 64 KiB comunes, 512 KiB sucursales, 256 KiB seguimiento. Se descartan respuestas crudas, tokens, contactos de gerentes y firmas de recepción.

## Pedidos y alcance

- Consultar tarifa conserva autorización, versión y reserva vigentes, y exige paquete guardado. El operador sigue confirmando el importe con el cliente.
- Un pedido con Correo y código registrado muestra Consultar movimientos. El identificador se lee del pedido. Homologar que corresponda al `shippingId` esperado por MiCorreo.
- Consultar movimientos no marca entregas ni modifica historial, importes, pagos o stock.
- Esta entrega no opera automáticamente sobre `ORB-20261227-DC8AB650`.

## Comandos y verificación

```powershell
npm run shipping:emulate
npm run shipping:check
npm test
npm run typecheck
npm run lint
npm run build
```

`shipping:emulate` no carga `.env.local`, no conecta red/base y comprueba cotización compatible, agrupación, apilamiento, sucursales y seguimiento.

`shipping:check` muestra ambiente y campos faltantes sin valores privados ni llamadas externas. **Solo** agregar `-- --connect` autentica contra Correo, sin base ni creación de envíos.

Verificar también: acceso sin sesión rechazado, entradas incompletas, vencimiento, errores del proveedor, cambio entre ejemplos/consulta real y uso en celular. Cambiar datos debe descartar resultados anteriores.

## Siguiente etapa comercial

1. Recibir accesos y homologar ambos orígenes, cobertura y respuestas.
2. Persistir evidencia de tarifa y vincularla con destino, embalaje, servicio y vigencia; invalidarla ante cambios antes de aplicarla automáticamente a un pedido.
3. Completar remitente real y reglas de embalaje antes de implementar `/shipping/import`, recuperación ante respuestas inciertas e idempotencia. No se registran usuarios ni se contratan envíos en esta entrega.
4. Notificar el total definitivo y el acceso al comprobante. El pago conserva su homologación independiente.

## Validación de esta entrega

- TypeScript, ESLint y build de producción correctos; salida standalone preparada.
- 131 pruebas aprobadas. La emulación de todos los contratos y el diagnóstico local también pasaron.
- Panel revisado a 1280 × 720 y 390 × 844: navegación, formularios, cambio de modo, limpieza de resultados y bloqueo de consultas reales sin configuración. Sin desbordamiento horizontal ni errores de JavaScript detectados.
- Una consulta sin sesión administrativa devolvió el mensaje de acceso restringido. Los ejemplos completos se comprobaron en memoria; su recorrido web con sesión autorizada queda en la verificación manual.
- La revisión visual utilizó temporalmente el modo de desarrollo existente, sin cambiar `.env.local`. Se restablece el arranque habitual al terminar.
- No hubo llamadas reales a Correo, operaciones sobre pedidos, cambios de credenciales, migraciones ni seeds. La aceptación real requiere los accesos y QA del proveedor.
- Cambios locales en `main`; la publicación en GitHub y Vercel es un paso separado.
