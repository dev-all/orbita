# Activar la liberación de reservas con el panel cerrado

Actualizado: **7 de diciembre de 2026**. Se utiliza la base de producción actual. No se necesita otra base ni claves de Correo Argentino.

**Decisión vigente del titular — 11/12/2026:** la liberación se considera validada para esta etapa. Se observaron ejecuciones programadas correctas y un pedido liberado; los intervalos prolongados se reevaluarán al pasar al VPS (P10). Se mantiene GitHub Actions ahora, sin cambio de programador. Las comprobaciones de frecuencia de esta guía se conservan para consulta y no bloquean el próximo módulo de pagos.

## Estado comprobado

El titular informó el **7 de diciembre de 2026** que completó las configuraciones de esta guía. Queda por acreditar una ejecución programada correcta con el panel cerrado; la configuración informada no sustituye esa comprobación.

Como antecedente, **antes de esa configuración**, la consulta sin autorización a `https://shop-orbita.vercel.app/api/internal/reservations/expire` respondió 503, proceso sin configurar. Ese resultado no describe el estado posterior a los cambios del titular. No se inspeccionaron secretos ni se modificaron reservas durante esta actualización documental.

## Configuración

Si ya completaste la configuración, continuá con [Verificación manual desde el navegador](VERIFICACION_MANUAL_RESERVAS.md): observación del horario en GitHub, cotejo en Órbita y planilla de evidencia, sin pedidos ficticios.

1. Generá un secreto aleatorio en PowerShell. Este comando lo deja en el portapapeles sin mostrarlo:

   ```powershell
   [Convert]::ToHexString([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(32)) | Set-Clipboard
   ```

   Requiere PowerShell 7. En Windows PowerShell 5.1 podés usar tu gestor de contraseñas para generar 64 caracteres aleatorios. No pegues el secreto en el chat ni en archivos versionados.

2. En Vercel → proyecto **shop-orbita** → Settings → Environment Variables, agregá **CRON_SECRET** con ese valor y alcance **Production**. Hacé un redeploy para que el servidor lo reciba.
3. En GitHub → **dev-all/orbita** → Settings → Secrets and variables → Actions → **Secrets**, creá el secreto de repositorio **CRON_SECRET** con exactamente el mismo valor.
4. En la pestaña **Variables** de Actions, agregá **STORE_URL** = `https://shop-orbita.vercel.app` y **RESERVATION_CRON_ENABLED** = `true`.
5. Publicá el workflow en `main` y verificá que sea la rama predeterminada. Si GitHub Actions está deshabilitado, habilitalo para el repositorio.
6. GitHub → Actions → **Liberar reservas vencidas** → Run workflow → rama `main`. Una ejecución correcta informa únicamente cuántas reservas se liberaron. Es una operación real: libera reservas vencidas; no crea pedidos ni procesa pagos.
7. Esperá una ejecución programada con el panel cerrado. Después abrí Pedidos: debe mostrar una ejecución automática reciente. La última revisión desde el panel se presenta por separado.

El workflow consulta cada cinco minutos, evita solapamientos, limita la duración y permite un reintento. Repetir la operación no vuelve a liberar la misma reserva; el servicio bloquea y vuelve a comprobar cada pedido. Se procesan hasta 100 reservas por ejecución; un remanente continuará en la próxima. El panel avisa si todavía hay vencidas.

## Diagnóstico

| Resultado | Qué revisar |
| --- | --- |
| 503 sin configurar | Falta CRON_SECRET en Production o falta redeploy |
| 401 | Los dos secretos no coinciden, o Vercel está protegiendo el dominio |
| Error 503 durante la ejecución | Logs de Vercel y conectividad a Neon; no crear otra base |
| Ejecuciones programadas omitidas | Variable RESERVATION_CRON_ENABLED, Actions habilitado y workflow en la rama predeterminada |
| Funciona manualmente pero no a horario | Historial de Actions, límites de uso y retrasos del programador |
| No hay secretos configurados | No habilitar la variable hasta completar los pasos anteriores |

No deshabilites la protección de administración para resolver un error del proceso. Si hay protección global de despliegues, revisá una integración autorizada antes de cambiarla. La ruta exige autorización propia y no devuelve datos de clientes.

## Límites operativos

GitHub puede demorar u omitir ejecuciones y deshabilita los horarios de repositorios públicos tras 60 días sin actividad. Un horario de cinco minutos no es garantía de puntualidad. Revisá alertas de ejecuciones fallidas y el indicador del panel. En repositorios privados, comprobá la cuota y facturación de Actions antes de habilitar un proceso continuo; no se garantiza costo cero.

Las llamadas también consumen ejecuciones de Vercel y actividad de Neon. Consultar cada cinco minutos puede mantener el cómputo de la base activo: revisar esas cuotas al habilitarlo y ajustar el plan según uso real.

Vercel Cron en Hobby admite una ejecución diaria, insuficiente para reservas de horas. Para mayor garantía, se puede trasladar esta misma llamada a un programador dedicado o al VPS. No es necesario cambiar la base de datos.

## Actividad pendiente P10: traslado al VPS

Registrada en el Gantt y en el trabajo posterior de la [guía central](../GUIA_CENTRAL.md). **Estado: pendiente; se realizará al preparar el VPS, sin fecha comprometida.** No es un requisito para continuar utilizando GitHub Actions ahora.

Al disponer del VPS, elegir un único proceso principal: el servicio `reservation-worker` ya incluido en Docker Compose si se despliega la aplicación allí, o un programador del VPS que invoque el endpoint protegido si la tienda permanece en Vercel. Conservar la misma base de producción y los plazos configurados.

La actividad incluye arranque tras reinicios, recuperación ante fallos, logs, monitoreo, comprobación con el panel cerrado y cambio desde GitHub Actions. Desactivar la programación anterior solo después de verificar la nueva. Procedimiento y criterios de aceptación en [Reservas en VPS (P10)](DESPLIEGUE_DOCKER.md#reservas-en-vps-p10).

Fuentes: [límites de Vercel Cron](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing), [horarios de GitHub Actions](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).
