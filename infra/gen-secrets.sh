#!/usr/bin/env bash
set -euo pipefail

secret() { openssl rand -hex 24; }

echo "POSTGRES_PASSWORD=$(secret)"
echo "APP_DB_PASSWORD=$(secret)"
