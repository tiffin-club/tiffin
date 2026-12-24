# admin-worker — admin.tiffin.club

The owner's admin, apart from the app. The app origin (`app.tiffin.club`, `staging.tiffin.club`) carries no `/admin`,
`/admin/app.js` or `/api/admin`; they answer 404 there. This Worker is the only place the panel lives, and it runs on
staging's data (D1 `tiffin-staging`, R2 `tiffin-staging`, the database and bucket `staging.tiffin.club` and
`hermes.tiffin.club` share). Plain ES modules: no build step, no npm dependencies.

## Three gates (none fails open)

1. **Cloudflare Access JWT** (`src/auth.js`), checked here on every request as well as at the edge. The header
   `Cf-Access-Jwt-Assertion` is verified with the team's JWKS (`<ACCESS_TEAM_DOMAIN>/cdn-cgi/access/certs`) using
   Web Crypto (`RSASSA-PKCS1-v1_5` / SHA-256): `alg` must be `RS256`, `kid` must be in the JWKS (one refetch on an
   unknown kid), `iss` must equal the team domain, `aud` must hold `ACCESS_AUD`, and `exp`/`nbf` are checked.
   `ACCESS_TEAM_DOMAIN` or `ACCESS_AUD` empty → **503** for everyone; no token → **401**; anything that does not
   verify → **403**. The Worker also listens on its `workers.dev` name (which Access does not cover), so this gate is
   what stops a direct request there.
2. **Operator whitelist** (`ADMIN_EMAILS`, default `ckiwon7@gmail.com,support@tiffin.club`): a valid Access token for
   any other address is **403**.
3. **Every change is `POST` with `x-tiffin: 1`** (else **403**), and every act writes one `audit_log` row (`actor`,
   `role`, `action`, `target`, `before`, `after`, `place`).

## Routes

| | |
|---|---|
| `GET /` | the panel (CSP: scripts from this origin only, no inline script) |
| `GET /app.js` | its script |
| `GET /api/state?q=&status=&cat=&place=&maker=&sort=&page=&size=` | catalog + summary + categories + review queues + knobs + beat + C-Side |
| `POST /api/action` | one act (below) |

Catalog filters: `q` (title, page id, maker email/name, tiffin), `status` (`all`, `lounge`, `out`, `pinned`, `starter`,
`hidden`, `trash`, `disabled`), `cat` (the page's `feat.cat`), `place` (`''` staging, `hermes`), `maker`, `sort`
(`made`, `views`, `remixes`, `reports`, `title`), `page`, `size` (10–100). Each row carries maker, tiffin, category,
Lounge/hidden/Trash/taken-down state, pin, starter rank, views (`page_views`), remixes (`kept_pages`), open reports
(`page_reports` after the last `page_decisions`) and dates.

## Acts (`POST /api/action`, `x-tiffin: 1`)

| `act` | Body | What it does |
|---|---|---|
| `invite` | `{ email, on }` | let someone who asked from a twin's closed sign-in in (`invites.state`), or not; taking an approval back ends their sessions and AI app tokens |
| `lounge` | `{ page, on }` | out of the Lounge (`lounge_at = NULL`) / back in (`COALESCE(lounge_at, now)`; not when hidden or in Trash) |
| `trash` | `{ page, on }` | to the Trash (`deleted_at`, `deleted_by = 'admin:<email>'`, takes stand on the next take) / back (`deleted_at = NULL`) |
| `pin` | `{ page, on }` | pin to the maker's page / unpin (a pin needs the page in the Lounge; the latest 3 pins of a maker stand) |
| `starter` | `{ page, on, rank }` | set `starter_pages` rank / take off |
| `decide` | `{ page, decision: 'keep' \| 'disable', reason }` | answer a report (`page_decisions`; `disable` sets `pages.disabled_at`, uploads only) |
| `appeal` | `{ page, outcome: 'restore' \| 'uphold' }` | answer a take-down appeal; with two addresses on the whitelist, the other operator reads it (`SAME_REVIEWER`) |
| `upload` | `{ sha, person, outcome: 'allow' \| 'uphold' }` | answer an appealed refused upload (`upload_appeals`) |
| `knob` | `{ key, value }` | set a run-time knob (`settings`), or `value: null` to go back to the deploy/code value |

Knob keys and bounds are `KNOBS` in `src/data.js`, the same list as `app-shell/src/admin/settings.ts`. Settings are
written for the staging place (no `hermes:` prefix), exactly as staging's own panel wrote them.

## Config (`wrangler.toml`)

- `DB` → D1 `tiffin-staging` (`c5b1876d-64ad-4d3a-a615-5308e183a6a4`); `R2` → `tiffin-staging` (appealed uploads' text
  at `appeals/<sha>.txt`).
- Vars: `ADMIN_EMAILS`, `ACCESS_TEAM_DOMAIN` (`https://<team>.cloudflareaccess.com`), `ACCESS_AUD` (Zero Trust →
  Access → Applications → the admin.tiffin.club application → Overview), `APP_ORIGIN` (twin), `CSIDE_DAY_SECONDS`,
  `MAKES_PER_DAY` (staging's deploy values, so the knobs show what staging runs with).
- `workers_dev = true`, `preview_urls = false`; custom domain `admin.tiffin.club`. Deploy: the staging release (`release.yml`), after it migrates
  staging's database; by hand, `cd admin-worker && wrangler deploy`.

## Zero Trust Access

One Self-hosted application for `admin.tiffin.club` with an **Allow** policy listing exactly `ckiwon7@gmail.com` and
`support@tiffin.club`. Its AUD tag goes into `ACCESS_AUD`; the team domain into `ACCESS_TEAM_DOMAIN`. If either is
empty the Worker answers 503 (fail closed) — that is the intended state before the application exists.

## Tests

```bash
node --test admin-worker/tests/worker.test.mjs
```

The repo's CI (`pr` and `release`, the `app` job's `npm test` in `app-shell`) runs the same file after vitest, so the
admin Worker is checked with the app without a workflow change.

Real tiffin migrations in SQLite (`node:sqlite`), real RS256 keys and signed Access tokens: the three gates, the
catalog's search/filter/sort/pagination, the review queues, beat/C-Side/knobs, and every act with its audit row.
