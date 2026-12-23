# Desplegar Gym Tracker PRO en un VPS con Docker

Alternativa a [Vercel + Neon](DESPLIEGUE.md): la app y su PostgreSQL en tu propio servidor.

Requisitos: Docker con Compose y un Traefik que escuche en 80/443 y use la red `dokploy-network` (el que instala Dokploy), con el resolutor de certificados `letsencrypt` y el middleware `redirect-to-https`. El dominio tiene que apuntar al VPS.

| Archivo | Qué hace |
|---|---|
| `Dockerfile` | Construye la app. Al arrancar aplica las migraciones y después levanta el servidor en el puerto 3000 |
| `compose.vps.yml` | Une la app con su base de datos, que no se expone fuera, y registra el dominio en Traefik |

## Instalar

1. Copia el contenido de `web/` al servidor, por ejemplo a `/opt/gym-tracker`, sin `node_modules`, `.next` ni `.env`.
2. En esa carpeta crea `.env.vps` con permisos `600`. No lo subas al repo:

```bash
DOMINIO=entreno.ejemplo.es
POSTGRES_PASSWORD=        # openssl rand -hex 24 (solo letras y números)
BETTER_AUTH_SECRET=       # openssl rand -hex 32
SIGNUP_ALLOWED_EMAILS=    # correos que pueden registrarse, separados por comas
DISABLE_SIGNUP=false      # true = nadie puede registrarse
```

3. Construye y arranca:

```bash
docker compose -f compose.vps.yml --env-file .env.vps up -d --build
```

Con las dos últimas variables vacías o en `false`, cualquiera que encuentre la dirección puede crear una cuenta.

## Día a día

- **Actualizar:** copia los archivos nuevos y repite el paso 3. Cambiar `DOMINIO` también obliga a reconstruir.
- **Cambiar quién se registra:** edita `.env.vps` y repite el paso 3 sin `--build`.
- **Registro:** `docker compose -f compose.vps.yml --env-file .env.vps logs -f app`
- **Copia de seguridad:** `docker compose -f compose.vps.yml --env-file .env.vps exec -T db pg_dump -U gym gymtracker | gzip > copia.sql.gz`. No hay ninguna programada.
- **Quitarla:** el mismo comando con `down` conserva los datos. Con `down -v` **se borra la base de datos**.

Si tu DNS tiene un comodín (`*.ejemplo.es`) que ya llega al servidor, no hace falta crear otro registro: la ruta propia de este dominio tiene prioridad sobre un comodín de Traefik con `priority: 1`.
