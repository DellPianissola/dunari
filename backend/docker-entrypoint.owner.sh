: "${MIGRATION_DATABASE_URL:?MIGRATION_DATABASE_URL is not set (compose.yaml)}"

as_owner() {
  DATABASE_URL="$MIGRATION_DATABASE_URL" "$@"
}

start_api() {
  exec env -u MIGRATION_DATABASE_URL -u REVIEW_PASSWORD "$@"
}
