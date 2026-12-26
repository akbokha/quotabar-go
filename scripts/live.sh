#!/bin/sh
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
cd "$ROOT"
cli=/Applications/CodexBar.app/Contents/Helpers/CodexBarCLI
test -x "$cli" || { echo "Install CodexBar in Applications first."; exit 1; }
# The HTTP process can read only the filtered file, never the CLI response.
dir=$(mktemp -d)
SNAPSHOT="$dir/usage.json" sh "$ROOT/scripts/start.sh" &
web=$!
cleanup() {
  kill "$web" 2>/dev/null || true
  rm -f "$dir/usage.json" "$dir/new"
  rmdir "$dir"
}
trap cleanup EXIT
trap 'exit 0' INT TERM
while kill -0 "$web" 2>/dev/null; do
  if "$cli" dashboard --identity redacted --no-cost --timeout 30 2>/dev/null |
    node --permission --allow-fs-read="$ROOT/src/filter.mjs" "$ROOT/src/filter.mjs" > "$dir/new"; then
    mv "$dir/new" "$dir/usage.json"
  else
    echo 'CodexBar refresh failed. Keeping last reading.' >&2
  fi
  sleep 300 &
  wait $!
done
