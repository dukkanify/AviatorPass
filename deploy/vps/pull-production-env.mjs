#!/usr/bin/env node
/**
 * Copy every live Vercel production env value into .env.production.
 * Prints key names only. Never prints secret values.
 * Does not change DNS, Vercel env, or the live site.
 */

import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const outFile = process.env.ENV_FILE || path.join(root, ".env.production");
const keyFile = path.join(root, "deploy/vps/production-keys.txt");

const token = process.env.VERCEL_TOKEN?.trim();
const projectId = process.env.VERCEL_PROJECT_ID?.trim();
const teamId = process.env.VERCEL_ORG_ID?.trim();

if (!token || !projectId) {
  console.error("VERCEL_TOKEN and VERCEL_PROJECT_ID are required to copy production keys.");
  process.exit(1);
}

const url = new URL(`https://api.vercel.com/v9/projects/${projectId}/env`);
url.searchParams.set("decrypt", "true");
if (teamId) url.searchParams.set("teamId", teamId);

const response = await fetch(url, {
  headers: { Authorization: `Bearer ${token}` },
});
if (!response.ok) {
  console.error(`Vercel env request failed with HTTP ${response.status}.`);
  process.exit(1);
}

const payload = await response.json();
const envs = Array.isArray(payload.envs) ? payload.envs : [];
const production = new Map();
for (const item of envs) {
  const targets = Array.isArray(item.target) ? item.target : [];
  if (!targets.includes("production") || !item.key) continue;
  if (typeof item.value !== "string") continue;
  production.set(item.key, item.value);
}

const required = readFileSync(keyFile, "utf8")
  .split(/\n/)
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith("#"));

const missing = required.filter((key) => !production.get(key));
if (missing.length) {
  console.error("Could not read live values for: " + missing.join(", "));
  console.error("Sensitive Vercel values need decrypt permission. No secret values were printed.");
  process.exit(1);
}

const lines = [
  "# Copied from live Vercel production. Do not commit.",
  "NODE_ENV=production",
  "PORT=3000",
  "HOSTNAME=127.0.0.1",
  "AEP_REQUIRE_POSTGRES=1",
];

for (const key of [...production.keys()].sort()) {
  const value = production.get(key) ?? "";
  const needsQuotes = /[\s#"']/.test(value);
  lines.push(`${key}=${needsQuotes ? JSON.stringify(value) : value}`);
}

if (production.get("ENABLE_DEMO_OTP") !== "false") {
  lines.push("ENABLE_DEMO_OTP=false");
}
if (!production.has("NEXT_PUBLIC_APP_ENV")) {
  lines.push("NEXT_PUBLIC_APP_ENV=production");
}

writeFileSync(outFile, lines.join("\n") + "\n", { mode: 0o600 });
chmodSync(outFile, 0o600);

console.log(`Wrote ${production.size} production keys to ${outFile}.`);
console.log("Secret values were not printed.");
