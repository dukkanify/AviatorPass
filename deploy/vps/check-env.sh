#!/usr/bin/env bash
# Validate VPS production env without printing secret values.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
ENV_FILE="${ENV_FILE:-$ROOT/.env.production}"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing $ENV_FILE — copy deploy/vps/env.vps.example and fill it on the server." >&2
  exit 1
fi

node -e '
  const fs = require("fs");
  const text = fs.readFileSync(process.argv[1], "utf8");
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

  const required = [
    "NEXT_PUBLIC_APP_URL",
    "NEXT_PUBLIC_APP_ENV",
    "AUTH_SECRET",
    "DATABASE_URL",
    "CRON_SECRET",
  ];
  const missing = required.filter((key) => !env[key]);
  const problems = [];
  if (env.NEXT_PUBLIC_APP_ENV !== "production") {
    problems.push("NEXT_PUBLIC_APP_ENV must be production");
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

  const recommended = [
    "BLOB_READ_WRITE_TOKEN",
    "ZOOM_CLIENT_ID",
    "ZOOM_CLIENT_SECRET",
    "ZOOM_S2S_CLIENT_ID",
    "ZOOM_S2S_CLIENT_SECRET",
    "STRIPE_SECRET_KEY",
    "STRIPE_WEBHOOK_SECRET",
    "TAMARA_API_TOKEN",
    "TALY_API_KEY",
    "RESEND_API_KEY",
  ];
  const unsetRecommended = recommended.filter((key) => !env[key]);

  if (missing.length || problems.length) {
    if (missing.length) console.error("Missing required keys: " + missing.join(", "));
    for (const problem of problems) console.error(problem);
    process.exit(1);
  }

  console.log("Required VPS production keys are present.");
  if (unsetRecommended.length) {
    console.log("Still empty (needed before live Zoom, payments, email, or old uploads):");
    for (const key of unsetRecommended) console.log(" - " + key);
  } else {
    console.log("Zoom, payment, email, and Blob keys are present.");
  }
' "$ENV_FILE"
