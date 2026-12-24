#!/bin/sh
set -e

sh /infra/ensure-deps.sh /app npm ci

npx prisma generate
. "$(dirname "$0")/docker-entrypoint.owner.sh"
as_owner npx prisma migrate deploy
as_owner npx ts-node src/prisma/provision-app-role.cli.ts
as_owner npx ts-node prisma/seed.ts

start_api npm run start:dev
