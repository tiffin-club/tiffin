# Claude Code cloud environment — Tiffin

Create once at [claude.ai/code](https://claude.ai/code) → environment selector → **새 환경**.

## Target settings

| Field | Value |
|---|---|
| Name | **Tiffin** |
| Type | Cloud |
| Repo | **`tiffin-club/tiffin`** only |
| Network | Limited + package managers ON |
| Allowed domains | see list below |
| Setup script | see `docs/cloud-setup.sh` (or paste below) |
| Env vars (non-secret) | see below |

### Allowed domains

```
github.com
*.github.com
api.github.com
raw.githubusercontent.com
objects.githubusercontent.com
*.githubusercontent.com
codeload.github.com
ghcr.io
cloudflare.com
*.cloudflare.com
api.cloudflare.com
dash.cloudflare.com
tiffin.club
*.tiffin.club
workers.dev
*.workers.dev
npmjs.org
*.npmjs.org
registry.npmjs.org
nodejs.org
*.nodejs.org
```

### Env vars

```
TIFFIN_PUBLIC_ORIGIN=https://tiffin.club
TIFFIN_APP_ORIGIN=https://app.tiffin.club
TIFFIN_STAGING_ORIGIN=https://staging.tiffin.club
TIFFIN_GITHUB_REPO=tiffin-club/tiffin
CLAUDE_CODE_ENABLE_PROMPT_SUGGESTION=false
```

### pwa-stage (iPhone PWA Simulator) — always available

Cloud sessions can take iPhone screenshots of Tiffin pages with `ReliOptic/pwa-stage` (Electron under Xvfb).

- Setup script installs Xvfb, Electron libs, Korean fonts, and clones + builds it into `/opt/pwa-stage` (cached with the environment).
- `session-start.sh` fast-forwards it to the configured ref and rebuilds only when the commit changed.
- It is cloned over public HTTPS: the repo must stay **public** (or add a token to the clone URL).
- Optional env vars (defaults shown): `TIFFIN_PWA_STAGE_REPO=https://github.com/ReliOptic/pwa-stage.git`, `TIFFIN_PWA_STAGE_REF=main`, `TIFFIN_PWA_STAGE_DIR=/opt/pwa-stage`. Set `TIFFIN_PWA_STAGE_REF` to a branch to try unmerged work.
- The one-command `shot` CLI lands with the pwa-stage PR "agent-friendly headless screenshot CLI"; until it is merged to the ref, the build works but `npm run shot` does not exist.

### Setup script

See `docs/cloud-setup.sh`. Must exit 0. Repo `npm ci` is also in `.claude/hooks/session-start.sh` when `CLAUDE_CODE_REMOTE=true`.
After editing the environment's setup script or domains in the UI, start a new session so the environment is rebuilt.

### Network secrets (Pro/Max)

Add later via UI (not plain env): `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` if cloud deploys need them.

## After create

1. New session → env **Tiffin** → repo `tiffin-club/tiffin`
2. Confirm SessionStart prints `[tiffin-cloud]`
3. Do not use Campsite cloud env for Tiffin work
