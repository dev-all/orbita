# Continuar Órbita en otra computadora

Actualizado el **2 de diciembre de 2026**. Empezar por [ESTADO_ACTUAL.md](ESTADO_ACTUAL.md) y usar [PROMPT_CONTINUIDAD.md](PROMPT_CONTINUIDAD.md) para la nueva sesión. Esta guía reemplaza la preparación antigua de noviembre.

## 1. Preparar la PC

Instalar Git y una versión compatible de Node.js; se recomienda mantener Node 24 como en origen. Versiones comprobadas en la PC anterior: Node 24.20.0 y npm 11.19.0. `package.json` exige Node >=22.12.0. No actualizar todas las dependencias para retomar. Docker es opcional y PostgreSQL local no es necesario si se usa Neon.

```powershell
node --version
npm --version
git --version
```

## 2. Recuperar main

En una carpeta nueva, por ejemplo:

```powershell
New-Item -ItemType Directory -Force C:\proyectos | Out-Null
Set-Location C:\proyectos
git clone https://github.com/dev-all/orbita.git
Set-Location orbita
git switch main
git pull --ff-only origin main
git status --short --branch
git log -3 --oneline
```

Si ya existe una copia, abrirla y revisar primero `git status`. Si tiene cambios locales, conservarlos antes de cambiar de rama o actualizar. No usar `reset --hard`, limpiar archivos ni forzar el push para resolver una divergencia. No copiar `node_modules`, `.next` ni `.git` desde la otra PC.

## 3. Instalar y recuperar las variables

```powershell
npm ci
if (-not (Test-Path -LiteralPath .env.local)) {
  Copy-Item -LiteralPath .env.example -Destination .env.local
}
notepad .env.local
```

Completar los valores desde los paneles de los proveedores o transferir el archivo por un canal privado. No pegar claves en el chat ni subir `.env.local` a GitHub. No sobrescribir un archivo local que ya tenga valores correctos.

| Variable/grupo | Uso en desarrollo local |
| --- | --- |
| `CATALOG_SOURCE` | `database`, para acceder al catálogo existente |
| `APP_ENV` | `development` |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000`, o el puerto que imprima Next |
| `DATABASE_URL` | Conexión pooled de Neon al destino autorizado |
| `DIRECT_URL` | Conexión directa del mismo destino; mantener los parámetros TLS |
| `DATABASE_IPV4_ONLY` | Empezar con `false`; considerar `true` si se reproduce el problema local IPv4/IPv6 documentado |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Claves de la instancia prevista para localhost, normalmente Development; ambas de la misma instancia. No copiar las de Production por rutina |
| `ADMIN_USER_IDS` | Identificadores autorizados de esa misma instancia; no son emails |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Entorno de imágenes utilizado por el proyecto |
| `PUBLIC_CHECKOUT_ENABLED` | `true` si se va a probar la recepción local de solicitudes |
| `CHECKOUT_TRUST_PROXY` | `false` en acceso local directo; no copiar sin criterio el valor de Vercel |
| `SHIPPING_ORIGIN_POSTAL_CODE` | `1663`, referencia de San Miguel; el operador elige el origen del pedido |
| `STORE_RESERVATION_MINUTES` | `1440`, reserva inicial |
| `PAYMENT_RESERVATION_MINUTES` | `120`, después de confirmar el envío |
| `WHATSAPP_NUMBER` | Número comercial, si se usará el enlace de contacto |
| `CORREO_API_USERNAME`, `CORREO_API_PASSWORD` | Pendientes de acceso específico; no son necesarios para el flujo manual actual |
| Mercado Pago / `CRON_SECRET` | Completar solo para la integración o el programador que se configure y pruebe |

La rama de Neon llamada production se eligió inicialmente para desarrollo. **Verificar el destino actual antes de escribir:** el nombre de esa rama no separa entornos por sí solo. Una edición del catálogo/pedido es visible en cualquier PC que use la misma base. El código no se sincroniza a través de Neon.

En Vercel, la URL pública debe ser `https://shop-orbita.vercel.app`. El valor local no debe reemplazar el de Production. Un cambio de variables en Vercel requiere un nuevo despliegue.

## 4. Comprobar antes de iniciar

```powershell
npm run db:generate
npm run env:check
npm run db:check
npx prisma migrate status
npm run typecheck
npm run lint
npm test
```

`env:check` y `db:check` no imprimen secretos. Las migraciones versionadas son nueve en este corte. `migrate status` permite comprobar el estado del destino sin reinicializarlo. Si hay migraciones pendientes, revisar cuáles son y el entorno; solo entonces aplicar `npm run db:deploy` si corresponde.

No ejecutar seeds, `migrate reset` ni `db push` para cambiar de computadora. No recrear la base ni reemplazar productos, precios o existencias. Los cambios más recientes de checkout y domicilio no requieren migraciones nuevas.

Las últimas comprobaciones funcionales tienen 69 pruebas aprobadas, TypeScript/ESLint y persistencia aprobados; ver límites y resultados en [VALIDACIONES.md](VALIDACIONES.md). No ejecutar los scripts de persistencia por rutina en una base comercial: crean y eliminan registros temporales y requieren un destino de desarrollo comprobado.

## 5. Arrancar y revisar

```powershell
npm run dev
```

Abrir la URL Local indicada por Next.js. Si usa otro puerto, ajustar `NEXT_PUBLIC_SITE_URL` y reiniciar. Comprobar:

- `/`: catálogo y búsqueda.
- `/productos/mantel-gasa-algodon-horizon-negro`: ficha conocida; consultar disponibilidad actual, no asumir el stock de una captura anterior.
- `/checkout`: compra en tres pasos; requiere artículos en Mi compra.
- `/admin/ingresar` y `/admin`: Google/Clerk y administración autorizada.
- `/admin/pedidos`: revisión de solicitudes y confirmación manual de envío.

El checkout permite escribir el domicilio sin usar Georef. La ayuda está plegada; el código postal se puede dejar pendiente. El operador define despacho/modalidad y revisa CP/costo antes del pago. No hay cobro automático por enviar una solicitud.

Para revisar vencimientos en desarrollo, se puede usar una segunda terminal con `npm run orders:watch`, después de comprobar el destino y el proceso que ya lo atiende. Este comando libera reservas vencidas en esa base; no es una simulación. Apagar la PC detiene el proceso. El programador de producción debe verificarse por separado.

Para probar el build, detener el servidor local con Ctrl+C y ejecutar `npm run build`; no ejecutar build y dev simultáneamente. Los últimos ajustes no tienen un build completo nuevo acreditado en este cierre.

## 6. Retomar el desarrollo

Abrir la carpeta clonada en Codex. Pegar [PROMPT_CONTINUIDAD.md](PROMPT_CONTINUIDAD.md). Leer `AGENTS.md` y las guías pertinentes dentro de `node_modules/next/dist/docs/` antes de modificar Next.js.

Próximo módulo recomendado: cotización MiCorreo, inicialmente desde administración. Primero gestionar acceso QA/producción y `customerId`, verificar paquetes y establecer reglas de despacho. Se puede preparar el adaptador y sus pruebas sin claves, pero no presentar respuestas de prueba como tarifas reales.

Al terminar, revisar el diff, hacer commit de los archivos concretos y sincronizar `main` si sigue siendo el destino autorizado. No trabajar sobre las dos copias a la vez sin actualizar Git. Las variables locales, sesiones y borradores del navegador se recuperan por separado.
