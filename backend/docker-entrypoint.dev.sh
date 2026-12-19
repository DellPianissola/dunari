#!/bin/sh
set -e

# infra/ arrives by bind mount: this image's build context is ./backend.
sh /infra/ensure-deps.sh /app npm ci

npx prisma generate
. "$(dirname "$0")/docker-entrypoint.owner.sh"
as_owner npx prisma migrate deploy
as_owner npx ts-node src/prisma/provision-app-role.cli.ts

start_api npm run start:dev
