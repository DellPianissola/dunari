#!/usr/bin/env bash
# Prints production secrets. It never writes .env: paste the lines yourself.
set -euo pipefail

secret() { openssl rand -hex 24; }

echo "POSTGRES_PASSWORD=$(secret)"
echo "APP_DB_PASSWORD=$(secret)"
