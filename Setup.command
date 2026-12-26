#!/bin/sh
set -eu
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
echo
echo 'QuotaBar Go  •  Mac setup'
echo '1/3  Checking this Mac'
if ! test -x /Applications/CodexBar.app/Contents/Helpers/CodexBarCLI; then
  echo 'Install CodexBar in Applications, enable a provider and reopen this installer.'
  echo 'https://github.com/steipete/CodexBar/releases'
  exit 1
fi
if ! command -v npm >/dev/null || ! node -e 'process.exit(+process.versions.node.split(".")[0]>=26?0:1)' 2>/dev/null; then
  echo 'Install Node.js 26 or newer with npm, then reopen this installer.'
  echo 'https://nodejs.org/en/download'
  exit 1
fi
if [ "$(/Applications/CodexBar.app/Contents/Helpers/CodexBarCLI dashboard --help 2>&1 | grep -c -- '--identity')" -eq 0 ]; then
  echo 'Update CodexBar to a version with dashboard --identity support, then retry.'
  exit 1
fi
echo 'Installing the pinned Cloudflare deployment tool…'
npm ci --no-audit --no-fund --ignore-scripts --loglevel=error
node scripts/setup.mjs
