# Prompt de continuidad — Órbita

Actualizado el **2 de diciembre de 2026**. Copiar el bloque en Codex con la carpeta del repositorio abierta. No agregar secretos. En una sesión sin acceso a archivos, aclarar esa limitación y no afirmar ejecuciones.

```text
Continuá el proyecto Órbita como Senior Full-Stack Engineer sobre el repositorio existente. No recrees el proyecto. Usá la carpeta realmente abierta en esta PC; en la PC anterior era E:\2026\Ecommerce.

PRIMERO
1. Leé AGENTS.md, docs/ESTADO_ACTUAL.md, docs/CONTINUAR_EN_OTRA_PC.md, GUIA_CENTRAL.md, docs/VALIDACIONES.md y publicacion_vercel.md. El resumen del 2 de diciembre contiene las decisiones vigentes; las secciones históricas pueden estar reemplazadas.
2. Revisá git status, rama, remoto y últimos commits. Repo https://github.com/dev-all/orbita.git, trabajo actual en main. No fuerces cambios ni descartes trabajo local. Actualizá con fast-forward cuando el árbol esté limpio. Base funcional de este cierre: cae54e5; habrá un commit posterior de documentación. Consultá el HEAD real.
3. Usamos npm/package-lock.json. Node comprobado 24.20.0, npm 11.19.0; mínimo Node 22.12.0. Si falta node_modules, npm ci. Leé la documentación pertinente de node_modules/next/dist/docs/ antes de escribir código Next.js.
4. Verificá el entorno sin mostrar secretos. No sobrescribas .env.local. No ejecutes seeds, reset de base ni db push para retomar. Los productos son reales y el titular aceptó el catálogo para esta etapa.

STACK Y SERVICIOS
Next.js 16.4.6 App Router, React 19.3.1, TypeScript estricto, Tailwind CSS 4.3.5, Prisma 7.10.1, Neon/PostgreSQL, Clerk 7.10.7, Zustand, Zod y Cloudinary. Conservar el lockfile y overrides salvo diagnóstico concreto. Tienda https://shop-orbita.vercel.app. Google/Clerk ya funciona para administración y ADMIN_USER_IDS autoriza en servidor. Compra como invitado.

NEON Y ENTORNOS
Una rama de Neon llamada production se usó inicialmente para desarrollo por decisión del titular. Verificá el destino actual antes de escribir; no supongas que el nombre separa datos. Hay nueve migraciones versionadas. Consultá migrate status y aplicá migraciones pendientes solo después de revisarlas y confirmar el destino. No inventes credenciales, no las pegues en el chat ni en documentación, no desactives TLS ni permisos administrativos. Las imágenes están en Cloudinary; Git no transfiere .env.local ni sesiones/borradores del navegador.

DECISIONES ACTUALES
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
69 pruebas, TypeScript y ESLint aprobados. Persistencia aprobó en una segunda ejecución; un error inicial de Prisma no se reprodujo y se documentó sin atribuirle una causa no probada. Las pruebas retiraron sus registros temporales. Navegador local: avance a revisión con dirección escrita, sin elegir sugerencias incluso después de buscarlas, y con CP pendiente; escritorio/móvil sin desbordamiento ni errores de consola. No se confirmó un pedido real desde el navegador. No hay un build completo nuevo acreditado para los últimos ajustes: verificarlo antes de afirmar que compilación o despliegue aprobaron. No repetir scripts que escriben en base sin necesidad y sin comprobar que el destino es desarrollo.

PRÓXIMO MÓDULO RECOMENDADO
Cotización automática con API MiCorreo, primero en administración. En la revisión local anterior estaban sin configurar CORREO_API_USERNAME y CORREO_API_PASSWORD. Falta gestionar accesos QA/producción y customerId; no se contactó a Correo ni se afirmó tener acceso API por tener cuenta del portal. Verificar pesos/medidas y embalajes de pedidos mixtos; definir disponibilidad por origen. Implementar un adaptador del lado servidor para /rates, guardar tarifa/servicio/vencimiento/paquete/origen y recalcular ante cambios. Mantener cotización manual si falta CP, cobertura o el proveedor falla. No elegir automáticamente el origen más barato sin comprobar que puede despachar ese pedido. No inventar tarifas, vigencias ni credenciales; los mocks deben quedar identificados en pruebas.

FORMA DE TRABAJO
Actuá sobre lo autorizado, diagnosticá antes de corregir y mantené explicaciones para operadores/clientes sin jerga técnica en la interfaz. No publiques cambios o ejecutes cobros por suposición. Usá main mientras siga siendo la rama acordada y no crees otra por rutina. Preservá datos comerciales y trabajo ajeno. Respondé primero con un resumen breve de lo encontrado y el siguiente trabajo concreto; avanzá con verificaciones independientes y pedí solo información que falte realmente.
```
