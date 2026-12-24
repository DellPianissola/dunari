#!/usr/bin/env bash
set -euo pipefail

export MSYS_NO_PATHCONV=1
root=$(cd "$(dirname "$0")/../.." && pwd)
context="$root/infra/backup"
if command -v cygpath >/dev/null; then context=$(cygpath -m "$context"); fi
run="dunari-backup-test-$$"
work=$(mktemp -d)
email=paul@dunari.test

cleanup() {
  docker rm -f "$run-db" "$run-s3" >/dev/null 2>&1 || true
  docker network rm "$run" >/dev/null 2>&1 || true
  docker volume rm "$run" >/dev/null 2>&1 || true
  docker image rm "$run" >/dev/null 2>&1 || true
  rm -rf "$work"
}
trap cleanup EXIT
fail() { echo "FAILED: $1" >&2; exit 1; }

docker build --quiet --tag "$run" "$context" >/dev/null
docker network create "$run" >/dev/null
docker run --detach --name "$run-db" --network "$run" --tmpfs /var/lib/postgresql/data \
  --env POSTGRES_PASSWORD=test --env POSTGRES_DB=dunari postgres:17-alpine >/dev/null
docker create --name "$run-s3" --network "$run" chrislusf/seaweedfs:3.97 \
  server -dir=/data -s3 -s3.config=/etc/s3.json >/dev/null
docker cp - "$run-s3:/etc" < <(cd "$work" && cat >s3.json <<'JSON'
{"identities":[
  {"name":"admin","credentials":[{"accessKey":"admin","secretKey":"adminsecret"}],"actions":["Admin"]},
  {"name":"writer","credentials":[{"accessKey":"writer","secretKey":"writersecret"}],"actions":["Write:dunari"]}
]}
JSON
tar -cf - s3.json)
docker start "$run-s3" >/dev/null

db() { docker exec --interactive "$run-db" psql -q -v ON_ERROR_STOP=1 -h 127.0.0.1 -U postgres -d dunari; }
offsite() {
  local key="$1" secret="$2"
  shift 2
  docker run --rm --network "$run" \
    --env RCLONE_CONFIG_OFFSITE_ENDPOINT="http://$run-s3:8333" \
    --env RCLONE_CONFIG_OFFSITE_ACCESS_KEY_ID="$key" \
    --env RCLONE_CONFIG_OFFSITE_SECRET_ACCESS_KEY="$secret" \
    --env RCLONE_CONFIG_OFFSITE_NO_CHECK_BUCKET=false "$run" rclone "$@"
}
as_admin() { offsite admin adminsecret "$@"; }
as_writer() { offsite writer writersecret "$@"; }
retry() { for _ in $(seq 1 60); do "$@" >/dev/null 2>&1 && return; sleep 1; done; "$@"; }

retry docker exec "$run-db" pg_isready -h 127.0.0.1 -U postgres -d dunari
cat "$root"/backend/prisma/migrations/*/migration.sql | db
db <<SQL
INSERT INTO users (id, name, email, password_hash)
VALUES (gen_random_uuid(), 'Paul', '$email', 'x');
SQL

retry as_admin mkdir offsite:dunari --retries 1 --low-level-retries 1

docker run --rm "$run" age-keygen >"$work/identity" 2>/dev/null
recipient=$(grep -o 'age1[a-z0-9]*' "$work/identity")

backup() {
  docker run --rm --network "$run" --volume "$run:/backups" \
    --env PGHOST="$run-db" --env PGUSER=postgres --env PGPASSWORD=test --env PGDATABASE=dunari \
    --env BACKUP_AGE_RECIPIENT="$recipient" --env BACKUP_S3_BUCKET=dunari \
    --env BACKUP_KEEP_DAYS=7 --env BACKUP_DISK_MAX_PERCENT=100 \
    --env BACKUP_HEARTBEAT_URL="http://$run-s3:9333/cluster/healthz" \
    --env RCLONE_CONFIG_OFFSITE_ENDPOINT="http://$run-s3:8333" \
    --env RCLONE_CONFIG_OFFSITE_ACCESS_KEY_ID=writer \
    --env RCLONE_CONFIG_OFFSITE_SECRET_ACCESS_KEY=writersecret \
    "$@" "$run" bash /usr/local/bin/backup.sh
}
local_files() { docker run --rm --volume "$run:/backups" "$run" ls -A /backups; }

out=$(docker run --rm --env BACKUP_HOUR_UTC=08 "$run" timeout 2 bash /usr/local/bin/schedule.sh 2>&1 || true)
grep -q "Next backup in" <<<"$out" || fail "the schedule takes 08: $out"

docker run --rm --volume "$run:/backups" "$run" \
  touch -d '2020-01-01 00:00' /backups/dunari-old.dump.age
backup || fail "a write-only credential is enough"
file=$(as_admin lsf offsite:dunari | grep -oE 'dunari-[0-9TZ]+\.dump\.age') || fail "the copy is off the machine"
[ "$(local_files)" = "$file" ] || fail "only the recent backup stays on the machine"

as_admin cat "offsite:dunari/$file" >"$work/$file"
if as_writer cat "offsite:dunari/$file" --retries 1 >/dev/null 2>&1; then fail "the credential cannot read"; fi
if grep -qa -e "$email" -e PGDMP "$work/$file"; then fail "the backup is encrypted"; fi

out=$(bash "$root/infra/rehearse-restore.sh" "$work/$file" "$work/identity") || fail "the backup restores"
grep -q '^users=1$' <<<"$out" || fail "the rows are back: $out"

docker run --rm "$run" age-keygen >"$work/other" 2>/dev/null
if bash "$root/infra/rehearse-restore.sh" "$work/$file" "$work/other" >/dev/null 2>&1; then
  fail "another key opens nothing"
fi
if backup --env BACKUP_S3_BUCKET=gone >/dev/null 2>&1; then fail "a lost copy is a failure"; fi
if backup --env PGPASSWORD=wrong >/dev/null 2>&1; then fail "a lost dump is a failure"; fi
if backup --env BACKUP_DISK_MAX_PERCENT=-1 >/dev/null 2>&1; then fail "a full disk is a failure"; fi
if local_files | grep -q partial; then fail "no partial file stays behind"; fi

echo "backup: ok"
