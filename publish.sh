#!/usr/bin/env bash
# Test, build, smoke-check, push source to main, and publish live to
# https://yuzubopaw.github.io/yuzubomath/
#
# Usage:
#   sh ./publish.sh                     # publish committed main
#   sh ./publish.sh "Commit summary"    # commit current edits on main & publish
set -euo pipefail
ROOT="$(cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
if [[ -f "$ROOT/../.workflow/scripts/env_bootstrap.sh" ]]; then
  # shellcheck disable=SC1091
  source "$ROOT/../.workflow/scripts/env_bootstrap.sh"
elif ! command -v npm >/dev/null 2>&1; then
  NODE_BIN="$HOME/.grok/node/node-v20.19.4-darwin-arm64/bin"
  if [[ -x "$NODE_BIN/npm" ]]; then
    export PATH="$NODE_BIN:$PATH"
  else
    echo "Node.js 20+ is required. Install from https://nodejs.org then run this again." >&2
    exit 1
  fi
fi
cd "$ROOT"
if [[ ! -d node_modules ]]; then
  npm install
fi
exec node scripts/publish.mjs "$@"
