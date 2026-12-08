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
echo "[tiffin-cloud] bootstrap done"
exit 0
