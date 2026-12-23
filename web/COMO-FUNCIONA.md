# Gym Tracker PRO con cuentas y base de datos: qué hemos hecho y cómo se monta

Este documento explica el port de tu app (`index.html`) a una aplicación web con usuarios y base de datos. Está en la carpeta `web/` de la rama `port/next-app`.

**Tu `index.html` no se ha tocado.** Sigue funcionando igual y sigue desplegándose igual. Todo lo nuevo vive en `web/`; lo único añadido fuera es `.vercelignore`, para que tu despliegue estático no publique esa carpeta.

## 1. Por qué

La app de un archivo guarda todo en el `localStorage` del navegador. Eso tiene tres límites:

- Los datos viven en un solo navegador. Si cambias de móvil o borras los datos del sitio, se pierden.
- Para verlos en dos dispositivos hacía falta el servidor del NAS, que no estaba en el repo.
- No hay usuarios: no se puede compartir la app con otra persona sin mezclar datos.

La versión nueva guarda los datos en PostgreSQL, por usuario, y se entra con correo y contraseña. La app se ve y se usa igual que la tuya.

## 2. Qué se conserva de tu app

- **El aspecto de base.** Se usa tu hoja de estilos tal cual (`src/app/styles/app.css`), con el tema oscuro y el claro. Encima va `mejoras.css`, con cambios de contraste, tamaños táctiles y orden visual.
- **Las pantallas.** Inicio, Entrenamiento, Rutina, Progreso, Músculos, Historial, Más y Herramientas. Se añaden Cuerpo y Ejercicios.
- **La lógica.** Récords, 1RM estimado, pesos sugeridos, semana de descarga, estancamiento, unir ejercicios duplicados y fusión de copias son tu código pasado a TypeScript. El análisis muscular y la fatiga se han rehecho (ver «Qué cambia»).
- **El formato de datos.** Un registro sigue siendo `{ id, fecha, maquina, muscle, repMin, repMax, notas, sets }`, así que tus copias JSON se importan sin convertir nada.

## 3. Qué cambia

| Antes | Ahora |
|---|---|
| Datos en `localStorage` | Datos en PostgreSQL, por usuario |
| Sin cuentas | Registro e inicio de sesión con correo y contraseña |
| Pestaña «Nube» (sincronizar con NAS) | Pestaña «Cuenta»; la sincronización ya no hace falta |
| Funciona sin conexión | Hace falta conexión para abrirla; si se corta después, los cambios se guardan en el dispositivo y se envían solos |
| Series por músculo | Series **efectivas** (RIR 3 o menos): 1 para el músculo principal y ½ para cada secundario |
| Fatiga por días fijos | Fatiga según las series hechas y los días pasados, presentada como estimación |
| Lista de nombres de ejercicio | Catálogo con músculos secundarios, salto de peso y nombres equivalentes, editable por cada usuario |
| — | Peso corporal y medidas, y fuerza en relación con tu peso |
| — | «¿Estás progresando?»: cambio de fuerza por músculo en 28 días frente a los 28 anteriores |
| «Grabar en el archivo» para los vídeos | Los vídeos elegidos se guardan en la cuenta |
| Recordatorio de copia de seguridad | Eliminado; exportar a JSON y CSV sigue estando |

Sobre la conexión: todo cambio que no llegue al servidor queda en una cola en el dispositivo, aunque cierres la app. Arriba aparece «Sin enviar» hasta que se confirma.

### Plan mensual con tu asistente de IA

Es opcional. En **Cuenta → Asistente de IA** está la dirección (`https://<dominio>/api/mcp`) que se pega en el asistente; en Claude, en Conectores → Añadir conector personalizado; en ChatGPT, en chatgpt.com/plugins → + → servidor MCP personalizado. Al conectarlo entras con tu cuenta y ves qué permisos pide.

1. Le dices «quiero entrenar 4 días por semana, prepárame enero».
2. Consulta tus entrenos, tu fatiga, tus récords y tus rutinas, y envía una propuesta.
3. La propuesta aparece en **Plan** como borrador, con avisos si un músculo se queda corto, se pasa o no descansa.
4. Si te gusta, la activas. Inicio dirá «Hoy toca…» y el calendario marcará lo hecho y lo que falte.

