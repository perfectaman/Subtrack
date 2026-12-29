# Contexte de construction : la racine du dépôt.
FROM node:24-bookworm-slim AS base
# OpenSSL est requis par le moteur de migrations de Prisma.
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

FROM base AS build
RUN npm ci --workspace @subtrack/api
COPY apps/api apps/api
RUN npm run db:generate && npm run build --workspace @subtrack/api

FROM base AS runtime
ENV NODE_ENV=production CHECKPOINT_DISABLE=1
# Prisma doit pouvoir écrire à côté de son moteur, même sans droits administrateur.
RUN npm ci --workspace @subtrack/api --omit=dev && npm cache clean --force \
  && chown -R node:node node_modules/@prisma
COPY apps/api/prisma apps/api/prisma
COPY apps/api/prisma.config.ts apps/api/
COPY --from=build /app/apps/api/dist apps/api/dist
WORKDIR /app/apps/api
USER node
EXPOSE 4000
# Applique les migrations en attente, puis laisse Node recevoir les signaux d'arrêt.
# Prisma est appelé sans npx, qui contacterait le registre npm à chaque démarrage.
CMD ["sh", "-c", "/app/node_modules/.bin/prisma migrate deploy && exec node dist/main.js"]
