# Guía para asistentes de IA

## Este proyecto

App web de registro de entrenamientos: Next.js 16 (App Router), React 19, TypeScript, Prisma 7 + PostgreSQL, Better Auth.
Es el port de `../index.html`, que sigue siendo la app original y **no debe modificarse** desde aquí.

Lee antes de cambiar nada:

- [README.md](README.md): índice, estructura de carpetas y comandos.
- [COMO-FUNCIONA.md](COMO-FUNCIONA.md): arquitectura, equivalencias con el código original, montaje en local, seguridad.
- [DESPLIEGUE.md](DESPLIEGUE.md): despliegue en Vercel + Neon y variables de entorno.
- [DESPLIEGUE-VPS.md](DESPLIEGUE-VPS.md): despliegue en un VPS con Docker Compose y Traefik.

## Reglas del código

- **Lógica de dominio** en `src/lib/gym/` como funciones puras, sin React ni acceso a BD. Si cambias una, añade o ajusta su test.
- **Toda escritura a la BD** pasa por `src/actions/gym.ts` → `src/lib/gym/repo.ts`. Las funciones de `repo.ts` reciben el `userId` de la sesión y filtran siempre por él; nunca aceptes un `userId` que venga del navegador.
- **Todo dato de entrada se limpia** con `limpiarRegistro`, `limpiarRutina`, `limpiarSesion`, `limpiarMedida`, `limpiarEjercicio` o un esquema Zod antes de guardarse.
- **Estado en cliente:** las pantallas leen y escriben mediante `useGym()` (`src/components/store.tsx`); no llaman a las acciones directamente y no mutan los objetos del estado.
- **Estilos:** `src/app/styles/app.css` es la hoja original y no se toca. Los cambios van en `src/app/styles/mejoras.css`, que se carga después. Un papel por color: morado = acción, verde = hecho o a favor, naranja = atención, rojo = destruye o en contra. Texto a 4,5:1 y controles táctiles de 44 px como mínimo.
- **Ejercicios:** se identifican con `claveEjercicio` / `mismoEjercicio` (`catalogo.ts`), nunca comparando nombres: «Lat Pulldown» y «Jalón al pecho» son el mismo. Los músculos salen de `musculosDe(cat, registro)`. El catálogo base está en código; la tabla `exercise` solo guarda las fichas que cambia cada usuario.
- **Análisis muscular:** se cuentan series efectivas (`efectivas.ts`), no volumen. RIR ≤ 3; sin RIR cuenta como efectiva y la pantalla dice cuántas son.
- **Plan** (`src/lib/gym/plan.ts`, tabla `plan`): un calendario «activo» como mucho por usuario y hasta 5 borradores. Activar vuelca el borrador solo en su intervalo y de hoy en adelante; lo pasado no se toca. No pasa por la cola sin conexión: cada cambio devuelve la lista del servidor.
- **MCP** (`src/app/api/mcp/route.ts`, `src/lib/mcp/servidor.ts`): el `userId` sale del acceso OAuth, nunca de los argumentos. Las herramientas leen o crean **borradores**; no añadas ninguna que active planes, borre o cambie entrenos sin que lo decida el dueño de la app. Cada petición comprueba en la BD que el permiso sigue vigente, porque el acceso firmado dura una hora.
- **OAuth** (`src/lib/auth.ts`): plugins `jwt`, `mcp` y `cimd` de Better Auth, en la misma versión que `better-auth`. El registro libre de aplicaciones está cerrado a propósito. Las tablas `oauth_*` y `jwks` las define la librería: al actualizarla, compara su esquema.
- **Deshacer:** `snapshot()` antes del cambio y `ofrecerDeshacer()` justo después; revierte solo esa diferencia.
- **Cada pantalla** es `src/app/(app)/<ruta>/page.tsx` (servidor, solo título) más `vista.tsx` (cliente).
- **Cambios de esquema:** edita `prisma/schema.prisma` y crea la migración con `pnpm db:migrate`; no uses `db push` contra una BD con datos.
- **Secretos:** nunca en el repo. Las variables nuevas se documentan en `.env.example`.
- Textos de interfaz, comentarios y nombres de dominio en español, como el original.

## Antes de dar un cambio por terminado

```bash
pnpm typecheck && pnpm test && pnpm build
```

`pnpm test` necesita la BD local arrancada (`pnpm db:up`).

## Qué falta y qué no está verificado

Estado a 23 de diciembre de 2026. Antes de dar algo de esta lista por resuelto, compruébalo; cuando lo resuelvas, quítalo de aquí.

### Sin verificar (está hecho, pero nadie lo ha visto funcionar)

