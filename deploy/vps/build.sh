#!/usr/bin/env bash
# Install dependencies and build AviatorPass for a VPS. Does not change DNS.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

need_node() {
  if ! command -v node >/dev/null 2>&1; then
    echo "Node.js 20+ is required." >&2
    exit 1
  fi
  local major
  major="$(node -p "process.versions.node.split('.')[0]")"
  if [[ "$major" -lt 20 ]]; then
    echo "Node.js 20+ is required. Found $(node -v)." >&2
    exit 1
  fi
}

need_node
npm ci
npm run build
echo "Build finished in $ROOT"
