#!/usr/bin/env bash
# Usage: restore.sh <identity file> < backup.dump.age, with PG* pointing at an empty database
set -euo pipefail

age --decrypt --identity "$1" |
  pg_restore --dbname "${PGDATABASE:?}" --no-owner --no-acl --exit-on-error --single-transaction

psql --no-psqlrc --set ON_ERROR_STOP=1 --tuples-only --no-align --field-separator '=' <<'SQL'
SELECT 'users', count(*) FROM users
UNION ALL SELECT 'spaces', count(*) FROM spaces
UNION ALL SELECT 'expenses', count(*) FROM expenses
UNION ALL SELECT 'incomes', count(*) FROM incomes;
SQL
