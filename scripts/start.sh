#!/bin/sh
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
cd "$ROOT"
SNAPSHOT=${SNAPSHOT:-"$HOME/Library/Group Containers/Y5PE65HELJ.com.steipete.codexbar/widget-snapshot.json"}
export SNAPSHOT
if [ "${1:-}" = --demo ]; then SNAPSHOT="$ROOT/web/index.html"; fi
exec node --permission --allow-net \
  --allow-fs-read="$ROOT/src/server.mjs" \
  --allow-fs-read="$ROOT/web/index.html" \
  --allow-fs-read="$ROOT/web/manifest.webmanifest" \
  --allow-fs-read="$ROOT/web/icon-180.png" \
  --allow-fs-read="$ROOT/web/icon-192.png" \
  --allow-fs-read="$ROOT/web/icon-512.png" \
  --allow-fs-read="$SNAPSHOT" \
  "$ROOT/src/server.mjs" "$@"
