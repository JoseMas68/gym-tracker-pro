# Desplegar Gym Tracker PRO en Vercel con una base de datos Neon

Guía paso a paso para publicar la app de `web/` en internet. Cuesta 0 € con los planes gratuitos de Neon y Vercel.

> **Estado:** la configuración está preparada y probada en local: el comando de construcción contra PostgreSQL, y la app y los tests
> a través de un agrupador de conexiones PgBouncer en modo transacción, que es lo que usa Neon en su cadena agrupada.
> El despliegue real en Vercel + Neon **todavía no se ha hecho**: la primera vez, revisa el registro de construcción con calma.

Tu app actual (`index.html` en la raíz) no se toca. Se crea un **segundo proyecto de Vercel** que apunta a la carpeta `web/` del mismo repo. El proyecto que ya tienes sigue publicando tu `index.html` como hasta ahora.

## Qué vas a crear

| Pieza | Para qué | Dónde |
|---|---|---|
| Base de datos PostgreSQL | Guarda usuarios, entrenamientos, rutinas y ajustes | Neon |
| Proyecto de Vercel nuevo | Ejecuta la app de `web/` | Vercel |
| 5 variables de entorno | Conectan la app con la BD y firman las sesiones | Vercel → Settings → Environment Variables |

## Paso 1. Crear la base de datos en Neon

1. Entra en https://neon.com y crea una cuenta.
2. Crea un proyecto. Elige una región europea (por ejemplo Frankfurt) y la versión de PostgreSQL que venga por defecto.
3. En el panel del proyecto pulsa **Connect**. Neon te da dos cadenas de conexión; copia las dos:

| Cadena | Cómo reconocerla | Variable |
|---|---|---|
| Agrupada (*pooled*) | El servidor lleva `-pooler` en el nombre | `DATABASE_URL` |
| Directa (*direct*) | El servidor no lleva `-pooler` | `DATABASE_URL_UNPOOLED` |

La app usa la agrupada para funcionar y la directa solo para crear las tablas.

Las dos cadenas contienen la contraseña de la BD: no las pegues en el repo, en un issue ni en un chat.

## Paso 2. Generar el secreto de sesiones

En una terminal:

```bash
openssl rand -base64 32
```

Guarda el resultado; será `BETTER_AUTH_SECRET`. Usa un valor distinto del que tengas en local.

## Paso 3. Crear el proyecto en Vercel

1. En https://vercel.com → **Add New… → Project** e importa el repo `gym-tracker-pro`. Si te avisa de que ya hay un proyecto con ese repo, continúa: se pueden tener dos proyectos del mismo repo.
2. Ponle un nombre distinto del actual, por ejemplo `gym-tracker-app`.
3. **Root Directory:** pulsa *Edit* y elige `web`. Es el ajuste más importante.
4. **Framework Preset:** Next.js (lo detecta solo).
5. No cambies los comandos de instalación ni de construcción: ya vienen definidos en `web/vercel.json`.
6. Antes de pulsar *Deploy*, despliega **Environment Variables** y añade las del paso 4.

## Paso 4. Variables de entorno

| Variable | Valor |
|---|---|
| `DATABASE_URL` | La cadena **agrupada** de Neon |
| `DATABASE_URL_UNPOOLED` | La cadena **directa** de Neon |
| `BETTER_AUTH_SECRET` | El secreto del paso 2 |
| `BETTER_AUTH_URL` | La dirección pública de la app, por ejemplo `https://gym-tracker-app.vercel.app` |
| `NEXT_PUBLIC_APP_URL` | La misma dirección |
| `SIGNUP_ALLOWED_EMAILS` | Los correos que pueden registrarse, separados por comas |
| `ENABLE_EXPERIMENTAL_COREPACK` | `1` |

Notas:

- **`BETTER_AUTH_URL`** tiene que coincidir exactamente con la dirección que abres en el navegador (con `https://` y sin barra final). Si no coincide, el inicio de sesión falla. Si todavía no sabes la dirección, despliega una vez, mira cuál te asigna Vercel, corrige la variable y vuelve a desplegar.
- **`SIGNUP_ALLOWED_EMAILS`** es opcional pero recomendable: sin ella, cualquiera que encuentre la dirección puede crear una cuenta. Otra opción es registrar vuestras cuentas y después poner `DISABLE_SIGNUP=true`.
- **`ENABLE_EXPERIMENTAL_COREPACK=1`** hace que Vercel use la versión de pnpm que indica `package.json` (pnpm 11). Sin ella puede elegir una versión anterior, que no lee igual `pnpm-workspace.yaml`.
- Márcalas al menos para el entorno **Production**.

