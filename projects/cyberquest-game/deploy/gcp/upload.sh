#!/usr/bin/env bash
# CyberQuest · send the bundle to the server and (re)start it. RUN AFTER: the VM exists (gcloud-create.sh) and the owner
# made the deploy SSH key (README-KZ.md, steps 3–4). Git Bash: bash deploy/gcp/upload.sh <server-ip> [bundle]
# Safe to re-run for updates: the live accounts database on the server is KEPT (only the first upload installs one).
set -euo pipefail
IP=${1:?server IP}; BUNDLE=${2:-$(ls -1t .cache/deploy/cyberquest-*.tar.gz | head -1)}
KEY=${KEY:-$HOME/.ssh/cyberquest_gcp}; U=${SSHUSER:-cqadmin}
SSH="ssh -i $KEY -o StrictHostKeyChecking=accept-new $U@$IP"
echo "uploading $BUNDLE → $IP"
scp -i "$KEY" -o StrictHostKeyChecking=accept-new "$BUNDLE" "$U@$IP:/tmp/cq.tgz"
[ -f deploy/gcp/server.env ] && scp -i "$KEY" deploy/gcp/server.env "$U@$IP:/tmp/cq.env" && echo "server.env sent (not printed)"
$SSH 'sudo bash -s' <<'REMOTE'
set -euo pipefail
cd /srv/cyberquest
systemctl stop cyberquest 2>/dev/null || true
rm -rf new && mkdir new && tar -xzf /tmp/cq.tgz -C new && rm -f /tmp/cq.tgz
# keep the live database and AYU's usage counters; keep secrets
if [ -f app/data/site.sqlite ]; then rm -rf new/app/data && cp -a app/data new/app/data; fi
[ -f app/.env.local ] && cp -a app/.env.local new/app/.env.local
[ -f /tmp/cq.env ] && mv /tmp/cq.env new/app/.env.local
[ -f app/.cache/ayu/usage.json ] && cp -a app/.cache/ayu/usage.json new/app/.cache/ayu/ 2>/dev/null || true
rm -rf old && { [ -d app ] && mv app old || true; } && mv new/app app && rm -rf new
# a --lite bundle has no films: take the ones the server already has (only files that are missing)
[ -d old/website/CyberQuest-v51/dist/client ] && cp -an old/website/CyberQuest-v51/dist/client/. app/website/CyberQuest-v51/dist/client/ || true
chown -R cq:cq app && [ -f app/.env.local ] && chmod 600 app/.env.local
# the site's route bundler (esbuild, Linux build) is the only npm package the server needs: it goes to app/node_modules
# (found from source/ by walking up), so the whole Next.js toolchain of source/package.json is never installed
if [ -d old/node_modules/esbuild ]; then cp -a old/node_modules app/; else
  sudo -u cq bash -c 'cd /srv/cyberquest/app && npm install --no-save --no-package-lock --no-audit --no-fund esbuild@0.28.0 >/dev/null'; fi
systemctl restart cyberquest
for i in $(seq 1 30); do curl -fsS -o /dev/null http://127.0.0.1:8787/play.html && break; sleep 1; done
curl -fsS -o /dev/null -w 'site answers: HTTP %{http_code}\n' http://127.0.0.1:8787/play.html
journalctl -u cyberquest -n 6 --no-pager | sed 's/AIza[0-9A-Za-z_-]*/AIza…/g'
REMOTE
echo "done: http://$IP/play.html"
