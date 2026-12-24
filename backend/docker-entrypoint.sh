#!/bin/sh
set -e
. "$(dirname "$0")/docker-entrypoint.owner.sh"

as_owner npx prisma migrate deploy
as_owner node dist/prisma/provision-app-role.cli.js
node dist/sample-data/seed-review-account.cli.js || echo "Conta de teste não semeada; a API sobe sem ela." >&2

start_api node dist/main.js
