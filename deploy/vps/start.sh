#!/usr/bin/env bash
# Start AviatorPass on localhost. nginx is the public entrypoint.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

export NODE_ENV=production
export PORT="${PORT:-3000}"
export HOSTNAME="${HOSTNAME:-127.0.0.1}"

if [[ -z "${COMMIT_SHA:-}" ]] && command -v git >/dev/null 2>&1; then
  COMMIT_SHA="$(git -C "$ROOT" rev-parse HEAD 2>/dev/null || true)"
  export COMMIT_SHA
fi

exec "$ROOT/node_modules/.bin/next" start -H "$HOSTNAME" -p "$PORT"
