#!/bin/sh
set -e

sh /workspace/infra/ensure-deps.sh /workspace npm ci -w @dunari/web --include-workspace-root

exec npm run dev -w @dunari/web -- --host
