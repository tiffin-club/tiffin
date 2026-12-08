# tiffin.club host topology

Accepted 2026-12-08.

| Host | Worker | Role | Header |
|---|---|---|---|
| `tiffin.club` | `tiffin-web` | Marketing / brand / investor home | `x-tiffin-surface: marketing` |
| `www.tiffin.club` | `tiffin-web` | **301 →** `https://tiffin.club/...` | redirect |
| `app.tiffin.club` | `tiffin-app` | PWA app shell origin (login/SW/play) | `x-tiffin-surface: app-shell` |
| `staging.tiffin.club` | `tiffin-staging` | Staging twin slot | `x-tiffin-surface: staging-slot` |

## Deploy

```bash
cd holding && wrangler deploy
cd ../app-shell && wrangler deploy
cd ../staging-shell && wrangler deploy
```

## Data plane

- Holding/marketing: no app D1
- App/staging: **dedicated** D1/R2/DO when product lands — do not bind campsite prod
- Live product until cutover: `campsite.ing` / `campsite-web*`
