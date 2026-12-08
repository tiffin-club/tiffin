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

### Setup script

See `docs/cloud-setup.sh`. Must exit 0. Repo `npm ci` is also in `.claude/hooks/session-start.sh` when `CLAUDE_CODE_REMOTE=true`.

### Network secrets (Pro/Max)

Add later via UI (not plain env): `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` if cloud deploys need them.

## After create

1. New session → env **Tiffin** → repo `tiffin-club/tiffin`
2. Confirm SessionStart prints `[tiffin-cloud]`
3. Do not use Campsite cloud env for Tiffin work
