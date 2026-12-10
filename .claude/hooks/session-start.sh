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

# pwa-stage (iPhone PWA Simulator) for agent screenshots: clone if missing, keep at ref, rebuild on change.
# Never fails the session; see docs/CLAUDE-CLOUD-ENV.md and docs/SCREENSHOTS.md.
sync_pwa_stage() {
  local dir="${TIFFIN_PWA_STAGE_DIR:-/opt/pwa-stage}"
  local repo="${TIFFIN_PWA_STAGE_REPO:-https://github.com/ReliOptic/pwa-stage.git}"
  local ref="${TIFFIN_PWA_STAGE_REF:-main}"
  if [ ! -d "$dir/.git" ]; then
    git clone --depth 1 --branch "$ref" "$repo" "$dir" >&2 || { log "WARN: pwa-stage clone failed ($repo@$ref)"; return 0; }
  else
    git -C "$dir" fetch --depth 1 origin "$ref" >&2 && git -C "$dir" reset --hard FETCH_HEAD >&2 \
      || log "WARN: pwa-stage update failed, using the existing checkout"
  fi
  local want built
  want="$(git -C "$dir" rev-parse HEAD 2>/dev/null || true)"
  built="$(cat "$dir/.tiffin-built-sha" 2>/dev/null || true)"
  if [ -n "$want" ] && { [ "$built" != "$want" ] || [ ! -f "$dir/dist-electron/index.js" ]; }; then
    log "pwa-stage build @ ${want:0:7}"
    (cd "$dir" && npm ci --no-audit --no-fund >&2 && npm run build >&2 && echo "$want" > .tiffin-built-sha) \
      || { log "WARN: pwa-stage build failed"; return 0; }
  fi
  [ -n "${CLAUDE_ENV_FILE:-}" ] && echo "export TIFFIN_PWA_STAGE_DIR=\"$dir\"" >> "$CLAUDE_ENV_FILE"
  log "pwa-stage ${want:0:7} ready at $dir (xvfb=$(command -v xvfb-run >/dev/null && echo yes || echo missing))"
  return 0
}
sync_pwa_stage
# stdout of a SessionStart hook reaches the agent's context (stderr does not): say how to check on iPhones.
echo "[tiffin] To check anything the owner sees on an iPhone: scripts/iphone-check.sh <url> (every screen class, light and dark), open the PNGs it lists, report with them. Not working? scripts/iphone-check.sh --selftest."

log "node=$(command -v node >/dev/null && node -v || echo missing) wrangler=$(command -v wrangler >/dev/null && wrangler --version 2>/dev/null | head -1 || echo missing)"
log "bootstrap done"
exit 0
