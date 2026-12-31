#!/usr/bin/env bash
# Prepare this machine to run AviatorPass. Does not change DNS, mail, or Vercel.
# Run from the cloned repo. Use sudo for systemd and nginx install.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

if [[ ! -f "$ROOT/.env.production" ]]; then
  cp "$ROOT/deploy/vps/env.vps.example" "$ROOT/.env.production"
  chmod 600 "$ROOT/.env.production"
  echo "Created $ROOT/.env.production from the VPS template."
  echo "Fill the secrets on the server, then run this script again."
  exit 1
fi

bash "$ROOT/deploy/vps/check-env.sh"
bash "$ROOT/deploy/vps/build.sh"

chmod +x \
  "$ROOT/deploy/vps/start.sh" \
  "$ROOT/deploy/vps/cron-email-queue.sh" \
  "$ROOT/deploy/vps/check-env.sh" \
  "$ROOT/deploy/vps/build.sh"

if [[ "$(id -u)" -ne 0 ]]; then
  echo "Build is ready. Re-run with sudo to install systemd and nginx units."
  echo "Then test: curl -fsS http://127.0.0.1:3000/api/health"
  exit 0
fi

if ! id aviatorpass >/dev/null 2>&1; then
  useradd --system --home "$ROOT" --shell /usr/sbin/nologin aviatorpass
fi
chown -R aviatorpass:aviatorpass "$ROOT"
chmod 600 "$ROOT/.env.production"

install -m 644 "$ROOT/deploy/vps/aviatorpass.service" /etc/systemd/system/aviatorpass.service
install -m 644 "$ROOT/deploy/vps/aviatorpass-cron.service" /etc/systemd/system/aviatorpass-cron.service
install -m 644 "$ROOT/deploy/vps/aviatorpass-cron.timer" /etc/systemd/system/aviatorpass-cron.timer

# Keep unit paths aligned with the actual checkout.
sed -i "s|/opt/aviatorpass|$ROOT|g" \
  /etc/systemd/system/aviatorpass.service \
  /etc/systemd/system/aviatorpass-cron.service

systemctl daemon-reload
systemctl enable --now aviatorpass.service
systemctl enable --now aviatorpass-cron.timer

if command -v nginx >/dev/null 2>&1; then
  install -m 644 "$ROOT/deploy/vps/nginx.conf" /etc/nginx/sites-available/aviatorpass
  ln -sfn /etc/nginx/sites-available/aviatorpass /etc/nginx/sites-enabled/aviatorpass
  nginx -t
  systemctl reload nginx
else
  echo "nginx is not installed. Node is listening on 127.0.0.1:3000 only."
fi

echo "AviatorPass service started. DNS was not changed."
echo "Test locally: curl -fsS http://127.0.0.1:3000/api/health"
echo "Keep Vercel live until this host is checked, then switch the A record."
