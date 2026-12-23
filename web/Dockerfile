# syntax=docker/dockerfile:1
# Imagen de la app para un VPS (Dokploy o Docker Compose). Contexto de construcción: esta carpeta (web/).
FROM node:22-alpine AS base
RUN apk add --no-cache libc6-compat
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS builder
RUN npm install -g pnpm@11.10.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml prisma.config.ts ./
COPY prisma ./prisma
RUN pnpm install --frozen-lockfile
COPY . .
# Next incrusta las NEXT_PUBLIC_* al compilar: cambiar de dominio obliga a reconstruir.
ARG NEXT_PUBLIC_APP_URL=http://localhost:3000
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL
RUN pnpm exec prisma generate && pnpm build

# CLI de Prisma aparte: solo se usa para aplicar las migraciones al arrancar. Misma versión que package.json.
FROM base AS prisma-cli
WORKDIR /cli
RUN npm install --no-package-lock prisma@7.10.1 dotenv

FROM base AS runner
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=prisma-cli --chown=node:node /cli /cli
COPY --chown=node:node prisma /cli/prisma
COPY --chown=node:node prisma.config.ts /cli/prisma.config.ts
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s CMD wget -qO /dev/null http://127.0.0.1:3000/login || exit 1
# Si una migración falla, el contenedor no arranca: mejor eso que servir con la base de datos a medias.
CMD ["sh", "-c", "(cd /cli && node_modules/.bin/prisma migrate deploy) && exec node server.js"]
