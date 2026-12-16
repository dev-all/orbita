# Verificar las reservas automáticas desde el navegador

Guía de Órbita · **7 de diciembre de 2026**.

**Objetivo:** comprobar que GitHub revisa las reservas de la tienda regularmente aunque el panel de administración esté cerrado. Todo el recorrido se realiza desde sitios web; no necesitás usar la terminal, instalar programas ni crear otra base de datos.

Tiempo orientativo: **30 a 45 minutos de observación**. No hace falta permanecer mirando la pantalla durante toda la espera. GitHub puede demorar ejecuciones: este tiempo sirve para organizar la comprobación, no garantiza cuántas ocurrirán.

## 1. Qué vas a comprobar

| Comprobación | Dónde se ve | Resultado esperado |
| --- | --- | --- |
| El trabajo puede llegar a la tienda | Detalle de una ejecución de GitHub | Paso completado y mensaje de revisión |
| Se ejecuta por horario | Evento de cada ejecución | `schedule` / Scheduled / Programada |
| Funciona sin el panel | Ejecuciones posteriores a cerrar las pestañas administrativas | Nuevas ejecuciones programadas correctas |
| La tienda registra esas revisiones | Pedidos en Órbita | Avanza la fecha de Última ejecución automática |
| No quedan vencidas pendientes | Indicador y filtro de reservas de Órbita | Sin vencidas pendientes de liberar, o reducción explicada por los lotes |

La revisión libera reservas reales que ya vencieron. No crea compras, no cobra dinero y no cancela pedidos pagados por vencimiento. Abrir Pedidos también puede revisar reservas como parte de su funcionamiento habitual; por eso la evidencia principal de independencia será GitHub con el panel cerrado.

Por ahora los pagos se registran manualmente: si el comprador pagó, el equipo debe verificarlo en Mercado Pago y registrarlo en Órbita. Este proceso de reservas no consulta Mercado Pago por su cuenta; un pago todavía no registrado no protege la reserva del vencimiento.

No crees pedidos ficticios, no cambies vencimientos, no registres pagos de prueba ni modifiques stock para completar esta guía. Si no hay reservas vencidas, igualmente podés verificar que el proceso se ejecuta.

## 2. Abrir los sitios y comprobar la preparación

Usá tu cuenta habitual autorizada en cada servicio:

