# tiffin.club host topology

Accepted 2026-12-08.

| Host | Worker | Role | Header |
|---|---|---|---|
| `tiffin.club` | `tiffin-web` | Marketing / brand / investor home | `x-tiffin-surface: marketing` |
| `www.tiffin.club` | `tiffin-web` | **301 →** `https://tiffin.club/...` | redirect |
| `app.tiffin.club` | `tiffin-app` | PWA app shell origin (login/SW/play) | `x-tiffin-surface: app-shell` |
| `staging.tiffin.club` | `tiffin-staging` | Staging twin slot | `x-tiffin-surface: staging-slot` |
| `make-staging.tiffin.club` | `tiffin-staging` | Where an AI puts a work up with nobody signed in; nothing of the app is on it | — |
| `hermes.tiffin.club` | `tiffin-hermes` | Owner's space on the staging twin, the agent on their own Hermes; released with staging | — |

## make-staging.tiffin.club

Added 2026-12-29. The same Worker as `staging.tiffin.club`, told apart by its host (`OPEN_HOST`, `app-shell/src/carried/open.ts`). An app
that finds a sign-in announced anywhere on a host starts one, so this host announces none: `GET /` says how in words, `POST /` takes a
work's html, `/mcp` takes it by a connector with no sign-in, `/c/<code>` is a line or a work's next version, and every
other address is a 404. What goes up is a draft (CONTEXT.md, Visit): it is opened and kept on the app's own
host, by the address the answer gives. In an app that shows a view, `/mcp` plays it in the message on tiffin's card, its files from the app's
host, with Save opening that address. `wrangler deploy --env staging` attaches the name. Hermes and production have none.

## hermes.tiffin.club

Added 2026-12-09. `app-shell` `[env.hermes]`: the staging commit and staging's D1/R2, its own runs queue
(`tiffin-runs-hermes`), its own looks, views and words queues (`tiffin-looks-hermes`, `tiffin-views-hermes`, `tiffin-words-hermes`), a clock that does its own work alone (staging's keeps the data the two share). `release.yml` deploys it after staging.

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
  clock keeps what the two share; Hermes's does only what the whole app adds, on its own rows. Migrations run on staging only.
- **Sessions are each host's own.** `tf_sess` never has a `Domain`: a cookie of `tiffin.club` would go to production and
  the marketing home too. To take a person across, `POST /api/auth/handoff {"to":"https://hermes.tiffin.club"}` answers a
  URL good once, for 60 seconds, on that host alone, which signs them in there (`app-shell/src/account/auth.ts`).
- **MCP tokens are each host's own** too: one given out by staging is refused on Hermes, and the other way.
- **`TWIN_SIBLINGS`** (`wrangler.toml`, `[env.staging]` and `[env.hermes]` alone, never production's `[vars]`) names the
  origins a person may be handed to and whose app may read `/api/` with their session
  (`app-shell/src/page/twin-cors.ts`). The origin is matched whole; `*` and `null` are never answered with credentials.
