#!/usr/bin/env bash
# Lightweight Tiffin session banner (local + remote).
set -euo pipefail
cd "${CLAUDE_PROJECT_DIR:-.}"
echo "[tiffin] hosts: tiffin.club (marketing) · app.tiffin.club (PWA) · staging.tiffin.club (staging)" >&2
echo "[tiffin] do not bind campsite prod D1/R2; live app until cutover: campsite.ing" >&2
if [ -d .git ]; then
  echo "[tiffin] branch: $(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo '?') @ $(git rev-parse --short HEAD 2>/dev/null || echo '?')" >&2
fi
# Optional: ensure githooks path if present later
if [ -d .githooks ] && [ "$(git config core.hooksPath 2>/dev/null || true)" != ".githooks" ]; then
  git config core.hooksPath .githooks || true
fi
exit 0
