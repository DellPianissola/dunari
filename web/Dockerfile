ARG NPM_VERSION=11.19.0

FROM node:22-alpine AS development
WORKDIR /workspace
ARG NPM_VERSION
ENV NPM_CONFIG_UPDATE_NOTIFIER=false
RUN npm install -g npm@${NPM_VERSION}

COPY package.json package-lock.json ./
COPY packages/contracts/package.json packages/contracts/
COPY packages/core/package.json packages/core/
COPY web/package.json web/
COPY mobile/package.json mobile/
RUN npm ci -w @dunari/web --include-workspace-root
RUN md5sum package-lock.json | cut -d' ' -f1 > node_modules/.lock-stamp

COPY . .

CMD ["sh", "/workspace/web/docker-entrypoint.dev.sh"]

FROM node:22-alpine AS build
WORKDIR /workspace
ARG NPM_VERSION
ENV NPM_CONFIG_UPDATE_NOTIFIER=false
RUN npm install -g npm@${NPM_VERSION}

COPY package.json package-lock.json ./
COPY packages/contracts/package.json packages/contracts/
COPY packages/core/package.json packages/core/
COPY web/package.json web/
COPY mobile/package.json mobile/
RUN npm ci -w @dunari/web --include-workspace-root

COPY . .
ARG LEGAL_CONTROLLER_NAME
ARG LEGAL_CONTACT_EMAIL
ARG WEB_PUBLIC_URL
RUN npm run build -w @dunari/web

FROM nginx:alpine AS production

COPY web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /workspace/web/dist/ /usr/share/nginx/html/

# 127.0.0.1: localhost resolves to ::1, where nginx does not listen.
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1
