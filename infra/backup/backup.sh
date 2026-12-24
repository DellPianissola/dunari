#!/usr/bin/env bash
set -euo pipefail
umask 077

: "${BACKUP_AGE_RECIPIENT:?}" "${BACKUP_S3_BUCKET:?}" "${BACKUP_HEARTBEAT_URL:?}"
: "${BACKUP_KEEP_DAYS:?}" "${BACKUP_DISK_MAX_PERCENT:?}"

name="dunari-$(date -u +%Y%m%dT%H%M%SZ).dump.age"
partial="/backups/.$name.partial"
trap 'rm -f "$partial"' EXIT

pg_dump --format=custom --no-owner --no-acl |
  age --recipient "$BACKUP_AGE_RECIPIENT" --output "$partial"
mv "$partial" "/backups/$name"

# The credential can only write: any check of the destination fails.
rclone copyto --no-check-dest --retries 3 "/backups/$name" "offsite:$BACKUP_S3_BUCKET/$name"

find /backups -name 'dunari-*.dump.age' -mtime "+$BACKUP_KEEP_DAYS" -delete

used=$(df -P /backups | awk 'NR == 2 { sub("%", "", $5); print $5 }')
if [ "$used" -gt "$BACKUP_DISK_MAX_PERCENT" ]; then
  echo "Backup $name is safe, but the disk is ${used}% full." >&2
  exit 1
fi

curl --fail --silent --show-error --max-time 30 --retry 3 --output /dev/null "$BACKUP_HEARTBEAT_URL"
echo "Backup $name done."
