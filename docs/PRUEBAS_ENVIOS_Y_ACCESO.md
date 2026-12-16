# Cómo verificar pedidos, envíos y acceso

Actualizado: **7 de diciembre de 2026**. Por decisión del titular se utiliza **la base de producción actual**. No crear una base paralela ni cambiar sus conexiones.

## 1. Verificaciones automáticas sin pedidos comerciales

Desde la carpeta del proyecto, ejecutá uno por uno:

```powershell
npm test
npm run typecheck
npm run lint
npm run shipping:emulate
npm run build
npm run test:admin:http
```

- Las pruebas unitarias usan datos en memoria. Las de confirmación y cierre simulan transacciones sin conectarse a PostgreSQL.
- La emulación no usa credenciales, red ni base. No genera tarifas comerciales válidas.
- El build genera archivos locales, no despliega. El verificador HTTP inicia y detiene su propio standalone y comprueba acceso anónimo a las rutas protegidas.
- Para el verificador HTTP local, las claves de Clerk deben ser Development de una misma instancia. No sustituyas las claves de producción del proyecto publicado.
- No ejecutar `test:orders:db`, `test:store:db`, seeds, resets ni otros scripts con fixtures contra esta base. Esos verificadores antiguos crean registros y no forman parte de la validación actual.

No pegues claves en la terminal para mostrarlas, el chat ni la documentación. Conservá `.env.local` fuera de Git.

## 2. Comprobar la vista de pedidos sin modificar datos

1. Entrá con tu cuenta autorizada a Administración → Pedidos.
2. Comprobá los seis contadores: por confirmar, para preparar, en camino, entregados, revisión y devoluciones pendientes. Muestran todos los pedidos comerciales; los filtros actúan sobre la lista.
3. Elegí **Entregados**. Deberías encontrar el pedido ya completado. No hace falta recrearlo.
4. Usá Desde y Hasta y presioná Aplicar filtros. En esta vista se usa la **fecha de entrega** y el día completo de Argentina, no la creación. Fechas invertidas deben mostrar un mensaje claro.
5. El resumen muestra cantidad y suma de productos, envíos y total de **todos los resultados**, incluso si hay más de 50. No es un cálculo de ganancias ni un extracto de Mercado Pago.
6. Abrí el pedido: comprobá creación, pago registrado, despacho, recepción, transportista y seguimiento. Una fecha ausente debe indicarse como no registrada; nunca se inventa.
7. El historial distingue la acción realizada del estado del pedido. Entregado significa recibido por el comprador; En camino significa entregado al transportista.
8. Los datos históricos se conservan. Si un registro antiguo mezcla reparto local y Correo, aparece una aclaración; no se cambian datos, stock ni importes automáticamente.

## 3. Próximo pedido real: confirmar envío en un paso

Estos pasos son operación comercial real. Comprobá datos e importes verdaderos; no crees un pedido solo para probar.

1. Abrí un pedido vigente en **Envío a cotizar** → **Confirmar envío**.
2. Para una unidad, verificá el peso y los lados precargados desde el producto. Los pedidos nuevos conservan su copia original; los anteriores pueden usar el catálogo actual. Las medidas son del **paquete cerrado**, no del mantel desplegado.
3. **Actualizar desde el producto** trae las últimas medidas sin guardar todavía. Si el paquete excede límites, revisalo. Cambiar dimensiones exige confirmar nuevamente los datos.
4. Para varias unidades, ingresá las medidas reales del paquete consolidado. No se suman dimensiones automáticamente.
5. Elegí el punto de despacho y revisá el CP del domicilio. El comprador no elige el origen.
6. Elegí **Correo Argentino**, **Reparto local** u **Otro transportista**. Correo también puede entregar dentro de la misma ciudad; eso no lo convierte en reparto local.
7. Ingresá el importe acordado. Si es cero, indicá el motivo y confirmá expresamente. Solo usá cero si corresponde al acuerdo real.
8. Confirmá el acuerdo y guardá. El paquete, servicio y costo se guardan juntos: estado Pendiente de pago y reserva renovada por el plazo configurado. No se cobra dinero ni se contrata transporte.
9. No debería existir un paso separado obligatorio de Preparar envío. El servicio antiguo PACK se conserva para compatibilidad.
10. Si otro operador modificó el pedido, el guardado debe rechazar la versión anterior. Recargá y revisá el historial antes de repetir.

Con claves de Correo pendientes, las tarifas se acuerdan manualmente. La consulta existente de tarifa requiere una preparación ya guardada y permanece disponible para esos pedidos. El cálculo automático y su aplicación al total siguen pendientes de homologación.

## 4. Pago, despacho y recepción reales

1. Registrá un pago **solo después de verificarlo en Mercado Pago**, con referencia e importe exactos. Guardar en Órbita no ejecuta un cobro.
2. Iniciá la preparación. Al entregarlo al transportista, elegí **Registrar despacho**.
3. Para Correo, el nombre del transportista se completa y exige seguimiento. Confirmá que entregaste el paquete al transportista: el estado será **En camino**.
4. Después de verificar la recepción por el cliente, elegí **Confirmar entrega**. Podés registrar quién recibió y una constancia; confirmá la recepción. No uses este paso para indicar que dejaste el paquete en la sucursal.
5. Comprobá que aparece en Entregados y que el cierre muestra las fechas. Las notas de recepción son internas, no se incluyen en el comprobante público.

## 5. Reservas con el panel cerrado

Para verificarlo únicamente desde los sitios web, seguí [Verificación manual de reservas](VERIFICACION_MANUAL_RESERVAS.md). Incluye enlaces, pasos para distinguir ejecuciones programadas de manuales, resultados esperados y una planilla para registrar la evidencia.

Seguí [Activar reservas automáticas](RESERVAS_AUTOMATICAS.md). El proceso preparado necesita el mismo CRON_SECRET en GitHub y Vercel; publicar el archivo no significa que esté activo.

El panel diferencia la revisión automática de la revisión al abrirlo. Comprobá una ejecución programada con el panel cerrado antes de dar por resuelto este punto. No fabriques reservas para esta comprobación: una ejecución sin vencidas también deja señal de salud.

## 6. Después de publicar

Verificá que Vercel termine en Ready, que el commit coincida con lo publicado y que el ingreso administrativo siga funcionando. La sesión Google autenticada y el flujo comercial completo deben comprobarse por el operador con pedidos reales; las pruebas automáticas no acreditan esa interacción visual.

Correo: [integración y emulación](INTEGRACION_CORREO.md). Continuidad: [estado actual](ESTADO_ACTUAL.md).
