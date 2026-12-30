#!/usr/bin/env bash
# Push to GitHub, then tell Render to deploy. Uses RENDER_DEPLOY_HOOK from .env (never commit it).
set -e
cd "$(dirname "$0")/.."
git push
HOOK=$(grep -E '^RENDER_DEPLOY_HOOK=' .env 2>/dev/null | tail -1 | cut -d= -f2- | tr -d '[:space:]"'"'")
if [ -z "$HOOK" ]; then echo "No RENDER_DEPLOY_HOOK in .env, so Render was not told to deploy."; exit 1; fi
curl -fsS -m 30 -X POST "$HOOK" >/dev/null
echo "Render deploy started. It is live in 1 to 3 minutes."
