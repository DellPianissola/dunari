#!/usr/bin/env bash
set -euo pipefail

DAY=86400
target=$((10#$BACKUP_HOUR_UTC * 3600))

trap 'exit 0' TERM INT

while true; do
  wait_seconds=$(((target - $(date -u +%s) % DAY + DAY) % DAY))
  [ "$wait_seconds" -gt 0 ] || wait_seconds=$DAY
  echo "Next backup in ${wait_seconds}s."
  sleep "$wait_seconds" &
  wait $!
  bash /usr/local/bin/backup.sh || echo "Backup FAILED." >&2
done
