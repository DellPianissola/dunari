#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

# Git on Windows records no executable bit.
git() { command git -c core.fileMode=false "$@"; }

echo "==> antes: $(git rev-parse --short HEAD) $(git log -1 --format=%s)"

git fetch --prune origin

if ! git pull --ff-only origin main; then
  echo "::error::git pull falhou. Árvore da VPS abaixo: se houver arquivo modificado, decida entre preservar ou descartar (git checkout -- <arquivo>)."
  git status --short
  exit 1
fi

echo "==> depois: $(git rev-parse --short HEAD) $(git log -1 --format=%s)"

bash ./start.sh prod

docker image prune -f

echo "==> deploy ok"
