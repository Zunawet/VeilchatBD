#!/usr/bin/env bash
# Self-healing web preview:  bash ~/echat/scripts/preview.sh [port]   (default 8081)
# Sandbox restarts wipe ~/.local, node_modules and build/ (not in snapshots), so
# rebuild whatever is missing, then serve build/web with SPA fallback.
set -euo pipefail
PORT="${1:-8081}"
APP="$HOME/echat"
WEB="$HOME/build/web"
NODE_DIR="$HOME/.local/tools/node22"

if [ ! -x "$NODE_DIR/bin/node" ]; then
  echo "[preview] installing Node 22…"
  mkdir -p "$HOME/.local/tools"; cd "$HOME/.local/tools"
  V=$(curl -s https://nodejs.org/dist/index.json | python3 -c "import json,sys;print([r['version'] for r in json.load(sys.stdin) if r['version'].startswith('v22.')][0])")
  curl -sL "https://nodejs.org/dist/$V/node-$V-linux-x64.tar.xz" | tar xJ
  rm -rf node22; mv "node-$V-linux-x64" node22
fi
export PATH="$NODE_DIR/bin:$PATH"

if [ ! -d "$APP/node_modules/expo" ]; then
  echo "[preview] installing dependencies (npm ci)…"
  (cd "$APP" && npm ci --no-audit --no-fund --loglevel=error)
fi

if [ ! -f "$WEB/index.html" ]; then
  echo "[preview] exporting web build…"
  rm -rf /tmp/webout
  (cd "$APP" && npx expo export --platform web --clear --output-dir /tmp/webout)
  mkdir -p "$(dirname "$WEB")"; rm -rf "$WEB"; cp -r /tmp/webout "$WEB"
fi

echo "[preview] serving $WEB on 0.0.0.0:$PORT"
exec python3 "$APP/scripts/serve-web.py" "$WEB" "$PORT"
