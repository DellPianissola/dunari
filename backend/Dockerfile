ARG NPM_VERSION=11.19.0

FROM node:22-alpine AS development
ARG NPM_VERSION
ENV NPM_CONFIG_UPDATE_NOTIFIER=false
RUN npm install -g npm@${NPM_VERSION}
WORKDIR /app
COPY package*.json ./
RUN npm ci
RUN md5sum package-lock.json | cut -d' ' -f1 > node_modules/.lock-stamp
COPY . .
# Placeholder URL: generate needs no database.
RUN DATABASE_URL="postgresql://build:build@build:5432/build" npx prisma generate
CMD ["sh", "/app/docker-entrypoint.dev.sh"]

FROM development AS build
RUN npm run build && npm prune --omit=dev

FROM node:22-alpine AS production
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma/schema.prisma ./prisma/schema.prisma
COPY --from=build /app/prisma/migrations ./prisma/migrations
COPY --from=build /app/prisma.config.ts ./prisma.config.ts
COPY --from=build /app/src/prisma/database-url.ts ./src/prisma/database-url.ts
COPY package*.json ./
COPY docker-entrypoint.sh docker-entrypoint.owner.sh ./
USER node
CMD ["sh", "docker-entrypoint.sh"]
