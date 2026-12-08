#!/usr/bin/env bash
# Lightweight Tiffin session banner (local + remote).
set -euo pipefail
cd "${CLAUDE_PROJECT_DIR:-.}"
echo "[tiffin] github: tiffin-club/tiffin (private app-dev monorepo) · org https://github.com/tiffin-club" >&2
echo "[tiffin] hosts: tiffin.club (marketing) · app.tiffin.club (PWA) · staging.tiffin.club (staging)" >&2
echo "[tiffin] public surface is independent of campsite.ing; do not bind campsite prod D1/R2 to tiffin hosts" >&2
if [ -d .git ]; then
  echo "[tiffin] branch: $(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo '?') @ $(git rev-parse --short HEAD 2>/dev/null || echo '?')" >&2
  remote=$(git remote get-url origin 2>/dev/null || true)
  echo "[tiffin] origin: ${remote:-unset}" >&2
fi
if [ -d .githooks ] && [ "$(git config core.hooksPath 2>/dev/null || true)" != ".githooks" ]; then
  git config core.hooksPath .githooks || true
fi
exit 0