El asistente no puede activar planes, cambiar ni borrar entrenos, ni tocar tu cuenta. Lo que consulta pasa por su proveedor. Se desconecta desde Cuenta y deja de tener acceso al momento.

## 4. Cómo está hecho

Tecnologías: **Next.js 16** (React 19, TypeScript), **PostgreSQL** con **Prisma 7**, **Better Auth** para las cuentas y **Vitest** para los tests.

El recorrido de un cambio, por ejemplo marcar una serie como hecha:

1. La pantalla llama al almacén de estado (`src/components/store.tsx`), que actualiza lo que ves al momento.
2. El almacén llama a una acción de servidor (`src/actions/gym.ts`).
3. La acción comprueba quién eres por tu sesión y llama a la capa de datos (`src/lib/gym/repo.ts`) con tu identificador.
4. La capa de datos valida lo recibido y lo escribe en PostgreSQL.

Al abrir la app ocurre lo contrario: el servidor lee todo tu estado de la BD y lo entrega a la pantalla.

### Dónde está cada parte de tu código

| En `index.html` | En `web/` |
|---|---|
| Utilidades, `limpiarRegistro`, récords, `mezclarRegistros` | `src/lib/gym/core.ts` |
| Rutinas, `planSeries`, `semanaActual`, entreno en curso | `src/lib/gym/rutinas.ts` |
| Recomendaciones, fatiga, silueta, duplicados | `src/lib/gym/analisis.ts` |
| Tabla `VIDEOS` | `src/lib/gym/videos.ts` |
| `toast`, `abrirModal`, `confirmar` | `src/components/ui.tsx` |
| Temporizador de descanso | `src/components/timer.tsx` |
| `htmlSerie` (fila de serie) | `src/components/series.tsx` |
| Gráficas (Chart.js) | `src/components/grafica.tsx` |
| Cada `<section class="page">` | `src/app/(app)/<pantalla>/vista.tsx` |
| `CATALOGO` y `GRUPOS` | `src/lib/gym/catalogo.ts` |
| Claves de `localStorage` | Tablas `workout`, `routine`, `user_state`, `exercise` y `body_measurement` (`prisma/schema.prisma`) |

Lo nuevo está en `efectivas.ts` (series efectivas y progreso), `medidas.ts` (peso y medidas) y `pendientes.ts` (cola sin conexión), en la misma carpeta.

Para añadir un ejercicio al catálogo de todos se toca `BLOQUES` en `catalogo.ts`, y opcionalmente su vídeo en `videos.ts`. Cada usuario puede añadir los suyos desde la pantalla Ejercicios.

## 5. Cómo montarlo en tu ordenador

### Qué hay que tener instalado

| Programa | Para qué | Dónde |
|---|---|---|
| **Node.js 22.12 o superior** | Ejecuta la app | https://nodejs.org (versión LTS) |
| **pnpm** | Instala las dependencias | `npm install -g pnpm` |
| **Docker Desktop** | Ejecuta PostgreSQL en tu ordenador | https://www.docker.com/products/docker-desktop |
| **Git** | Bajar la rama | Ya lo tienes |

Docker solo se usa para la base de datos: `pnpm db:up` arranca un PostgreSQL dentro de un contenedor, sin instalar nada más. Tiene que estar **abierto** antes de ejecutar ese comando; si no, falla con un error de conexión al «Docker daemon».

**Si no quieres instalar Docker**, usa una base de datos de Neon también en local: crea el proyecto en Neon (paso 1 de [DESPLIEGUE.md](DESPLIEGUE.md)), pon sus dos cadenas en `.env` como `DATABASE_URL` y `DATABASE_URL_UNPOOLED`, y sáltate `pnpm db:up`. Conviene que sea una BD distinta de la de producción.

### Pasos

```bash
git fetch
git checkout port/next-app
cd web

cp .env.example .env
```

