# Namecheap VPS hosting

AviatorPass needs a long-running Node process, HTTPS, payment and Zoom webhooks, and a 5-minute cron. Use a VPS. Shared hosting is not the target.

The domain, DNS, and mail can stay at Namecheap. This guide prepares the app host only. Do not change the live `A` record until the VPS health check passes.

Current production stays on Vercel until that cutover.

## What stays outside the VPS

| Service                             | Role                      |
| ----------------------------------- | ------------------------- |
| Neon / Postgres `DATABASE_URL`      | Live data                 |
| Vercel Blob `BLOB_READ_WRITE_TOKEN` | Existing uploaded files   |
| Zoom, Stripe, Tamara, Taly, Resend  | Meetings, payments, email |
| Namecheap mail                      | MX records stay unchanged |

## Server

- Ubuntu VPS, Node.js 20+, nginx, enough RAM for `next build` (2 GB minimum, 4 GB safer)
- App listens on `127.0.0.1:3000`
- Public ports: 22, 80, 443
- Do not expose port 3000

## Files

| File                                 | Purpose                                                |
| ------------------------------------ | ------------------------------------------------------ |
| `deploy/vps/env.vps.example`         | Full production key list for the VPS                   |
| `deploy/vps/production-keys.txt`     | Live production keys that must be copied               |
| `deploy/vps/pull-production-env.mjs` | Copies every live production value without printing it |
| `deploy/vps/check-env.sh`            | Fails if any live production key is missing            |
| `deploy/vps/build.sh`                | `npm ci` and `npm run build`                           |
| `deploy/vps/start.sh`                | `next start` on localhost                              |
| `deploy/vps/install.sh`              | Build, then install systemd and nginx when run as root |
| `deploy/vps/aviatorpass.service`     | Keeps the Node process running                         |
| `deploy/vps/aviatorpass-cron.timer`  | Replaces Vercel cron every 5 minutes                   |
| `deploy/vps/nginx.conf`              | Reverse proxy for `aviatorpass.com` and `www`          |

## Start on the VPS

1. Clone this repository to `/opt/aviatorpass`.
2. Copy every live production key onto the server. From a machine that already has the Vercel production token: `node deploy/vps/pull-production-env.mjs`, then copy `.env.production` to the VPS. Keep `AUTH_SECRET` unchanged so existing sessions and Zoom tokens stay valid.
3. Run `bash deploy/vps/check-env.sh`. It must report that every live production key is present. Keep `NEXT_PUBLIC_APP_ENV=production`, `ENABLE_DEMO_OTP=false`, and `AEP_REQUIRE_POSTGRES=1`.
4. Run `bash deploy/vps/install.sh`.
5. Confirm `curl -fsS http://127.0.0.1:3000/api/health` returns `status: ok` and `deployment.host: node`.
6. Issue TLS with certbot only after you are ready to test the domain on this server.
7. Switch the apex and `www` records only after login, Zoom, checkout, and cron succeed on the VPS.

Webhook URLs stay on `https://www.aviatorpass.com/...`. They follow DNS after cutover.

## Production rules on the VPS

- Demo OTP stays off because `NEXT_PUBLIC_APP_ENV=production`.
- Postgres writes stay required because of that flag and `AEP_REQUIRE_POSTGRES=1`.
- `/api/cron/email-queue` accepts `Authorization: Bearer $CRON_SECRET`. The Vercel cron header is ignored off Vercel.
- Keep `BLOB_READ_WRITE_TOKEN` so existing media URLs keep working.

## Rollback

Point the `A` record back to the current Vercel address. Leave mail records unchanged.
