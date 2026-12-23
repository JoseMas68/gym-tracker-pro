# Gym Tracker PRO — app web (`web/`)

Port de la app de un solo archivo (`../index.html`) a una aplicación con cuentas de usuario y base de datos.
La app original de la raíz no se modifica.

## Documentación

| Documento | Contenido |
|---|---|
| [COMO-FUNCIONA.md](COMO-FUNCIONA.md) | Qué se ha hecho y por qué, qué cambia respecto al original, dónde está cada parte del código, cómo montarlo en local, usuarios y seguridad |
| [DESPLIEGUE.md](DESPLIEGUE.md) | Publicarlo en Vercel con una base de datos Neon: pasos, variables de entorno y solución de problemas |
| [DESPLIEGUE-VPS.md](DESPLIEGUE-VPS.md) | Publicarlo en un VPS propio con Docker: `Dockerfile` y `compose.vps.yml` |
| [AGENTS.md](AGENTS.md) | Para asistentes de IA: reglas del código, y lista de lo que falta y de lo que no está verificado |
| [.env.example](.env.example) | Todas las variables de entorno, comentadas |

## Stack

- **Next.js 16** (App Router) + React 19 + TypeScript
- **PostgreSQL** con **Prisma 7** (adaptador `pg`)
- **Better Auth** (correo y contraseña)
- Hoja de estilos original (`src/app/styles/app.css`) para conservar el aspecto; Tailwind 4 disponible como utilidades
- Vitest para la lógica de dominio

## Arrancar en local

```bash
# Requisitos: Node 22.12+, pnpm y Docker Desktop abierto (o una BD de Neon; ver COMO-FUNCIONA.md)
cd web
cp .env.example .env      # y cambia BETTER_AUTH_SECRET
pnpm install
pnpm db:up                # Postgres en 127.0.0.1:5443 (docker)
pnpm db:migrate:deploy    # crea las tablas
pnpm dev                  # http://localhost:3100
```

Crea una cuenta en `/signup`. Para traer los datos de la versión anterior: en la app antigua,
Herramientas → «Exportar JSON»; en la nueva, Herramientas → «Importar copia JSON» → Fusionar.

## Estructura

| Ruta | Qué hay |
|---|---|
| `prisma/migrations/` | Migraciones SQL; se aplican con `pnpm db:migrate:deploy` y en cada despliegue |
| `prisma/schema.prisma` | Tablas: usuarios y sesiones (Better Auth), `workout`, `routine`, `user_state`, `exercise`, `body_measurement` |
| `src/lib/gym/` | Lógica de dominio, sin dependencias de React (récords, progresión, catálogo, series efectivas, fatiga, medidas, cola sin conexión…) y sus tests |
| `src/actions/gym.ts` | Acciones de servidor: validan la sesión y delegan en la capa de datos |
| `src/lib/gym/repo.ts` | Capa de datos: todas las consultas filtradas por el usuario de la sesión |
| `src/lib/auth.ts`, `src/proxy.ts` | Cuentas, límite de intentos, lista blanca de registro y cabecera CSP |
| `src/components/store.tsx` | Estado en cliente; aplica cada cambio en pantalla y lo envía al servidor |
| `src/app/(app)/` | Pantallas: Inicio, Entrenamiento, Rutina, Progreso, Músculos, Cuerpo, Historial, Ejercicios, Herramientas, Cuenta |
| `src/app/styles/` | `app.css` (la hoja original, intacta) y `mejoras.css` (lo que cambia encima) |
| `src/app/(auth)/` | Login y registro |

## Comandos

```bash
pnpm test         # lógica de dominio + aislamiento entre usuarios (necesita la BD arrancada)
pnpm typecheck
pnpm build
pnpm db:studio    # explorar la BD
```

## Diferencias con la versión de un archivo

- Los datos viven en Postgres por usuario, no en `localStorage`. La pestaña «Nube» (sincronizar con un NAS) desaparece: la sustituye «Cuenta».
- Hace falta conexión para abrirla. Si se corta después, los cambios quedan en el dispositivo y se envían solos.
- El análisis muscular cuenta series efectivas (RIR ≤ 3) y no volumen, y la fatiga se pondera por series.
- Añade peso corporal y medidas, y un catálogo de ejercicios con músculos secundarios.
- Los vídeos de técnica elegidos se guardan en la cuenta; ya no existe «Grabar en el archivo».
- `DISABLE_SIGNUP=true` cierra el registro; `SIGNUP_ALLOWED_EMAILS` lo limita a una lista de correos.
