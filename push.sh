#!/bin/sh
set -eu
cd "$(dirname "$0")"
# No raw export on disk. Only the signed CodexBar CLI contacts providers.
/Applications/CodexBar.app/Contents/Helpers/CodexBarCLI dashboard --identity redacted --no-cost --timeout 30 2>/dev/null |
  "$1" --permission --allow-net --allow-fs-read="$PWD" sync.mjs "$PWD/device.json"
