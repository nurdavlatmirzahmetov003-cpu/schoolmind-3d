#!/usr/bin/env bash
# CyberQuest · pack everything the server needs into one archive (local only, nothing is sent anywhere).
# Usage (Git Bash, from anywhere): bash deploy/gcp/make-bundle.sh [--lite] [--with-db]   →   .cache/deploy/cyberquest-<date>.tar.gz
# --lite: an UPDATE without the films/videos (*.mp4, *.webm: ~0.8 GB) — upload.sh keeps the ones already on the server
# --with-db: also ship this computer's accounts database (normally NOT: it holds local test accounts; the server starts
#            with an empty one and keeps its own live database on every later upload)
# Contents: the server (tools/serve-site.mjs + tools/site-*.mjs, AYU prompt + voice script), the built site with the 3D game
# (website/CyberQuest-v51/dist/client), the site's route sources + DB migrations (website/CyberQuest-v51/source, no
# node_modules) and AYU's ready answer/voice cache.
# NOT included: .env.local (secrets) — upload.sh sends deploy/gcp/server.env separately when it exists.
set -euo pipefail
cd "$(dirname "$0")/../.."
LITE=(); WITHDB=0
for a in "$@"; do case "$a" in --lite) LITE=(--exclude='*.mp4' --exclude='*.webm');; --with-db) WITHDB=1;; *) echo "unknown option $a"; exit 2;; esac; done
OUT=.cache/deploy; STAGE="$OUT/stage"; rm -rf "$STAGE"; mkdir -p "$STAGE/app/tools" "$STAGE/app/data" "$STAGE/app/website/CyberQuest-v51/dist" "$STAGE/app/.cache"
cp tools/serve-site.mjs tools/site-*.mjs tools/ayu-prompt.md tools/ayu_tts.py "$STAGE/app/tools/"
# the class MASK round (tools/site-mask.mjs) reads its map from the game sources: without it /world crashes the server
mkdir -p "$STAGE/app/apps/game/src/net" && cp apps/game/src/net/mask-map.json "$STAGE/app/apps/game/src/net/"
tar -C website/CyberQuest-v51 --exclude='source/node_modules' --exclude='source/.next' --exclude='source/dist' --exclude='source/public' --exclude='source/.wrangler' -cf - source | tar -C "$STAGE/app/website/CyberQuest-v51" -xf -
tar -C website/CyberQuest-v51/dist "${LITE[@]}" -cf - client | tar -C "$STAGE/app/website/CyberQuest-v51/dist" -xf -
[ "$WITHDB" = 1 ] && node -e "const {DatabaseSync}=require('node:sqlite'); new DatabaseSync('data/site.sqlite').exec(\"VACUUM INTO '$STAGE/app/data/site.sqlite'\")"
if [ -d .cache/ayu ]; then mkdir -p "$STAGE/app/.cache/ayu"; cp -r .cache/ayu/answers.json .cache/ayu/voice "$STAGE/app/.cache/ayu/" 2>/dev/null || true; rm -f "$STAGE/app/.cache/ayu/voice/tmp-"*; fi
cp deploy/gcp/server.env.example "$STAGE/app/.env.example"
NAME="cyberquest-$(date +%Y%m%d-%H%M)${LITE:+-lite}.tar.gz"
tar -C "$STAGE" -czf "$OUT/$NAME" app
rm -rf "$STAGE"
echo "bundle: $OUT/$NAME ($(du -h "$OUT/$NAME" | cut -f1))"
