#!/usr/bin/env bash
# Call the email-queue cron with CRON_SECRET. Never prints the secret.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
ENV_FILE="${ENV_FILE:-$ROOT/.env.production}"
PORT="${PORT:-3000}"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing $ENV_FILE" >&2
  exit 1
fi

SECRET="$(
  node -e '
    const fs = require("fs");
    const text = fs.readFileSync(process.argv[1], "utf8");
    for (const raw of text.split(/\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith("#")) continue;
      const match = line.match(/^CRON_SECRET=(.*)$/);
      if (!match) continue;
      let value = match[1].trim();
      if (
        (value.startsWith("\"") && value.endsWith("\"")) ||
        (value.startsWith("'\''") && value.endsWith("'\''"))
      ) {
        value = value.slice(1, -1);
      }
      process.stdout.write(value);
      process.exit(value ? 0 : 1);
    }
    process.exit(1);
  ' "$ENV_FILE"
)"

curl -fsS -X POST \
  -H "Authorization: Bearer ${SECRET}" \
  "http://127.0.0.1:${PORT}/api/cron/email-queue"
echo
