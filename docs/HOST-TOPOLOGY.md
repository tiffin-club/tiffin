# tiffin.club host topology

Accepted 2026-12-08.

| Host | Worker | Role | Header |
|---|---|---|---|
| `tiffin.club` | `tiffin-web` | Marketing / brand / investor home | `x-tiffin-surface: marketing` |
| `www.tiffin.club` | `tiffin-web` | **301 →** `https://tiffin.club/...` | redirect |
| `app.tiffin.club` | `tiffin-app` | PWA app shell origin (login/SW/play) | `x-tiffin-surface: app-shell` |
| `staging.tiffin.club` | `tiffin-staging` | Staging twin slot | `x-tiffin-surface: staging-slot` |
| `hermes.tiffin.club` | `tiffin-hermes` | Owner's space on the staging twin, the agent on their own Hermes; released with staging, behind Cloudflare Access | — |

## Deploy

```bash
cd holding && wrangler deploy
cd ../app-shell && wrangler deploy
cd ../staging-shell && wrangler deploy
```

## hermes.tiffin.club

Added 2026-12-09. `app-shell` `[env.hermes]`: the staging commit and staging's D1/R2, its own runs queue
(`tiffin-runs-hermes`), no cron (staging's keeper keeps the same tiffins). `release.yml` deploys it after staging.

- Gate: Cloudflare Access (Zero Trust) self-hosted app on `hermes.tiffin.club`, Google login, allow only the owner's emails.
- Sign-in inside: add `https://hermes.tiffin.club/auth/google/callback` to the Tiffin OAuth client's redirect URIs.
- The agent: Profile → Hermes, the address and `API_SERVER_KEY` of Hermes Agent's API server (OpenAI-compatible
  `/v1`, port 8642 by default, bound to 127.0.0.1), published over https, e.g. by a Cloudflare Tunnel. Any gateway
  that speaks chat completions works the same (`src/model/agent.ts`).

## Data plane

- Holding/marketing: no app D1
- App/staging: **dedicated** D1/R2/DO when product lands — do not bind campsite prod
- Live product until cutover: `campsite.ing` / `campsite-web*`
