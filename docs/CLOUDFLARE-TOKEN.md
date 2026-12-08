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
