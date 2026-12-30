#!/usr/bin/env bash
set -euo pipefail

root=$(cd "$(dirname "$0")/../.." && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

mkdir "$work/bin"
cp "$root/start.sh" "$root/.env.example" "$work/"
cat >"$work/bin/docker" <<'STUB'
#!/usr/bin/env bash
case "$1" in
  inspect) echo healthy ;;
  logs) cat "$(dirname "$0")/api.log" ;;
  *) echo "docker $* profiles=${COMPOSE_PROFILES:-}" ;;
esac
STUB
chmod +x "$work/bin/docker"

long=0123456789012345678901234567890123456789
complete() {
  cat "$root/.env.example"
  cat <<ENV
JWT_SECRET=$long
POSTGRES_PASSWORD=real
APP_DB_PASSWORD=real
WEB_PUBLIC_URL=https://dunari.test
TRUST_PROXY_HOPS=1
MAIL_TRANSPORT=smtp
MAIL_FROM="Dunari <nao-responda@dunari.test>"
SMTP_HOST=smtp.dunari.test
SMTP_USER=dunari
SMTP_PASSWORD=real
LEGAL_CONTROLLER_NAME="Casa Atreides"
LEGAL_CONTACT_EMAIL=privacidade@dunari.test
BACKUP_AGE_RECIPIENT=age1test
BACKUP_HEARTBEAT_URL=https://heartbeat.test
BACKUP_S3_ENDPOINT=https://s3.test
BACKUP_S3_BUCKET=dunari
BACKUP_S3_ACCESS_KEY_ID=id
BACKUP_S3_SECRET_ACCESS_KEY=real
ENV
}
start() {
  complete | grep -vE '^(POSTGRES_PASSWORD|JWT_SECRET)=change-me' >"$work/.env"
  printf '%s\n' "$@" >>"$work/.env"
  env -i PATH="$work/bin:$PATH" HOME="$work" bash "$work/start.sh" prod 2>&1
}
fail() { echo "FAILED: $1" >&2; echo "$2" >&2; exit 1; }

out=$(start) || fail "a complete .env starts" "$out"
grep -q "up -d.*profiles=backup" <<<"$out" || fail "the backup starts too" "$out"

out=$(start BACKUP_HOUR_UTC=08) || fail "takes an hour with a leading zero" "$out"

out=$(start BACKUP_DISABLED=yes BACKUP_S3_BUCKET=) || fail "starts without backup when told so" "$out"
grep -q "WARNING: BACKUP_DISABLED" <<<"$out" || fail "warns about the missing backup" "$out"
if grep -q "profiles=backup" <<<"$out"; then fail "leaves the backup out" "$out"; fi

printf '[review-account] email-taken\n[review-account] created\n' >"$work/bin/api.log"
out=$(start) || fail "starts with a review account" "$out"
grep -q '^\[review-account\] created' <<<"$out" || fail "says the review account is ready" "$out"
if grep -q "WARNING: the store review" <<<"$out"; then fail "looks only at the last start" "$out"; fi

echo '[review-account] closed' >"$work/bin/api.log"
out=$(start REVIEW_EMAIL= REVIEW_PASSWORD=) || fail "starts with the review account off" "$out"
if grep -q "WARNING: the store review" <<<"$out"; then fail "accepts the review account off" "$out"; fi

for log in '[review-account] email-taken' ''; do
  echo "$log" >"$work/bin/api.log"
  out=$(start) || fail "starts without the review account" "$out"
  grep -q "WARNING: the store review.*$(sed 's/[][]/\\&/g' <<<"$log")" <<<"$out" || fail "warns that it is not ready" "$out"
done

out=$(start ASAAS_API_KEY=key ASAAS_WEBHOOK_TOKEN=token) || fail "starts selling with the webhook token" "$out"
if out=$(start ASAAS_API_KEY=key); then fail "refuses a payment key with no webhook token" "$out"; fi
grep -q "Refusing to start prod.*ASAAS_WEBHOOK_TOKEN" <<<"$out" || fail "names ASAAS_WEBHOOK_TOKEN" "$out"

for broken in MAIL_TRANSPORT=memory MAIL_FROM= 'MAIL_FROM="Dunari <nao-responda@example.com>"' \
  SMTP_HOST= SMTP_USER= SMTP_PASSWORD= \
  LEGAL_CONTROLLER_NAME= LEGAL_CONTACT_EMAIL= WEB_PUBLIC_URL=http://dunari.test \
  TRUST_PROXY_HOPS=0 WEB_BIND=0.0.0.0:80 APP_DB_PASSWORD=changemeapp JWT_SECRET=short \
  BACKUP_AGE_RECIPIENT= BACKUP_HEARTBEAT_URL= BACKUP_S3_ENDPOINT= BACKUP_S3_BUCKET= \
  BACKUP_S3_ACCESS_KEY_ID= BACKUP_S3_SECRET_ACCESS_KEY= BACKUP_HOUR_UTC=24 BACKUP_HOUR_UTC=6h; do
  if out=$(start "$broken"); then fail "refuses $broken" "$out"; fi
  grep -q "Refusing to start prod.*${broken%%=*}" <<<"$out" || fail "names $broken" "$out"
done

echo "start.sh prod: ok"