- [Ejecuciones de Liberar reservas vencidas](https://github.com/dev-all/orbita/actions/workflows/reservations.yml).
- [Panel de pedidos de Órbita](https://shop-orbita.vercel.app/admin/pedidos).
- [Repositorio de Órbita](https://github.com/dev-all/orbita), si necesitás revisar la configuración.

En GitHub, comprobá:

1. Abrí el repositorio → **Actions** → **Liberar reservas vencidas**. Si el enlace directo pide iniciar sesión, ingresá y volvé a abrirlo.
2. El workflow debe estar habilitado. Si GitHub muestra que está deshabilitado, habilitalo desde esa pantalla con tu cuenta autorizada.
3. En **Settings → Secrets and variables → Actions → Variables**, verificá estos valores:

   | Nombre | Valor esperado |
   | --- | --- |
   | `RESERVATION_CRON_ENABLED` | `true`, en minúsculas |
   | `STORE_URL` | `https://shop-orbita.vercel.app` |

4. En **Secrets**, comprobá únicamente que exista `CRON_SECRET`. GitHub no muestra el valor guardado: no necesitás revelarlo, copiarlo al chat ni reemplazarlo para hacer esta verificación.
5. En la pestaña **Code**, comprobá que `.github/workflows/reservations.yml` esté publicado en `main` y que `main` sea la rama predeterminada. Los horarios se ejecutan desde la rama predeterminada.

Si estos puntos ya están correctos, no los cambies. La configuración inicial de Vercel y los secretos está explicada en [Reservas automáticas](RESERVAS_AUTOMATICAS.md). Este documento se concentra en comprobar el funcionamiento posterior.

## 3. Anotar el punto de partida en Órbita

1. Abrí [Pedidos](https://shop-orbita.vercel.app/admin/pedidos) e iniciá sesión si corresponde.
2. En el aviso de reservas, anotá **Última ejecución automática**. Si no existe, escribí «sin registro».
3. Anotá aparte **Última revisión desde el panel**. Son dos datos diferentes.
4. Anotá si aparece **Hay reservas vencidas pendientes de liberar** y su cantidad.
5. Cerrá **todas las pestañas de administración de Órbita**, incluidas las que tengas abiertas en otro navegador o dispositivo durante la comprobación. Podés dejar abierta la tienda pública o GitHub.
6. Anotá la hora en que cerraste el panel: será el inicio de la observación.

No hace falta cerrar GitHub, cerrar tu sesión ni apagar la computadora. Tampoco necesitás presionar **Actualizar reservas**. Ese botón realiza una revisión desde el panel y no demuestra que funcione el horario externo.

## 4. Observar ejecuciones programadas con el panel cerrado

1. Volvé a [Liberar reservas vencidas](https://github.com/dev-all/orbita/actions/workflows/reservations.yml).
2. Durante esta etapa **no presiones Run workflow**: necesitamos observar ejecuciones que se inicien por horario.
3. Dejá pasar unos minutos y actualizá la lista de GitHub. Abrí una ejecución iniciada después de la hora que anotaste al cerrar el panel.
4. En su resumen, identificá el evento de inicio. Buscá una referencia a **schedule**, **Scheduled** o ejecución programada; el texto puede variar con el idioma de GitHub. Si está disponible el filtro de evento de la lista, elegí el programado.
5. Comprobá que la rama sea `main` y que la ejecución haya terminado. **Queued** significa en cola y **In progress** significa en curso: todavía no son resultados finales.
6. Abrí el trabajo **expire** y después el paso **Revisar vencimientos en producción**.
7. Buscá una línea como esta:

   ```text
   Revisión completada. Reservas liberadas: 0.
   ```

   El número puede ser cero o mayor. Debe existir el mensaje y el paso debe haber terminado correctamente.

8. Copiá el enlace de esa ejecución y anotá la hora, el evento y la cantidad liberada en la tabla del apartado 9.
9. Repetí la observación para reunir **al menos tres ejecuciones programadas distintas**, iniciadas mientras el panel permaneció cerrado. No cuentan varias aperturas del mismo enlace ni varios intentos del mismo run.

El horario configurado busca ejecutar cada cinco minutos, en los minutos **02, 07, 12, 17, 22, 27, 32, 37, 42, 47, 52 y 57** de cada hora. Es un horario solicitado: GitHub puede iniciar tarde u omitir ejecuciones por carga. Si al terminar la observación faltan ejecuciones, registrá el resultado como parcial y seguí el diagnóstico; no declares aprobado solo por esperar 30 minutos.

### Cómo interpretar lo que aparece

| Lo que ves | Qué significa | ¿Cuenta para esta comprobación? |
| --- | --- | --- |
| `schedule` y paso terminado con «Revisión completada» | El horario llegó al proceso de la tienda y terminó | Sí |
| `workflow_dispatch` / Manually run | Alguien inició el trabajo con Run workflow | Sirve para diagnóstico, no demuestra periodicidad |
| **Skipped** / Omitido en `expire` | No se ejecutó la revisión | No, aunque la ejecución general no muestre error |
| Correcto y «Reservas liberadas: 0» | Se revisó y no se liberó ninguna en esa ejecución | Sí; cero no es un fallo |
| Correcto y número mayor que cero | Se liberaron reservas reales vencidas | Sí; conservar el enlace para cotejar el historial |
| En cola, en curso o cancelada | No hay una revisión terminada acreditada | No todavía |
| Error / Failure | No se pudo completar la revisión | No; ver apartado 8 |

**Importante:** Run workflow puede funcionar aunque `RESERVATION_CRON_ENABLED` no sea `true`, porque la ejecución manual tiene una condición diferente. Por eso una ejecución manual verde no basta para dar por habilitado el horario.

## 5. Volver a Órbita y cotejar la evidencia

Después de reunir las ejecuciones programadas:

1. Abrí nuevamente [Pedidos](https://shop-orbita.vercel.app/admin/pedidos).
2. Comprobá que **Última ejecución automática** sea posterior al valor inicial y corresponda a una revisión ocurrida durante el período en que el panel estuvo cerrado.
3. La hora no tiene que coincidir al segundo con el inicio de GitHub: la ejecución puede pasar tiempo en cola y la fecha de Órbita indica cuándo terminó la revisión en el servidor.
4. Verificá que no haya reservas vencidas pendientes. No confundas «próximas a vencer» con «ya vencidas»: el enlace reúne ambas categorías.
5. Si hay una revisión externa reciente y ninguna vencida pendiente, debería aparecer **Liberación automática al día**.
6. La **Última revisión desde el panel** puede cambiar apenas entrás. Ese dato no reemplaza la evidencia de la revisión externa.

El panel muestra las horas de Argentina. GitHub puede mostrar horas locales o relativas: compará teniendo en cuenta la zona horaria y el momento de finalización. Para el proceso de GitHub registrado como cron, la salud actual admite hasta **20 minutos** desde su última revisión correcta. Ese margen es una regla del indicador de Órbita, no una promesa de puntualidad de GitHub.

Si una ejecución liberó reservas reales, podés abrir esos pedidos y revisar el evento de reserva vencida y su estado, sin editarlo. Si todas liberaron cero, verificaste la ejecución independiente, pero no un caso nuevo de devolución de unidades al disponible. Ese caso podrá cotejarse cuando ocurra naturalmente en la operación.

## 6. Cuándo dar por terminada la verificación

Marcá la comprobación como **APROBADA** cuando:

- [ ] El workflow está en `main`, habilitado y con la variable de horario en `true`.
- [ ] Hay al menos tres ejecuciones distintas con evento programado y posteriores al cierre del panel.
- [ ] En cada una se ejecutó realmente `expire` y aparece «Revisión completada» sin error final.
- [ ] La fecha automática de Órbita avanzó durante ese período.
- [ ] Al volver, la revisión automática es reciente y no quedan vencidas pendientes sin explicación.
- [ ] Guardaste los enlaces y horarios en la tabla del apartado 9.

Si falta algún punto, el resultado es **PARCIAL / PENDIENTE** y debe anotarse la causa. No hace falta modificar pedidos para intentar completar la lista.

Esta aprobación acredita el período observado. No garantiza disponibilidad permanente del programador. El traslado a VPS sigue registrado como [actividad P10 pendiente](DESPLIEGUE_DOCKER.md#reservas-en-vps-p10).

## 7. Ejecución manual opcional para diagnóstico

Usá este apartado solo si necesitás comprobar la conexión o investigar un error, sin confundirlo con el horario.

1. En GitHub → Actions → Liberar reservas vencidas, presioná **Run workflow**.
2. Elegí la rama **main** y confirmá **Run workflow**.
3. Esperá a que termine; abrí `expire` → Revisar vencimientos en producción y buscá «Revisión completada».
4. Anotá el resultado como **manual / workflow_dispatch**.
5. Volvé al apartado 4 para comprobar ejecuciones por horario.

Esta acción realiza una revisión real y puede liberar reservas vencidas. No la repitas continuamente ante un error: primero revisá el mensaje. Las instrucciones del navegador y los permisos necesarios están respaldados por la [guía oficial de ejecución manual de GitHub](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow).

## 8. Resolver resultados inesperados

| Situación | Qué revisar desde los sitios |
| --- | --- |
| No aparece el workflow | Repositorio correcto, permiso de acceso, archivo publicado en `main` y Actions habilitado |
| No aparece Run workflow | Permiso de escritura y versión publicada del archivo con `workflow_dispatch` en la rama predeterminada |
| Manual funciona, pero las programadas quedan Skipped | GitHub → Settings → Secrets and variables → Actions → Variables → `RESERVATION_CRON_ENABLED` debe ser exactamente `true` |
| Solo ves ejecuciones manuales | Todavía no se verificó el horario; revisar variable, workflow habilitado, rama predeterminada y nuevas ejecuciones tras esperar |
| «Configurá CRON_SECRET con al menos 32 caracteres» | Falta el secreto de Actions o no cumple ese mínimo; seguir la guía de configuración sin compartir su valor |
| HTTP 401 en el paso de GitHub | Revisar que el secreto de Actions coincida con Vercel Production y que se haya hecho redeploy; también revisar protección de despliegue si existe |
| HTTP 503 en el paso | En Vercel, abrir el proyecto y revisar los logs de `/api/internal/reservations/expire` para distinguir falta de configuración de fallo de base; no crear otra base |
| Timeout o error de red | Revisar `STORE_URL`, disponibilidad del despliegue y logs de Vercel; observar si el reintento termina correctamente |
| GitHub demora más de cinco minutos | Puede ocurrir; registrar los intervalos. Si se repite, revisar uso/estado de Actions y evaluar la alternativa VPS, sin ocultar el retraso ampliando el indicador |
| El panel muestra revisión externa antigua | Revisar el último run programado y el paso real, actualizar la página y cotejar zona horaria. Un run omitido no actualiza la salud |
| Hay vencidas pendientes después de una ejecución | Cada ejecución procesa hasta 100. Revisar la siguiente y la evolución de la cantidad; si no baja o hay errores, registrar el caso sin modificar fechas ni stock |

Si abrís directamente la ruta del proceso en una pestaña y ves **No autorizado**, puede ser correcto: el navegador no envía el secreto. No pegues el secreto en la URL ni uses ese resultado para concluir que el workflow falla. La conexión autorizada se verifica en el paso de GitHub.

GitHub documenta posibles retrasos, ejecución desde la rama predeterminada y desactivación de horarios en repositorios públicos tras 60 días sin actividad. Consultá la [documentación oficial de horarios](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule). También revisá límites o avisos de uso de la cuenta si no aparecen nuevos runs.

## 9. Planilla de resultados

Completá estas referencias sin incluir claves, datos de clientes ni contenido de sus pedidos:

| Dato inicial | Valor observado |
| --- | --- |
| Fecha y hora de cierre del panel, Argentina | Pendiente |
| Última ejecución automática antes de cerrar | Pendiente |
| Vencidas pendientes al comenzar | Pendiente |

| Ejecución | Enlace al run de GitHub | Evento | Hora de finalización y zona | Paso ejecutado / resultado | Reservas liberadas |
| --- | --- | --- | --- | --- | --- |
| 1 | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente |
| 2 | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente |
| 3 | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente |

| Cierre | Valor observado |
| --- | --- |
| Hora de reapertura del panel, Argentina | Pendiente |
| Última ejecución automática al volver | Pendiente |
| Aviso que muestra Órbita | Pendiente |
| Vencidas pendientes al terminar | Pendiente |
| Resultado: aprobado / parcial | Pendiente |
| Incidencia o punto pendiente | Pendiente |

Para continuar en el chat, alcanza con informar el resultado, los tres enlaces de ejecución, si eran programadas o manuales y el aviso final del panel. No compartas secretos ni datos personales.
