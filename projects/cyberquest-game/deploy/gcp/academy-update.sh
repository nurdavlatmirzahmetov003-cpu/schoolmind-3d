#!/usr/bin/env bash
# CyberQuest: Cyber Academy · send only what has changed to https://cyberquestkz.com (the platform in obb-project/CyberQuest).
# Git Bash: bash deploy/gcp/academy-update.sh            The live database on the server is never touched.
# Finished films do not have to be rendered or sent again: files are compared by size and time, only new ones travel.
set -euo pipefail
cd "$(dirname "$0")/../../obb-project/CyberQuest"
R=(ssh -i "$HOME/.ssh/cyberquest_gcp" -o ServerAliveInterval=20 cqadmin@35.207.87.76); D=/srv/cyberquest/academy; T=$(mktemp -d)
find app tools requirements.txt -type f ! -path '*__pycache__*' -printf '%s %Ts %p\n' | LC_ALL=C sort > "$T/here"
"${R[@]}" "cd $D && sudo -u cq find app tools requirements.txt -type f ! -path '*__pycache__*' -printf '%s %Ts %p\n'" </dev/null | LC_ALL=C sort > "$T/there"
LC_ALL=C comm -23 "$T/here" "$T/there" | cut -d' ' -f3- > "$T/send"
echo "changed files: $(wc -l < "$T/send")"; [ -s "$T/send" ] || exit 0
"${R[@]}" 'sudo -u cq /usr/local/bin/cq-academy-backup' </dev/null
tar -czf - -T "$T/send" | "${R[@]}" "sudo -u cq tar -xzf - -C $D"
if grep -qE '\.py$|requirements|\.json$' "$T/send"; then "${R[@]}" "cd $D && sudo -u cq HOME=/srv/cyberquest venv/bin/pip install -q --disable-pip-version-check -r requirements.txt && sudo systemctl restart cyberquest-academy" </dev/null; sleep 4; fi
curl -fsS -m 20 -o /dev/null -w 'https://cyberquestkz.com/login: HTTP %{http_code}\n' https://cyberquestkz.com/login
