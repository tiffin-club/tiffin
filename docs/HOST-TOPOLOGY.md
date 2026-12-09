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
Open to anyone, like staging; meant for sharing with the Hermes community.

tiffin is a gateway for a person's own Hermes Agent (`app-shell/src/hermes/gateway.ts`, ported from Campsite #306/#309):

- Install on the Hermes machine: `curl -fsSL https://hermes.tiffin.club/hermes/install.sh | sh`. The terminal shows a
  QR; the phone opens it in tiffin and approves; the token lands in the Hermes profile's `.env`. Restart the gateway.
- Outbound only: the plugin (`plugins/hermes/tiffin`) long-polls `/api/channel/updates` and posts answers and pages to
  `/api/channel`. No tunnel, no open port on the Hermes machine, nothing to set up in Cloudflare beyond the Worker's
  custom domain, which `wrangler deploy --env hermes` attaches.
- After changing the plugin: `cd app-shell && npm run hermes` (the worker serves `src/hermes/files.ts`).

## Data plane

- Holding/marketing: no app D1
- App/staging: **dedicated** D1/R2/DO when product lands — do not bind campsite prod
- Live product until cutover: `campsite.ing` / `campsite-web*`
