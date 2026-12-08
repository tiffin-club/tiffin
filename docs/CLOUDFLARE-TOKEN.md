# Cloudflare token for Tiffin (no secret values here)

## Created resources (Campsite D1/R2 NOT used)

| Resource | Name | ID |
|---|---|---|
| D1 | `tiffin-staging` | `c5b1876d-64ad-4d3a-a615-5308e183a6a4` |
| D1 | `tiffin` | `5ac0f5d7-b4aa-4dbd-bf36-70eb75eb8e23` |
| R2 | `tiffin-staging` | name binding |
| R2 | `tiffin` | name binding |
| API token name | `tiffin-deploy-r2-final` | (value only in GH secret / local `.secrets/`) |
| Account ID | | `694f1b84cf94081d209cff8c612d51fc` |
| Zone | `tiffin.club` only on token zone policy | |

## Where the token lives

- GitHub repo `tiffin-club/tiffin` secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`
- Local (gitignored): `.secrets/cf_api_token` (mode 600) for one-time handoff to Claude Code secure form if needed
- **Never** paste into chat, PR, or screenshots

## Claude Code cloud / staging handoff

Tell the agent: use GH secrets or ask owner for secure-form paste of `CLOUDFLARE_API_TOKEN`.  
Deploy target: **staging.tiffin.club** / Worker `tiffin-staging` with dedicated D1/R2 above.

## Release (`.github/workflows/release.yml`)

Like Campsite's release: every merge to `main` that touches `app-shell/` goes to **staging.tiffin.club**.  
Production is by hand: Actions → *tiffin release* → Run workflow → `production`. It ships exactly the commit staging runs (read from `https://staging.tiffin.club/api/health`), then `tiffin.club` (holding) too.

Each run: `npm ci` → check → test → build → D1 migrations (remote) → Worker secrets that are set → `wrangler deploy --var RELEASE:<sha>` → the host's `/api/health` must answer with that commit.

### Token permissions (`CLOUDFLARE_API_TOKEN`)

- Account: Workers Scripts Edit, D1 Edit, Workers R2 Storage Edit, Account Settings Read
- Zone `tiffin.club`: Workers Routes Edit, DNS Edit, Zone Read

### GitHub → Settings → Environments

Make two environments, `staging` and `production`. Each holds:

| Secret | staging | production |
|---|---|---|
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | ✓ (or repo-level) | ✓ (or repo-level) |
| `STAGING_PASS` | ✓ | — |
| `ANTHROPIC_API_KEY` | ✓ | ✓ |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (Tiffin client, callbacks on app + staging) | ✓ | ✓ |
| `OPENAI_SIWC_CLIENT_ID`, `OPENAI_SIWC_CLIENT_SECRET` | optional | optional |
| `VAULT_SECRET` | ✓ | ✓ (different value) |

A secret left out is not written, so one set on the Worker by hand stays. Add a required reviewer on `production` if a second click before going live is wanted.