Alternativa a copiar las cadenas a mano: la integración de Neon en Vercel (*Storage → Neon*) crea `DATABASE_URL` y `DATABASE_URL_UNPOOLED` sola. El resto de variables hay que ponerlas igualmente.

## Paso 5. Desplegar

Pulsa **Deploy**. Durante la construcción Vercel ejecuta:

```bash
pnpm install --frozen-lockfile      # instala y genera el cliente de Prisma
prisma migrate deploy               # crea o actualiza las tablas en Neon
next build                          # compila la app
```

No hay que crear las tablas a mano: las crea la migración de `prisma/migrations/`.

## Paso 6. Comprobar

1. Abre la dirección del proyecto. Debe llevarte a `/login`.
2. Crea tu cuenta en «Créala» (con un correo de la lista blanca, si la has puesto).
3. Registra un ejercicio suelto, recarga la página y comprueba que sigue ahí.
4. En Neon → **Tables** deberías ver `user`, `workout`, `routine`, `user_state` y las demás.
5. Para traer tus datos: en tu app actual, Herramientas → «Exportar JSON»; en la nueva, Herramientas → «Importar copia JSON» → «Fusionar».

## Si algo falla

| Síntoma | Causa probable | Arreglo |
|---|---|---|
| La construcción falla en `prisma migrate deploy` con un error de conexión | `DATABASE_URL_UNPOOLED` vacía o mal copiada | Revisa la variable y vuelve a desplegar |
| La construcción no encuentra `package.json` o no detecta Next.js | Root Directory no es `web` | Settings → General → Root Directory → `web` |
| Error de pnpm o de scripts de instalación ignorados | Vercel usa una versión antigua de pnpm | Comprueba `ENABLE_EXPERIMENTAL_COREPACK=1` |
| La app abre pero al entrar da error 500 | `BETTER_AUTH_SECRET` falta o tiene menos de 32 caracteres | Genera uno nuevo (paso 2) |
| El login responde 403 o no mantiene la sesión | `BETTER_AUTH_URL` no coincide con la dirección real | Corrígela y vuelve a desplegar |
| «Este correo no está autorizado…» | El correo no está en `SIGNUP_ALLOWED_EMAILS` | Añádelo y vuelve a desplegar |
| «Demasiados intentos» | Límite de 5 inicios de sesión por minuto | Espera un minuto |
| La primera petición tarda unos segundos | Neon suspende la BD gratuita cuando no se usa | Es normal; las siguientes son rápidas |

Cambiar una variable de entorno no afecta a lo ya desplegado: hay que volver a desplegar (Deployments → ⋯ → Redeploy).

## Actualizaciones posteriores

- Cada `git push` a la rama de producción despliega solo.
- Si un cambio modifica `prisma/schema.prisma`, hay que crear la migración en local con `pnpm db:migrate` y subir la carpeta nueva de `prisma/migrations/`. El despliegue la aplicará.
- Las **vistas previas** de Vercel (una por rama o PR) tienen otra dirección, así que en ellas el inicio de sesión no funciona con esta configuración. Además usarían la misma BD que producción: si no las necesitas, no pongas las variables en el entorno *Preview*.

## Seguridad en producción

- No subas nunca `.env` al repo; las claves viven solo en Vercel y en tu ordenador.
- Si una cadena de conexión o el secreto se filtran: en Neon, restablece la contraseña del rol; en Vercel, cambia la variable y vuelve a desplegar. Cambiar `BETTER_AUTH_SECRET` cierra todas las sesiones.
- Neon guarda un historial de la BD que permite restaurarla a un momento anterior; además, cada usuario puede exportar su copia desde Herramientas.
- El límite de intentos cuenta por dirección IP, que en Vercel llega en una cabecera que el cliente no puede falsificar.
