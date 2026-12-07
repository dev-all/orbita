# Prompt de continuidad — Órbita

Actualizado el **7 de diciembre de 2026**. Copiar el bloque en Codex con la carpeta del repositorio abierta. No agregar secretos. En una sesión sin acceso a archivos, aclarar esa limitación y no afirmar ejecuciones.

```text
Continuá el proyecto Órbita como Senior Full-Stack Engineer sobre el repositorio existente. No recrees el proyecto. Usá la carpeta realmente abierta en esta PC; en la PC anterior era E:\2026\Ecommerce.

PRIMERO
1. Leé AGENTS.md, docs/ESTADO_ACTUAL.md, docs/INTEGRACION_CORREO.md, docs/CONTINUAR_EN_OTRA_PC.md, GUIA_CENTRAL.md, docs/VALIDACIONES.md y publicacion_vercel.md. Los resúmenes actualizados contienen las decisiones vigentes; las secciones históricas pueden estar reemplazadas.
2. Revisá git status, rama, remoto y últimos commits. Repo https://github.com/dev-all/orbita.git, trabajo actual en main. No fuerces cambios ni descartes trabajo local. Actualizá con fast-forward cuando el árbol esté limpio. Base anterior a la carga automática de paquetes: 27fc53a. Consultá el HEAD real y los cambios locales.
3. Usamos npm/package-lock.json. Node comprobado 24.20.0, npm 11.19.0; mínimo Node 22.12.0. Si falta node_modules, npm ci. Leé la documentación pertinente de node_modules/next/dist/docs/ antes de escribir código Next.js.
4. Verificá el entorno sin mostrar secretos. No sobrescribas .env.local. No ejecutes seeds, reset de base ni db push para retomar. Los productos son reales y el titular aceptó el catálogo para esta etapa.

STACK Y SERVICIOS
Next.js 16.4.6 App Router, React 19.3.1, TypeScript estricto, Tailwind CSS 4.3.5, Prisma 7.10.1, Neon/PostgreSQL, Clerk 7.10.7, Zustand, Zod y Cloudinary. Conservar el lockfile y overrides salvo diagnóstico concreto. Tienda https://shop-orbita.vercel.app. Google/Clerk ya funciona para administración y ADMIN_USER_IDS autoriza en servidor. Compra como invitado.

NEON Y ENTORNOS
Una rama de Neon llamada production se usó inicialmente para desarrollo por decisión del titular. Verificá el destino actual antes de escribir; no supongas que el nombre separa datos. Hay nueve migraciones versionadas. Consultá migrate status y aplicá migraciones pendientes solo después de revisarlas y confirmar el destino. No inventes credenciales, no las pegues en el chat ni en documentación, no desactives TLS ni permisos administrativos. Las imágenes están en Cloudinary; Git no transfiere .env.local ni sesiones/borradores del navegador.

DECISIONES ACTUALES
- Una línea con cantidad 1 precarga el bulto desde Paquete para envío del producto. Los pedidos nuevos capturan su copia privada; los anteriores usan el catálogo actual. Respetar preparaciones ya guardadas. Actualizar desde el producto consulta los datos recientes; editar pesos/lados cambia a armado manual. No inventar medidas para varias unidades. La procedencia se valida en servidor; copiar un paquete conserva importe, stock y vencimiento. Los avisos del límite MiCorreo (25 kg, 150 cm/lado) se muestran incluso sin claves, pero no implican aceptación del proveedor ni cambian dimensiones automáticamente.
- Bazar en Argentina, marca/paleta actual de Órbita aceptada; ferretería y tecnología posteriores. Sin local abierto al público.
- El comprador paga el envío y solo indica dónde recibe su compra. No elige origen ni local/nacional.
- El operador define despacho desde San Miguel (1663/B1663) o CABA (1104/C1104, Av. Antártida Argentina 1100). Son puntos de despacho, no retiros públicos de Órbita.
- Checkout aceptado para esta etapa: Tus datos, Entrega, Revisar y confirmar; campos conservados al volver; menú de categorías oculto; encabezado compacto; aviso de reserva al final.
- Dirección sugerida es un desplegable opcional debajo de calle/altura. Se puede avanzar con dirección escrita sin consultar Georef, aplicar sugerencias ni pedir revisión manual. CUSTOMER_ENTERED distingue dirección escrita de sugerencia aplicada. No reintroduzcas el bloqueo eliminado.
- CP puede quedar pendiente por elección explícita. Al confirmar envío, el operador completa/corrige el CP y confirma su revisión, origen, modalidad e importe. Georef no calcula ni certifica CPA.
- Reserva inicial 1440 minutos; luego de confirmar envío, 120. El servidor controla stock, precios, versiones e idempotencia. El comprobante público excluye contacto, DNI y domicilio. El registro manual de un pago no mueve dinero.
- Mercado Pago automático no está implementado; su webhook devuelve 503 deliberadamente. No hay tarifas reales de MiCorreo conectadas ni comunicaciones transaccionales automáticas.
- orders:watch existe para desarrollo/VPS, pero se detiene al apagar la PC. No asumas que hay un programador externo activo en producción.

VALIDACIÓN AL CIERRE
Al 7/12: 93 pruebas aprobadas, TypeScript, ESLint y build/standalone correctos. Se consultó el pedido de una unidad del SKU MANT.GASA250.NEGRO solo en lectura: sin preparación guardada y con paquete de catálogo 500 g, alto 5, ancho 140, largo 200 cm. No se corrigieron medidas reales por suposición ni se guardaron cambios en ese pedido. Se amplió test:store:db con escenarios de copia de paquete y procedencia, pero esa ampliación no se ejecutó contra la base compartida del negocio. Revisar el destino aislado antes de hacerlo. Las pruebas de formulario nuevas verifican renderizado, no interacción de navegador autenticado.

HTTP standalone: el timeout administrativo quedó diagnosticado. El binding 127.0.0.1 del servidor de prueba no coincidía con la reescritura localhost de NextURL/Clerk y generaba reentrada. Usar localhost de forma consistente: npm run test:admin:http inicia su propio standalone, comprueba ingreso y pedidos restringidos 200, redirecciones de verificación y vuelta anónima a Clerk, y detiene el proceso. Aprobó sin cambiar permisos, claves ni datos comerciales. No se ingresó con Google ni se da por validado visualmente el formulario nuevo. El corte inicial del catálogo es otro antecedente: salud, checkout y portada después respondieron 200, y no se determinó su causa inicial.

Al 5/12: 81 pruebas aprobadas; tras el último ajuste se repitieron las 12 de envíos, aprobadas. TypeScript, ESLint, build final/standalone, emulación sin claves y persistencia con fixtures propios aprobaron. Se comprobó que PACK no cambia importes, stock o plazo, no se duplica y conserva privacidad; los fixtures se retiraron. No hubo pruebas reales con Correo ni etiquetas/cobros. El formulario nuevo no se recorrió en navegador con sesión administradora. Los recorridos de checkout escritorio/móvil del 2/12 son antecedentes, no pruebas visuales de este módulo. No repetir scripts que escriben en base sin necesidad y sin comprobar el destino. Los cambios de esta etapa son locales hasta verificar su publicación en Git y Vercel.

PRÓXIMO MÓDULO RECOMENDADO
El titular ya solicitó acceso a Correo; las claves siguen pendientes. Se implementó PACK/Preparar envío con origen, CP revisado y bultos medidos, sin cambiar importes, stock o vencimiento. Hay adaptador MiCorreo token/rates, acción administrativa de consulta y npm run shipping:emulate sin red ni base. QA queda limitado a pedidos de prueba y APP_ENV=development; nunca se usan sus tarifas en pedidos reales. La consulta inicial admite un bulto; varios mantienen cotización manual. PAQ.AR v2 usa API-Key/acuerdo y su manual solo procesa el primer parcel: no confundir sus credenciales ni inventar hosts. Leer docs/INTEGRACION_CORREO.md antes de continuar. Falta homologar con claves auténticas, guardar servicio/evidencia de tarifa y aplicar importes vigentes ligados a origen/destino/paquete. El operador sigue acordando y confirmando el costo manualmente. Hasta recibir claves se puede verificar el programador de reservas y backup/restauración. No elegir automáticamente el origen más barato sin comprobar disponibilidad; no crear envíos o cobros por suposición.

FORMA DE TRABAJO
Actuá sobre lo autorizado, diagnosticá antes de corregir y mantené explicaciones para operadores/clientes sin jerga técnica en la interfaz. No publiques cambios o ejecutes cobros por suposición. Usá main mientras siga siendo la rama acordada y no crees otra por rutina. Preservá datos comerciales y trabajo ajeno. Respondé primero con un resumen breve de lo encontrado y el siguiente trabajo concreto; avanzá con verificaciones independientes y pedí solo información que falte realmente.
```
