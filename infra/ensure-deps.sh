#!/bin/sh
# Usage: ensure-deps.sh <workspace-root> <install command...>
#
# Reinstalls an anonymous node_modules volume when package-lock.json changes: the volume
# outlives `docker compose up --build` and would otherwise boot on stale modules.
set -e

ROOT=$1
shift

STAMP="$ROOT/node_modules/.lock-stamp"
LOCK_SUM=$(md5sum "$ROOT/package-lock.json" | cut -d' ' -f1)

if [ ! -f "$STAMP" ] || [ "$(cat "$STAMP")" != "$LOCK_SUM" ]; then
  echo "deps: package-lock.json mudou (ou o volume é novo) — instalando"
  (cd "$ROOT" && "$@")
  # After the install, never before: npm ci wipes node_modules, and the stamp with it.
  echo "$LOCK_SUM" >"$STAMP"
else
  echo "deps: node_modules confere com o lock"
fi
