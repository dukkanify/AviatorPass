#!/usr/bin/env bash
# Validate VPS production env without printing secret values.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
ENV_FILE="${ENV_FILE:-$ROOT/.env.production}"
KEY_FILE="${KEY_FILE:-$ROOT/deploy/vps/production-keys.txt}"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing $ENV_FILE — copy every live production key onto the server." >&2
  exit 1
fi

node -e '
  const fs = require("fs");
  const text = fs.readFileSync(process.argv[1], "utf8");
  const keyText = fs.readFileSync(process.argv[2], "utf8");
  const env = {};
  for (const raw of text.split(/\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const idx = line.indexOf("=");
    if (idx < 1) continue;
    let value = line.slice(idx + 1).trim();
    if (
      (value.startsWith("\"") && value.endsWith("\"")) ||
      (value.startsWith("'\''") && value.endsWith("'\''"))
    ) {
      value = value.slice(1, -1);
    }
    env[line.slice(0, idx)] = value;
  }

  const required = keyText
    .split(/\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));
  const missing = required.filter((key) => !env[key]);
  const problems = [];
  if (env.NEXT_PUBLIC_APP_ENV !== "production") {
    problems.push("NEXT_PUBLIC_APP_ENV must be production");
  }
  if (env.NEXT_PUBLIC_APP_URL !== "https://www.aviatorpass.com") {
    problems.push("NEXT_PUBLIC_APP_URL must stay https://www.aviatorpass.com");
  }
  if (env.ENABLE_DEMO_OTP === "true") {
    problems.push("ENABLE_DEMO_OTP must be false");
  }
  if (env.AUTH_SECRET && env.AUTH_SECRET.length < 24) {
    problems.push("AUTH_SECRET must be at least 24 characters");
  }
  if (env.AEP_REQUIRE_POSTGRES !== "1") {
    problems.push("AEP_REQUIRE_POSTGRES must be 1");
  }
  if (!env.DATABASE_URL && !env.POSTGRES_URL) {
    problems.push("DATABASE_URL or POSTGRES_URL is required");
  }

  if (missing.length || problems.length) {
    if (missing.length) console.error("Missing live production keys: " + missing.join(", "));
    for (const problem of problems) console.error(problem);
    process.exit(1);
  }

  console.log("All live production keys are present (" + required.length + ").");
' "$ENV_FILE" "$KEY_FILE"
