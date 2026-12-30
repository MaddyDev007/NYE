#!/usr/bin/env bash
# Eve Night: start everything on the Control laptop.
#   ./scripts/start.sh           start the apps
#   ./scripts/start.sh tunnel    start the apps + a Cloudflare link for phones on other networks
#   ./scripts/start.sh reset     clear test data first, then start
set -e
cd "$(dirname "$0")/.."

say() { printf '\n\033[1;33m%s\033[0m\n' "$1"; }

# 1. Node.js
if ! command -v node >/dev/null 2>&1; then
  say "Node.js is not installed. Install Node.js 18 or newer from https://nodejs.org and run this again."
  exit 1
fi
NODE_MAJOR=$(node -p 'process.versions.node.split(".")[0]')
if [ "$NODE_MAJOR" -lt 18 ]; then say "Node.js $NODE_MAJOR is too old. Install Node.js 18 or newer."; exit 1; fi

# 2. Packages (first time only)
if [ ! -d node_modules ]; then
  say "Installing packages (first time only)…"
  npm install --no-fund --no-audit
fi

# 3. Settings file (first time only)
if [ ! -f .env ]; then
  cp .env.example .env
  say "Made a .env file. Open .env to set CONTROL_KEY, ROOM_SIZE and the login mail, then run this again."
  say "(You can also go on now: without mail, login codes show in Control.)"
fi

# 4. Options
case "$1" in
  reset)
    read -r -p "Clear all event data (logins, polls, media, sessions)? Type yes: " ok
    if [ "$ok" = "yes" ]; then npm run --silent reset; else echo "Not cleared."; fi
    ;;
esac

[ -z "$PORT" ] && PORT=$(grep -E "^PORT=" .env 2>/dev/null | cut -d= -f2 | tr -d "[:space:]")
PORT=${PORT:-3000}

TUNNEL_PID=""
cleanup() { [ -n "$TUNNEL_PID" ] && kill "$TUNNEL_PID" 2>/dev/null; echo; echo "Eve Night stopped."; }
trap cleanup EXIT

if [ "$1" = "tunnel" ]; then
  if command -v cloudflared >/dev/null 2>&1; then
    LOG=$(mktemp)
    cloudflared tunnel --no-autoupdate --url "http://localhost:$PORT" >"$LOG" 2>&1 &
    TUNNEL_PID=$!
    say "Opening the Cloudflare link for phones on any network…"
    for _ in $(seq 1 30); do
      URL=$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$LOG" | head -1)
      [ -n "$URL" ] && break
      sleep 1
    done
    if [ -n "$URL" ]; then
      export PUBLIC_URL="$URL"
      echo "  Link ready: $URL  (it can take a minute before it opens on phones)"
    else
      say "The Cloudflare link did not come up. Phones on the same Wi-Fi can still join."
    fi
  else
    say "cloudflared is not installed, so no tunnel. Phones on the same Wi-Fi can still join."
  fi
fi

# Firewall: phones cannot reach the laptop if it blocks the port
if command -v ufw >/dev/null 2>&1 && systemctl is-active --quiet ufw 2>/dev/null; then
  echo "  Note: the ufw firewall is on. If phones cannot open the link, run once:  sudo ufw allow $PORT/tcp"
fi

say "Starting Eve Night… (press Ctrl+C to stop)"
node src/index.js
