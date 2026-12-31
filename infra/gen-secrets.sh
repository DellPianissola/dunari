#!/usr/bin/env bash
set -euo pipefail

secret() { openssl rand -hex 24; }

echo "POSTGRES_PASSWORD=$(secret)"
echo "JWT_SECRET=$(secret)"
echo "APP_DB_PASSWORD=$(secret)"
echo "ASAAS_WEBHOOK_TOKEN=$(secret)"
