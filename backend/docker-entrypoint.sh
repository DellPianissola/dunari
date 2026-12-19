#!/bin/sh
set -e
. "$(dirname "$0")/docker-entrypoint.owner.sh"

as_owner npx prisma migrate deploy
as_owner node dist/prisma/provision-app-role.cli.js

start_api node dist/main.js
