#!/bin/sh
set -eu
cd "$(dirname "$0")"
SNAPSHOT=${SNAPSHOT:-"$HOME/Library/Group Containers/Y5PE65HELJ.com.steipete.codexbar/widget-snapshot.json"}
export SNAPSHOT
if [ "${1:-}" = --demo ]; then SNAPSHOT="$PWD/index.html"; fi
exec node --permission --allow-net --allow-fs-read="$PWD/server.mjs" --allow-fs-read="$PWD/index.html" --allow-fs-read="$PWD/manifest.webmanifest" --allow-fs-read="$PWD/icon-180.png" --allow-fs-read="$PWD/icon-192.png" --allow-fs-read="$PWD/icon-512.png" --allow-fs-read="$SNAPSHOT" server.mjs "$@"
