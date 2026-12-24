#!/usr/bin/env bash
# Usage: ./infra/rehearse-restore.sh <backup.dump.age> <age identity file>
set -euo pipefail

if [ $# -ne 2 ]; then
  echo "Usage: $0 <backup.dump.age> <age identity file>" >&2
  exit 2
fi

export MSYS_NO_PATHCONV=1
host_path() { if command -v cygpath >/dev/null; then cygpath -m "$(realpath "$1")"; else realpath "$1"; fi; }

backup="$1"
identity=$(host_path "$2")
here=$(host_path "$(dirname "$0")")
run="dunari-rehearsal-$$"
image="$run-image"

cleanup() {
  docker rm -f "$run" >/dev/null 2>&1 || true
  docker network rm "$run" >/dev/null 2>&1 || true
  docker image rm "$image" >/dev/null 2>&1 || true
}
trap cleanup EXIT

docker build --quiet --tag "$image" "$here/backup" >/dev/null
docker network create "$run" >/dev/null
docker run --detach --name "$run" --network "$run" \
  --env POSTGRES_PASSWORD=rehearsal --env POSTGRES_DB=dunari \
  --tmpfs /var/lib/postgresql/data postgres:17-alpine >/dev/null

# Over TCP: the server that runs the init scripts listens only on the socket.
ready() { docker exec "$run" pg_isready -q -h 127.0.0.1 -U postgres -d dunari; }
for _ in $(seq 1 60); do ready && break; sleep 1; done
ready

docker run --rm --interactive --network "$run" \
  --env PGHOST="$run" --env PGUSER=postgres --env PGPASSWORD=rehearsal --env PGDATABASE=dunari \
  --volume "$identity:/identity:ro" \
  "$image" bash /usr/local/bin/restore.sh /identity <"$backup"

echo "Restore rehearsal ok."
