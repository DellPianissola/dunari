#!/usr/bin/env bash
# Usage: ./start.sh (dev) | ./start.sh prod
set -euo pipefail

cd "$(dirname "$0")"

if [ ! -f .env ]; then
  echo "No .env found — creating one from .env.example (review the secrets!)"
  cp .env.example .env
fi

set -a
# shellcheck disable=SC1091
. ./.env
set +a

if git rev-parse --git-dir >/dev/null 2>&1; then
  git config core.hooksPath .githooks
fi

MODE="${1:-dev}"
MIN_JWT_SECRET_LENGTH=32

if [ "$MODE" = "prod" ]; then
  placeholders=$(grep -nE "^(POSTGRES_PASSWORD|JWT_SECRET)=.*change-me" .env || true)
  if [ -n "$placeholders" ]; then
    echo "Refusing to start prod: .env still has example secrets." >&2
    echo "$placeholders" >&2
    echo >&2
    echo "Generate real ones with: ./infra/gen-secrets.sh" >&2
    exit 1
  fi

  jwt_secret="${JWT_SECRET:-}"
  if [ "${#jwt_secret}" -lt "$MIN_JWT_SECRET_LENGTH" ]; then
    echo "Refusing to start prod: JWT_SECRET has fewer than $MIN_JWT_SECRET_LENGTH characters." >&2
    echo "Generate a real one with: ./infra/gen-secrets.sh" >&2
    exit 1
  fi

  if [ "${APP_DB_USER:-}" = "${POSTGRES_USER:-}" ]; then
    echo "Refusing to start prod: APP_DB_USER is the database owner; the API needs its own user." >&2
    exit 1
  fi

  example=$(grep -E "^APP_DB_PASSWORD=" .env.example | cut -d= -f2-)
  if [ -z "${APP_DB_PASSWORD:-}" ] || [ "${APP_DB_PASSWORD}" = "$example" ]; then
    echo "Refusing to start prod: APP_DB_PASSWORD is missing or still has the dev value." >&2
    echo "Generate a real one with: ./infra/gen-secrets.sh" >&2
    exit 1
  fi

  case "${WEB_PUBLIC_URL:-}" in
    https://localhost* | https://127.0.0.1* | https://\[::1\]*) web_url_ok=no ;;
    https://?*) web_url_ok=yes ;;
    *) web_url_ok=no ;;
  esac
  if [ "$web_url_ok" = no ]; then
    echo "Refusing to start prod: WEB_PUBLIC_URL=${WEB_PUBLIC_URL:-} is not the public https address the e-mail links open." >&2
    exit 1
  fi

  for binding in "API_BIND=${API_BIND:-127.0.0.1:3101}" "WEB_BIND=${WEB_BIND:-127.0.0.1:8181}"; do
    case "${binding#*=}" in
      127.0.0.1:* | localhost:*) ;;
      *)
        echo "Refusing to start prod: $binding exposes the container outside the proxy." >&2
        exit 1
        ;;
    esac
  done

  if [ "${TRUST_PROXY_HOPS:-0}" -lt 1 ]; then
    echo "Refusing to start prod: TRUST_PROXY_HOPS=${TRUST_PROXY_HOPS:-0}." >&2
    echo "Behind a proxy this must be 1, or the rate limiter throttles every user as one." >&2
    exit 1
  fi

  require() {
    local reason="$1" name
    shift
    for name in "$@"; do
      if [ -z "${!name:-}" ]; then
        echo "Refusing to start prod: $name is empty. $reason" >&2
        exit 1
      fi
    done
  }

  if [ -n "${ASAAS_API_KEY:-}" ]; then
    require "Without it no payment notice is accepted and nobody gets the plan they paid for." ASAAS_WEBHOOK_TOKEN
  fi

  if [ "${MAIL_TRANSPORT:-}" != smtp ]; then
    echo "Refusing to start prod: MAIL_TRANSPORT=${MAIL_TRANSPORT:-} sends no e-mail; use smtp." >&2
    exit 1
  fi
  require "Account e-mails go out by SMTP." MAIL_FROM SMTP_HOST SMTP_USER SMTP_PASSWORD
  case "$MAIL_FROM" in
    *@example.com*)
      echo "Refusing to start prod: MAIL_FROM still has the example address." >&2
      exit 1
      ;;
  esac
  require "The legal pages name who answers for the data." LEGAL_CONTROLLER_NAME LEGAL_CONTACT_EMAIL

  if [ "${BACKUP_DISABLED:-no}" = yes ]; then
    echo "WARNING: BACKUP_DISABLED=yes. Losing this machine loses every account." >&2
  else
    require "See docs/runbooks/backup.md." BACKUP_AGE_RECIPIENT BACKUP_HEARTBEAT_URL \
      BACKUP_S3_ENDPOINT BACKUP_S3_BUCKET BACKUP_S3_ACCESS_KEY_ID BACKUP_S3_SECRET_ACCESS_KEY
    if ! [[ "${BACKUP_HOUR_UTC:-6}" =~ ^([01]?[0-9]|2[0-3])$ ]]; then
      echo "Refusing to start prod: BACKUP_HOUR_UTC=$BACKUP_HOUR_UTC is not an hour from 0 to 23." >&2
      exit 1
    fi
    export COMPOSE_PROFILES=backup
  fi

  docker compose -f compose.yaml -f compose.prod.yaml up -d --build --remove-orphans

  echo "Waiting for the API to report healthy..."
  api_health() { docker inspect -f '{{.State.Health.Status}}' dunari-api 2>/dev/null || echo missing; }
  for _ in $(seq 1 60); do
    [ "$(api_health)" = healthy ] && break
    sleep 5
  done
  if [ "$(api_health)" != healthy ]; then
    echo "The API did not become healthy within 5 minutes (status: $(api_health))." >&2
    docker logs --tail 50 dunari-api >&2 || true
    exit 1
  fi

  review=$(docker logs dunari-api 2>&1 | grep -F '[review-account]' | tail -n 1 || true)
  case "$review" in
    *' created' | *' unchanged' | *' password-changed' | *' closed') echo "$review" ;;
    *) echo "WARNING: the store review account is not ready. ${review:-docker logs dunari-api says nothing about it.}" >&2 ;;
  esac

  echo
  echo "Up and running (prod)."
  echo "API: ${API_BIND:-127.0.0.1:3101} · Web: ${WEB_BIND:-127.0.0.1:8181}"
  echo "TLS: none here — the host proxy forwards /api/* to the API and the rest to the web."
else
  docker compose up -d --build --remove-orphans

  echo
  echo "Up and running (dev)."
  echo "API: http://localhost:${API_PORT:-3100} · Web: http://localhost:${WEB_PORT:-5273}"
fi
