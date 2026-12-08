# campsite.ing → tiffin.club pivot checklist

Date: 2026-12-08 KST  
Source strategy: ChatGPT https://chatgpt.com/c/6b17f046-b4a4-83e8-a5fc-4f892712142f (TIFFIN: 살아 있는 매거진)

## Done today

- [x] GitHub org **tiffin-club** (display **tiffin.club**), Free plan
  - https://github.com/tiffin-club
  - Logo avatar = owner monochrome wordmark
  - Repos: `tiffin-club/tiffin` (private), `tiffin-club/.github` (public)
- [x] Domain **tiffin.club** registered (Cloudflare Registrar)
  - orderId `9ed6b85a-e8bd-4ba8-bfc9-4928051e3a85`
  - Status Active, expires Dec 8, 2027, auto-renew on
  - $25.20 yr1 / $15.20 renew

## AS-IS (do not break)

| Surface | Current |
|---|---|
| Prod | `campsite.ing` → Worker `campsite-web` |
| Staging | `staging.campsite.ing` → `campsite-web-staging` |
| Demo / Ops | `demo.campsite.ing` / `ops.campsite.ing` |
| CF Account | `694f1b84cf94081d209cff8c612d51fc` |
| workers.dev | `campsite-r55.workers.dev` |
| Code | `ReliOptic/Campsite` + live duo `ReliOptic/campsite-duo` |
| OAuth | GCP Campsite `tidal-datum-408505` |
| Hermes | `CAMPSITE_*` keys |
| Claude MCP | `https://campsite.ing/mcp` |

## Rename map (UX first)

Campsite→Tiffin · Camp→Tiffin · Vista→Page · Camp Agent→Tiffin Agent

## Cutover order

### P0 Identity
- [x] Org + domain + logo
- [x] Holding page on tiffin.club via Worker `tiffin-web` (apex + www)
- [ ] Org 2FA required
- [ ] GitHub Team before private env-secret transfers

### P1 Staging twin
- [ ] `tiffin-web-staging` + `staging.tiffin.club`
- [ ] GH Actions secrets under org
- [ ] OAuth redirects dual-run
- [ ] MCP dual connectors

### P2 Prod (owner gate)
- [ ] Staging E2E on tiffin.club
- [ ] Dual-run then 301 campsite.ing → tiffin.club
- [ ] support@tiffin.club / branding

### P3 Surface rename
- [ ] UI copy, skills, Hermes env alias, memory work page

## Do not
- Break live campsite.ing
- Transfer Campsite repo before Team/env plan
- Drop dual-run early


## Live surfaces (2026-12-08)

| Host | Worker | Status |
|---|---|---|
| https://tiffin.club | `tiffin-web` | holding 200 |
| https://www.tiffin.club | `tiffin-web` | holding 200 |
| https://tiffin-web.campsite-r55.workers.dev | `tiffin-web` | holding 200 |
| Version | `d010b6fa-20a2-43cf-9de5-471236b9c1f4` | |

Source: `holding/` in this repo. Deploy: `cd holding && wrangler deploy`.
