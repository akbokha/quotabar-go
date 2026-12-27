#!/bin/sh
set -eu
cd "$(dirname "$0")"
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:${PATH:-}"
cli=${CODEXBAR_CLI:-}
if [ -z "$cli" ]; then
  if [ -x /Applications/CodexBar.app/Contents/Helpers/CodexBarCLI ]; then
    cli=/Applications/CodexBar.app/Contents/Helpers/CodexBarCLI
  elif command -v codexbar >/dev/null 2>&1; then
    cli=$(command -v codexbar)
  else
    echo "Install CodexBar (macOS app or Linux CLI) first." >&2
    exit 1
  fi
fi
# No raw export on disk. Only the CodexBar CLI contacts providers.
"$cli" dashboard --identity redacted --no-cost --timeout 30 2>/dev/null |
  "$1" --permission --allow-net --allow-fs-read="$PWD" sync.mjs "$PWD/device.json"