| Qué | Qué se sabe | Cómo comprobarlo |
|---|---|---|
| Despliegue en Vercel + Neon | Nunca se ha desplegado. En local se probó la construcción (`pnpm run build:vercel`) y la app a través de PgBouncer en modo transacción | Seguir `DESPLIEGUE.md` y leer el registro de construcción entero |
| Conexión cifrada con Neon | El adaptador es `@prisma/adapter-pg` (`src/lib/prisma.ts`). Neon exige TLS; la cadena que da Neon ya lleva `sslmode=require` | Si falla la conexión, revisar que la cadena conserva ese parámetro. Alternativa documentada por Neon: `@prisma/adapter-neon` |
| Versión de pnpm en Vercel | `package.json` pide pnpm 11, pero Vercel elige por el archivo de bloqueo salvo que exista `ENABLE_EXPERIMENTAL_COREPACK=1` | Buscar en el registro de construcción la versión de pnpm usada. Con una anterior, `allowBuilds` de `pnpm-workspace.yaml` puede no aplicarse |
| `web/vercel.json` | Se asume que Vercel lo lee desde el Root Directory (`web`); su documentación no lo dice de forma explícita | Si no se ejecuta `prisma migrate deploy` al construir, poner `pnpm run build:vercel` como Build Command en el panel |
| `.vercelignore` | El de la raíz excluye `web/` para el despliegue estático; `web/.vercelignore` debería tener prioridad en el proyecto nuevo | Si el proyecto nuevo no encuentra archivos, este es el primer sospechoso |
| Móvil de verdad | Probado en un navegador emulando 390 px y pantalla táctil, en claro y oscuro. No se ha visto en un teléfono físico | Abrir en un iPhone y un Android; mirar teclado, barra inferior y pantalla encendida |
| Arranque en frío de Neon | La BD gratuita se suspende sin uso; la primera petición tardará más | Observar si algún guardado agota el tiempo tras un rato sin uso |
| Conexión desde Claude y ChatGPT | El recorrido OAuth y las herramientas se han probado en local con un cliente propio, y los documentos públicos de Claude Code y ChatGPT se aceptan. Ninguno de los dos se ha conectado a un servidor publicado | Con la app desplegada, añadir `https://<dominio>/api/mcp` como conector personalizado. Si falla, mirar si Cloudflare bloquea a Anthropic o a OpenAI |

### Sin hacer

- **Recuperar la contraseña por correo.** No hay servicio de envío. Better Auth lo admite con `emailAndPassword.sendResetPassword` en `src/lib/auth.ts`; faltan el proveedor de correo y las pantallas de «olvidé mi contraseña» y de restablecer. Hoy un olvido solo se arregla en la BD.
- **Verificar el correo al registrarse.** Mismo requisito (envío de correo). Mientras tanto, usar `SIGNUP_ALLOWED_EMAILS` o `DISABLE_SIGNUP`.
- **Inicio de sesión en las vistas previas de Vercel.** `BETTER_AUTH_URL` es fija, así que en una dirección de vista previa el login falla. Haría falta derivar la URL de `VERCEL_URL` y añadirla a `trustedOrigins`. Además las vistas previas usarían la BD de producción si tienen las variables.
- **Abrir la app sin conexión.** Con la app ya abierta, los cambios quedan en una cola en `localStorage` (`gymPendientes:<correo>`, `src/lib/gym/pendientes.ts`) y se reenvían solos. Pero no hay service worker: sin red no se puede abrir ni recargar.
- **Integración continua.** No hay flujo de CI. `pnpm typecheck && pnpm test && pnpm build` solo se ejecuta a mano.
- **Tests de interfaz.** Solo hay tests de la lógica de dominio y de la capa de datos; ninguno de pantallas ni de extremo a extremo.
- **Copias de seguridad automáticas.** Se depende del historial de Neon y de la exportación manual de cada usuario desde Herramientas.
- **Administración.** No hay panel ni roles: todas las cuentas son iguales y no se pueden gestionar usuarios desde la app.

### Limitaciones conocidas del diseño actual

- **Los tests de BD se saltan si no hay conexión.** `src/lib/gym/repo.test.ts` marca sus casos como «skipped» cuando no puede conectar, y la orden termina en verde. Mira que el resumen diga 0 saltados antes de fiarte.
- **Dos dispositivos a la vez.** El estado se carga al abrir la app y no se refresca solo. Cada registro del historial se guarda por separado, pero las rutinas y los ajustes se reescriben enteros: gana el último que guarda.
- **La fatiga es una estimación.** `estadoMuscular` hace decaer la carga de cada serie según `FATIGA_DIAS`; los umbrales son razonables, no están validados con datos.
- **Los registros se unen al catálogo por nombre o alias**, no con clave foránea, para que las copias de la app original se importen sin convertir nada.
- **Todo el historial viaja en cada carga completa.** `cargarEstado` lee todos los registros del usuario. Sirve para miles; con decenas de miles habría que paginar.
- **Las series van en una columna JSON** de `workout`, no en tabla propia. No se pueden consultar por serie en SQL sin desanidar.
- **El límite de intentos cuenta por dirección IP.** En Vercel la cabecera es fiable; detrás de otro proxy hay que configurar `advanced.ipAddress` en `src/lib/auth.ts`.
- **Estilos en línea permitidos en la CSP** (`style-src 'unsafe-inline'` en `src/proxy.ts`), porque React y Chart.js escriben atributos `style`. Los scripts sí exigen nonce.
- **Funciones del original que no se han portado:** sincronización con NAS, «Grabar en el archivo» de los vídeos, el recordatorio de copia de seguridad y la entrada de entrenamientos por `postMessage` (`ADD_TRAINING`).
- **Documentación de la raíz desfasada.** `../README.md` y las guías de la raíz describen la versión 2.0; `../server-express.js` y `../server-flask.py` no ofrecen la ruta `/api/sync` que usa `../index.html`. Nada de eso afecta a `web/`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
