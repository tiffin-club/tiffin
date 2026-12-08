# tiffin.club security hardening status

## Done (2026-12-09-ish deploy)

- [x] `workers_dev = false` on `tiffin-web`, `tiffin-app`, `tiffin-staging` → `*.workers.dev` returns **404**
- [x] Security headers on all three public workers: HSTS, CSP, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy
- [x] Staging `x-robots-tag: noindex`

## Blocked without owner / scopes

- [ ] GitHub org **2FA required** — needs `admin:org` (CLI scope) or UI: https://github.com/organizations/tiffin-club/settings/security
- [ ] Secret scanning / Dependabot on private Free org — often needs GH Advanced Security or UI path; Free private branch protection unavailable without Pro
- [ ] Claude cloud env **Tiffin** — form filled; create blocked until **recent login** (`다시 로그인`)

## Owner checklist (UI, ~2 min)

1. https://github.com/organizations/tiffin-club/settings/security → Require two-factor authentication
2. Repo Settings → Code security → enable Dependabot alerts if shown
3. claude.ai/code → finish **Tiffin** cloud environment (see `CLAUDE-CLOUD-ENV.md`) after re-auth
