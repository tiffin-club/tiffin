#!/usr/bin/env bash
# Tiffin SessionStart — local banner always; cloud bootstrap when CLAUDE_CODE_REMOTE=true
set -euo pipefail
cd "${CLAUDE_PROJECT_DIR:-.}"

echo "[tiffin] github: tiffin-club/tiffin (private app-dev monorepo) · org https://github.com/tiffin-club" >&2
echo "[tiffin] hosts: tiffin.club · app.tiffin.club · staging.tiffin.club (public Tiffin surface, independent of campsite.ing)" >&2
if [ -d .git ]; then
  echo "[tiffin] branch: $(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo '?') @ $(git rev-parse --short HEAD 2>/dev/null || echo '?')" >&2
  remote=$(git remote get-url origin 2>/dev/null || true)
  echo "[tiffin] origin: ${remote:-unset}" >&2
fi

# Local sessions: stop here
if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then
  exit 0
fi

log() { echo "[tiffin-cloud] $*" >&2; }
log "remote session bootstrap"

# githooks if present
if [ -d .githooks ] && [ "$(git config core.hooksPath 2>/dev/null || true)" != ".githooks" ]; then
  git config core.hooksPath .githooks || true
fi

# npm deps when package-lock exists
if [ -f package-lock.json ]; then
  stamp=node_modules/.tiffin-session-lock-sha
  want="$(sha256sum package-lock.json | cut -d' ' -f1)"
  if [ "$(cat "$stamp" 2>/dev/null || true)" != "$want" ]; then
    log "npm ci"
    npm ci --no-audit --no-fund >&2 || npm install --no-audit --no-fund >&2 || log "WARN: npm install failed"
    echo "$want" > "$stamp" || true
  else
    log "node_modules up to date"
  fi
else
  log "no package-lock.json yet (edge workers only) — skip npm ci"
fi

# wrangler for deploys from cloud (best-effort)
if ! command -v wrangler >/dev/null 2>&1; then
  log "installing wrangler"
  npm install -g wrangler@4 >&2 || log "WARN: wrangler global install failed"
fi

log "node=$(command -v node >/dev/null && node -v || echo missing) wrangler=$(command -v wrangler >/dev/null && wrangler --version 2>/dev/null | head -1 || echo missing)"
log "bootstrap done"
exit 0
