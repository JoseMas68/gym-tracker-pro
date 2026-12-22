# Gym Tracker PRO — app web (`web/`)

Port de la app de un solo archivo (`../index.html`) a una aplicación con cuentas de usuario y base de datos.

- **Next.js 16** (App Router) + React 19 + TypeScript
- **PostgreSQL** con **Prisma 7** (adaptador `pg`)
- **Better Auth** (correo y contraseña)
- Hoja de estilos original (`src/app/styles/app.css`) para conservar el aspecto; Tailwind 4 disponible como utilidades
- Vitest para la lógica de dominio

## Arrancar en local

```bash
cd web
cp .env.example .env      # y cambia BETTER_AUTH_SECRET
pnpm install
pnpm db:up                # Postgres en 127.0.0.1:5443 (docker)
pnpm db:push              # crea las tablas
pnpm dev                  # http://localhost:3100
```

Crea una cuenta en `/signup`. Para traer los datos de la versión anterior: en la app antigua,
Herramientas → «Exportar JSON»; en la nueva, Herramientas → «Importar copia JSON» → Fusionar.

## Estructura

| Ruta | Qué hay |
|---|---|
| `prisma/schema.prisma` | Tablas: usuarios y sesiones (Better Auth), `workout`, `routine`, `user_state` |
| `src/lib/gym/` | Lógica de dominio portada del original, sin dependencias de React (récords, progresión, fatiga, fusión de copias…) y sus tests |
| `src/actions/gym.ts` | Acciones de servidor: única vía de escritura a la BD, siempre filtradas por el usuario de la sesión |
| `src/components/store.tsx` | Estado en cliente; aplica cada cambio en pantalla y lo envía al servidor |
| `src/app/(app)/` | Pantallas: Inicio, Entrenamiento, Rutina, Progreso, Músculos, Historial, Herramientas, Cuenta |
| `src/app/(auth)/` | Login y registro |

## Comandos

```bash
pnpm test         # tests de la lógica de dominio
pnpm typecheck
pnpm build
pnpm db:studio    # explorar la BD
```

## Diferencias con la versión de un archivo

- Los datos viven en Postgres por usuario, no en `localStorage`. La pestaña «Nube» (sincronizar con un NAS) desaparece: la sustituye «Cuenta».
- Hace falta conexión para guardar. El entreno en curso guarda además una copia en el dispositivo y se recupera al volver.
- Los vídeos de técnica elegidos se guardan en la cuenta; ya no existe «Grabar en el archivo».
- `DISABLE_SIGNUP=true` cierra el registro de cuentas nuevas.
