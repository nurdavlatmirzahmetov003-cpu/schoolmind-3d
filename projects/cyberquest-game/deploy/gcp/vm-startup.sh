#!/usr/bin/env bash
# CyberQuest · first-boot setup of the Google Cloud VM (Debian 12). Runs as the VM's startup-script (idempotent: safe to
# run again on every boot). It installs Node 24, Python edge-tts, ffmpeg and Caddy, creates the "cq" service user, the
# systemd service and a daily database backup. It does NOT copy the site: deploy/gcp/upload.sh does that.
# Domain: set the VM metadata key "cq-domain" (e.g. cyberquest.kz) and Caddy gets a free HTTPS certificate for it;
# without a domain the site is served on plain http://<static IP>.
set -euo pipefail
exec > >(tee -a /var/log/cq-startup.log) 2>&1
echo "== CyberQuest startup $(date -Is)"
export DEBIAN_FRONTEND=noninteractive
# the Ops Agent installer (enable-osconfig) may hold the apt lock on first boot: wait for it instead of failing
apt-get() { command apt-get -o DPkg::Lock::Timeout=900 "$@"; }
meta() { curl -fs -H 'Metadata-Flavor: Google' "http://metadata.google.internal/computeMetadata/v1/instance/attributes/$1" || true; }
DOMAIN="$(meta cq-domain)"

if ! command -v node >/dev/null || ! node -v | grep -q '^v24'; then
  apt-get update -y
  apt-get install -y ca-certificates curl gnupg debian-keyring debian-archive-keyring apt-transport-https python3-venv ffmpeg sqlite3 cron
  curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
  apt-get install -y nodejs
fi
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -y && apt-get install -y caddy
fi

id cq >/dev/null 2>&1 || useradd --system --create-home --home-dir /srv/cyberquest --shell /usr/sbin/nologin cq
install -d -o cq -g cq /srv/cyberquest /srv/cyberquest/app /srv/cyberquest/backup
# AYU's free voice (edge-tts) in its own venv
if [ ! -x /srv/cyberquest/venv/bin/python ]; then
  python3 -m venv /srv/cyberquest/venv && /srv/cyberquest/venv/bin/pip install --quiet edge-tts && chown -R cq:cq /srv/cyberquest/venv
fi

cat > /etc/systemd/system/cyberquest.service <<'UNIT'
[Unit]
Description=CyberQuest site (Node) — game, accounts, class server, AYU
After=network-online.target
Wants=network-online.target

[Service]
User=cq
WorkingDirectory=/srv/cyberquest/app
Environment=CQ_PROD=1
Environment=NODE_ENV=production
Environment=AYU_PYTHON=/srv/cyberquest/venv/bin/python
Environment=FFMPEG=/usr/bin/ffmpeg
ExecStart=/usr/bin/node tools/serve-site.mjs 8787
Restart=always
RestartSec=3
# hardening
NoNewPrivileges=true
ProtectSystem=full
ProtectHome=true
PrivateTmp=true
ReadWritePaths=/srv/cyberquest

[Install]
WantedBy=multi-user.target
UNIT

# Caddy: HTTPS for the domain (Let's Encrypt, automatic) or plain HTTP on the IP; WebSockets (/live, /world) pass through
if [ -n "$DOMAIN" ]; then SITE="$DOMAIN, www.$DOMAIN"; else SITE=":80"; fi
cat > /etc/caddy/Caddyfile <<CADDY
$SITE {
    encode zstd gzip
    reverse_proxy 127.0.0.1:8787
    header {
        Strict-Transport-Security "max-age=31536000"
        X-Content-Type-Options nosniff
        Referrer-Policy strict-origin-when-cross-origin
        -Server
    }
    log {
        output file /var/log/caddy/cyberquest.log {
            roll_size 20mb
            roll_keep 5
        }
    }
}
CADDY

# daily database backup (03:30), 14 kept
cat > /usr/local/bin/cq-backup <<'BK'
#!/bin/sh
set -e
db=/srv/cyberquest/app/data/site.sqlite; [ -f "$db" ] || exit 0
out=/srv/cyberquest/backup/site-$(date +%F).sqlite; rm -f "$out"
sqlite3 "$db" "VACUUM INTO '$out'"
ls -1t /srv/cyberquest/backup/site-*.sqlite | tail -n +15 | xargs -r rm -f
BK
chmod +x /usr/local/bin/cq-backup
echo '30 3 * * * cq /usr/local/bin/cq-backup' > /etc/cron.d/cq-backup
# money guard: the $300 Welcome credit ends 2027-01-24; on 2027-01-23 03:00 UTC the VM powers itself off (compute billing
# stops; the disk and the IP keep costing ~$7/month) unless the owner decided to keep it: sudo touch /srv/cyberquest/KEEP_RUNNING
cat > /etc/cron.d/cq-credit-guard <<'GUARD'
0 3 23 1 * root [ "$(date +\%Y)" = 2027 ] && [ ! -f /srv/cyberquest/KEEP_RUNNING ] && logger 'cq: credit guard power-off' && /sbin/poweroff
GUARD

systemctl daemon-reload
systemctl enable cyberquest caddy >/dev/null
[ -f /srv/cyberquest/app/tools/serve-site.mjs ] && systemctl restart cyberquest || echo "site not uploaded yet (run deploy/gcp/upload.sh)"
systemctl reload caddy || systemctl restart caddy
echo "== done: domain='${DOMAIN:-none}'"
