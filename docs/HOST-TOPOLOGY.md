# tiffin.club host topology

Accepted 2026-12-08.

| Host | Worker | Role | Header |
|---|---|---|---|
| `tiffin.club` | `tiffin-web` | Marketing / brand / investor home | `x-tiffin-surface: marketing` |
| `www.tiffin.club` | `tiffin-web` | **301 →** `https://tiffin.club/...` | redirect |
| `app.tiffin.club` | `tiffin-app` | PWA app shell origin (login/SW/play) | `x-tiffin-surface: app-shell` |
| `staging.tiffin.club` | `tiffin-staging` | Staging twin slot | `x-tiffin-surface: staging-slot` |
| `hermes.tiffin.club` | `tiffin-hermes` | Owner's space on the staging twin, the agent on their own Hermes; released with staging and open as it is (no Cloudflare Access) | — |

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

## The twins, one with the other

`staging.tiffin.club` and `hermes.tiffin.club` share one D1 and one R2, and a Google account is the same person on both.

- **What each may touch.** A row made on Hermes has `place = 'hermes'`; staging's is `''`. A page, a tiffin or a run of the
  other place answers `NOT_FOUND`, in the app, by MCP and to a Hermes seat (`app-shell/src/page/place.ts`). Staging's
  clock alone keeps both; Hermes has no cron. Migrations run on staging only.
- **Sessions are each host's own.** `tf_sess` never has a `Domain`: a cookie of `tiffin.club` would go to production and
  the marketing home too. To take a person across, `POST /api/auth/handoff {"to":"https://hermes.tiffin.club"}` answers a
  URL good once, for 60 seconds, on that host alone, which signs them in there (`app-shell/src/account/auth.ts`).
- **MCP tokens are each host's own** too: one given out by staging is refused on Hermes, and the other way.
- **`TWIN_SIBLINGS`** (`wrangler.toml`, `[env.staging]` and `[env.hermes]` alone, never production's `[vars]`) names the
  origins a person may be handed to and whose app may read `/api/` with their session
  (`app-shell/src/page/twin-cors.ts`). The origin is matched whole; `*` and `null` are never answered with credentials.
- **Google sign-in on Hermes** needs `https://hermes.tiffin.club/auth/google/callback` among the OAuth client's
  Authorized redirect URIs (`docs/GOOGLE-OAUTH.md`). It is set by hand in Google Cloud; no code or release can check it.
  Missing, Google answers `redirect_uri_mismatch`.

## Data plane

- Holding/marketing: no app D1
- App/staging: **dedicated** D1/R2/DO when product lands — do not bind campsite prod
- Live product until cutover: `campsite.ing` / `campsite-web*`
