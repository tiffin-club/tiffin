#!/bin/bash
# Paste into Claude Code cloud environment "Setup script" field.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive
echo "[tiffin-cloud] bootstrap start"
apt-get update -q || true
apt-get install -y -q --no-install-recommends curl ca-certificates git jq || true
if command -v node >/dev/null 2>&1; then
  echo "[tiffin-cloud] node $(node -v) npm $(npm -v 2>/dev/null || echo n/a)"
fi
npm install -g wrangler@4 || true

# pwa-stage (iPhone PWA Simulator, Electron) — agent screenshots in the cloud.
# Xvfb + Electron runtime libs + Korean fonts; best-effort, never fails the setup.
apt-get install -y -q --no-install-recommends xvfb xauth libgtk-3-0 libnss3 libgbm1 libxss1 libxtst6 \
  libatk-bridge2.0-0 libdrm2 libxkbcommon0 fonts-noto-cjk || true
apt-get install -y -q --no-install-recommends libasound2t64 || apt-get install -y -q --no-install-recommends libasound2 || true

# Same defaults as .claude/hooks/session-start.sh (which keeps this checkout current per session).
dir="${TIFFIN_PWA_STAGE_DIR:-/opt/pwa-stage}"
repo="${TIFFIN_PWA_STAGE_REPO:-https://github.com/ReliOptic/pwa-stage.git}"
ref="${TIFFIN_PWA_STAGE_REF:-main}"
if [ ! -d "$dir/.git" ]; then
  git clone --depth 1 --branch "$ref" "$repo" "$dir" || echo "[tiffin-cloud] WARN: pwa-stage clone failed"
fi
if [ -d "$dir/.git" ]; then
  (cd "$dir" && npm ci --no-audit --no-fund && npm run build \
    && git rev-parse HEAD > .tiffin-built-sha) || echo "[tiffin-cloud] WARN: pwa-stage build failed"
fi

# Claude Code user settings: sonnet main, opus advisor
mkdir -p "$HOME/.claude"
S="$HOME/.claude/settings.json"
[ -s "$S" ] || echo '{}' > "$S"
jq '. + {model:"sonnet", advisorModel:"opus"}' "$S" > "$S.tmp" && mv "$S.tmp" "$S" || true

echo "[tiffin-cloud] bootstrap done"
exit 0
