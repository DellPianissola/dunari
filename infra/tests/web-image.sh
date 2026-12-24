#!/usr/bin/env bash
set -euo pipefail

root=$(cd "$(dirname "$0")/../.." && pwd)
name="dunari-web-test-$$"
trap 'docker rm -f "$name" >/dev/null 2>&1 || true; docker image rm "$name" >/dev/null 2>&1 || true' EXIT

docker build --quiet --tag "$name" --file "$root/web/Dockerfile" --target production \
  --build-arg LEGAL_CONTROLLER_NAME="Casa Atreides" \
  --build-arg LEGAL_CONTACT_EMAIL=privacidade@dunari.test \
  --build-arg WEB_PUBLIC_URL=https://dunari.test "$root" >/dev/null
docker run --detach --name "$name" --publish 127.0.0.1::80 "$name" >/dev/null
url="http://$(docker port "$name" 80/tcp | head -n 1)"
for _ in $(seq 1 30); do curl -fs -o /dev/null "$url/" && break; sleep 0.5; done

fail() { echo "FAILED: $1" >&2; exit 1; }
page() { curl -fsS "$url$1"; }
status() { curl -s -o /dev/null -w '%{http_code}' "$url$1"; }
header() { curl -sS -o /dev/null -D - "$url$1" | tr -d '\r' | grep -i "^$2:" || true; }

page / | grep -q 'id="landing"' || fail "/ is the landing"
page / | grep -q 'https://dunari.test/share.png' || fail "/ has the preview image"
for path in /entrar /cadastro /ano /redefinir-senha /xyz; do
  body=$(page "$path")
  if grep -q 'id="landing"' <<<"$body"; then fail "$path opens the app, not the landing"; fi
  grep -q 'id="root"' <<<"$body" || fail "$path opens the app"
done
for path in /privacidade /termos /excluir-conta; do
  body=$(page "$path")
  grep -q 'Casa Atreides' <<<"$body" || fail "$path names the controller"
  grep -q 'privacidade@dunari.test' <<<"$body" || fail "$path has the contact"
done

asset=$(page /entrar | grep -oE '/assets/[^"]+\.js' | head -n 1)
[ "$(status "$asset")" = 200 ] || fail "$asset is served"
[ "$(status /assets/gone.js)" = 404 ] || fail "a missing asset is a 404"
[ "$(status /share.png)" = 200 ] || fail "the preview image is served"
[ "$(status /mail/header.png)" = 200 ] || fail "the mail header is served"
header "$asset" cache-control | grep -q immutable || fail "assets are cached for good"
for path in / /entrar /privacidade; do
  header "$path" cache-control | grep -q no-cache || fail "$path is revalidated"
done
for path in / /entrar /privacidade "$asset" /assets/gone.js; do
  header "$path" x-content-type-options | grep -q nosniff || fail "$path has nosniff"
  header "$path" content-security-policy | grep -q frame-ancestors || fail "$path refuses frames"
done

echo "web image: ok"