Abre `.env` y cambia `BETTER_AUTH_SECRET` por un valor aleatorio. Lo genera este comando:

```bash
openssl rand -base64 32
```

Después:

```bash
pnpm install     # instala dependencias
pnpm db:up       # arranca PostgreSQL en Docker (puerto 5443)
pnpm db:migrate:deploy   # crea las tablas
pnpm dev         # arranca la app
```

Abre http://localhost:3100 y crea tu cuenta en «Créala».

En Windows, `cp` y `openssl` funcionan desde Git Bash. Desde PowerShell usa `copy .env.example .env`.

### Traer tus datos

1. En tu app actual: Herramientas → «Exportar JSON».
2. En la nueva: Herramientas → «Importar copia JSON» → elige el archivo → «Fusionar».

Fusionar no duplica: si importas dos veces la misma copia, la segunda no añade nada.

### Comandos útiles

```bash
pnpm test         # tests (necesitan la BD arrancada)
pnpm typecheck    # comprueba tipos
pnpm build        # compila para producción
pnpm db:studio    # ver las tablas en el navegador
```

## 6. Usuarios y seguridad

**Cuentas**

- Registro e inicio de sesión con correo y contraseña (mínimo 10 caracteres). Las contraseñas se guardan cifradas con hash, nunca en claro.
- En «Cuenta» se puede cambiar el nombre y la contraseña, ver los dispositivos con sesión abierta, cerrar una sesión concreta o todas las demás y eliminar la cuenta con todos sus datos.
- Cambiar la contraseña cierra la sesión en el resto de dispositivos.
- Eliminar la cuenta pide la contraseña y borra entrenamientos, medidas, ejercicios, rutinas y ajustes.

**Quién puede registrarse** (variables de `.env`)

- `SIGNUP_ALLOWED_EMAILS=tu@correo.com,otro@correo.com`: solo esos correos pueden crear cuenta.
- `DISABLE_SIGNUP=true`: nadie puede registrarse; solo entran las cuentas que ya existen.
- Con las dos vacías, cualquiera puede registrarse. Para publicarlo en internet conviene usar una de las dos.

**Protecciones**

- **Datos separados por usuario.** Toda lectura y escritura va filtrada por el usuario de la sesión, que el servidor obtiene de la cookie y nunca de lo que envía el navegador. Hay tests que comprueban que un usuario no puede leer, modificar ni borrar datos de otro.
- **Límite de intentos.** Cinco inicios de sesión por minuto y cinco registros por hora desde la misma dirección; después responde con un error hasta que pasa el tiempo. Los contadores están en la BD.
- **Validación en el servidor.** Todo lo que llega se limpia con las mismas funciones que usaba tu app (`limpiarRegistro`, `limpiarRutina`), y hay topes de tamaño.
- **Cabeceras del navegador.** Una política de contenido (CSP) que solo deja ejecutar el código de la propia app y solo permite incrustar vídeos de YouTube; además se impide cargar la app dentro de otra página.
- **Secreto obligatorio.** En producción la app no arranca si `BETTER_AUTH_SECRET` falta o es corto.
- **Secretos fuera del repo.** `.env` está en `.gitignore`; al repo solo sube `.env.example`.

## 7. Qué falta

La lista completa y detallada, pensada para un asistente de IA, está en [AGENTS.md](AGENTS.md#qué-falta-y-qué-no-está-verificado). En resumen:

- **Publicarlo.** No está desplegado todavía. Los pasos para hacerlo con Vercel y Neon están en [DESPLIEGUE.md](DESPLIEGUE.md).
- **Recuperar la contraseña por correo.** No existe todavía: requiere un servicio de envío de correo. Si alguien olvida la contraseña, hoy hay que cambiarla a mano en la BD.
- **Verificación del correo.** Al registrarse no se comprueba que el correo sea real. Con la lista blanca activada no es un problema.
- **Probar en un teléfono.** La vista móvil está probada en un navegador que lo simula, no en un teléfono físico.
- **Abrirla sin conexión.** Si la app ya está abierta no se pierde nada, pero sin red no se puede abrir.
