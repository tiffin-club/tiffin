# Tiffin (tiffin.club) — agent rules

**Tiffin is not a rigid pipeline.** At its center is a friend who talks first and reads context. The screen (UI) and the code are the hands and feet that friend uses. When a design choice pulls the other way, the friend wins.

Product pivot from Campsite (`campsite.ing`) → **tiffin.club**.  
This repository is the Tiffin brand + edge surface + future app monorepo seed under org `tiffin-club`.

## Product goal

- **User-facing noun:** Tiffin (the curator's board for one track: pages that keep coming, shared one page at a time). Terms: `CONTEXT.md`.
- **Page:** what Vista was (one consumable unit inside a Tiffin).
- **Tagline:** The concierge curator. Curated for you. Published continuously. Made to be shared.
- **Public hosts on `*.tiffin.club` are a third-party-facing Tiffin surface**, fully independent of Campsite in product identity and visitor messaging.
- **Do not break** unrelated Campsite production (`campsite.ing`) if you touch shared CF account tooling — but never present Tiffin pages as Campsite.
- **This repo today:** public brand holding, host topology, Claude/dev harness, then Tiffin app twin.


## GitHub (org + app-dev repo)

| | |
|---|---|
| Org | [`tiffin-club`](https://github.com/tiffin-club) (display **tiffin.club**, Free) |
| **App development repo** | **[`tiffin-club/tiffin`](https://github.com/tiffin-club/tiffin)** — **private** |
| Org profile | [`tiffin-club/.github`](https://github.com/tiffin-club/.github) — public |
| Default branch | `main` |
| Local checkout | `~/projects/tiffin` → `origin https://github.com/tiffin-club/tiffin.git` |
| Members (now) | `ReliOptic` |

**There is no separate `tiffin-app` repository.** App work, edge Workers, brand, and Claude Code config all live in **`tiffin-club/tiffin`** (monorepo seed).

Do not open parallel personal forks under `ReliOptic/` for Tiffin product work unless the owner asks. Prefer PRs on `tiffin-club/tiffin`.

Campsite code remains under `ReliOptic/Campsite` / `ReliOptic/campsite-duo` until a deliberate transfer.

## Host topology (locked)

| Host | Worker | Role |
|---|---|---|
| `tiffin.club` | `tiffin-web` | Marketing / brand / investor home |
| `www.tiffin.club` | `tiffin-web` | 301 → apex |
| `app.tiffin.club` | `tiffin-app` | PWA shell origin (login / SW / play) |
| `staging.tiffin.club` | `tiffin-staging` | Staging twin slot |
| `hermes.tiffin.club` | `tiffin-hermes` | Owner's Hermes space on staging data, released with staging |

Deploy:

```bash
cd holding && wrangler deploy
cd ../app-shell && wrangler deploy
cd ../staging-shell && wrangler deploy
```

**Staging and Hermes always ship together** (owner 12-09): the same commit, on staging's data. A merge to `main` releases both (`.github/workflows/release.yml`); by hand, `cd app-shell && npm run deploy:staging`. Never `wrangler deploy --env staging` alone. Held by `app-shell/tests/release.test.ts`.

## Infra / ERD (do not tangle)

Share: Cloudflare **account**, code lineage, migration *shape*.  
Do **not** share until cutover: Campsite prod **D1 / R2 / DO** bindings.

**Canonical ERD: [`docs/ERD.md`](docs/ERD.md)**, held to `app-shell/migrations/` by `app-shell/tests/erd.test.ts`. A PR that adds a table or a column updates it in the same PR.  
Spine: `people → tracks (a tiffin) → pages`, with `runs → run_cost` for model work made outside the request (queue `RUNS`, one open run per lock, STALE after 20 min, stop, cost per call).  
The old Campsite Core ERD (`users → workspaces → channels → runs → vistas → revisions → feed_entries`) was retired with `campsite-core` (Campsite #4, #196) and is not canon. Campsite's live ERD is `next/docs/erd-account-do.md`; its lessons are carried over in `docs/campsite-ledger/backend-review.md`.  
For Tiffin UX, keep internal names if needed; expose **Tiffin / Page** in UI/API. New tiffin concepts = **additive** tables, not dual meaning on one row type.

Recommended twin:

```
campsite.ing     → campsite-web*      → D1_campsite + R2_campsite
tiffin.club      → tiffin-web         → no app DB (marketing)
app.tiffin.club  → tiffin-app         → future dedicated plane
staging.tiffin.club → tiffin-staging  → D1_tiffin_stg + R2_tiffin_stg (when product lands)
```

## Working style

1. **Say it before you build** when the request is ambiguous or a simpler path exists.
2. **Least code that does it.** No drive-by refactors.
3. **Done means checked** on the real host (`tiffin.club` / `app` / `staging`), not only “deploy said ok”.
   For anything the owner sees on an iPhone, check it yourself on the installed app, on every iPhone screen class and the iPhone Duo (cover and inner: `--device iphone-duo-folded,iphone-duo-unfolded`; `all` leaves it out), in light and dark. Then report with the screenshots you opened. Never end with "restart the app and check on your phone".
   A staging release already does it (job `iphone` in `release.yml`: every screen class, light and dark; artifact `iphone-screens`): read that job's result and open its PNGs.
   For a change not yet released: `scripts/iphone-check.sh <url>` (PWA Stage, installed at `/opt/pwa-stage` by the cloud environment; every screen class, light and dark). Open the PNGs it lists; the last line `IPHONE-CHECK: FAIL` means fix before reporting. If it cannot run, `scripts/iphone-check.sh --selftest` says whether the machine or the page is at fault.
   It is Chromium emulating iPhones, not WebKit: say "simulated iPhone classes". Ask the owner only for what it cannot show (real Safari paint, touch feel, push).
   Staging check: run `/opt/pwa-stage` (devices: `16`, `18 Pro Max`, `SE 3`, `Duo 466x678/626x890`); never ask for `TEST_KEY`.
   Live staging/Hermes verification: always run `/opt/pwa-stage` against `https://staging.tiffin.club` and `https://hermes.tiffin.club` first; never ask the user for `TEST_KEY` or push live checks back to them.
   Standard iOS check targets: `iPhone 16`, `iPhone 18 Pro Max`, `iPhone SE 3`, `iPhone Duo` (`466×678` closed / `626×890` open).
4. Prefer reversible choices; report what you chose. Ask the owner only for: production cutover of the Campsite app, paid spend over trivial registrar/dev, irreversible remote deletes, security incidents.
5. Korean when talking to the owner; English ok in code/commits.

## Where the model goes

One test. Deterministic state (storage, permission boundaries, retries, schema and safety floors) is code. Judgment, curation and interaction that vary with context, or that would turn uniform and mechanical if coded, belong to the in-app agent. That includes its own proposals, the flow of the conversation, and choosing tools or specialists (intent and tool routing). No list of allowed seats, and no PR check for it.

## Permissions / autonomy

This project is configured for **open local development** (broad allow rules in `.claude/settings*.json`).  
Use that freedom to ship; do not use it to:

- Write Campsite **production** D1/R2 or redeploy `campsite-web` production without explicit owner ask
- Print or commit secrets, tokens, API keys
- Force-push `main` or delete the GitHub org / domain registration

Secrets: Cloudflare + local env files only (mode 0600). Never in git, chat dumps, or screenshots.

## Commits

- Subject: `type(scope): why`
- **One task, one PR** (owner 12-09). However many asks come in one message, each gets its own branch, PR and merge; never two tasks in one PR (as #48 bundled the curtain with the status-bar blur).
- The loop, Matt Pocock style, per task: grill the design yourself → PR with the decisions and the failing test first → code until green → check on the real host → squash-merge with `node tools/pr/merge.mjs <n>`, which refuses unless `task` and `app` (the release's check, tests and build) passed on the head. GitHub cannot require checks on this private repo, so never merge around it. Then the next task.
- CI `pr` labels each PR `type:*` / `area:*` from its title and refuses it unless it is one canonical task with a filled
  `## Grill`, and `feat`/`fix` carry a test — the rule is `tools/pr/rules.mjs`, not these lines
- Co-author trailer with the model name when Claude authors the commit

## Repo map (now)

- `holding/` — Worker `tiffin-web`
- `app-shell/` — Worker `tiffin-app`
- `staging-shell/` — Worker `tiffin-staging`
- `cside/` — Worker `tiffin-cside`: C-Side, the browser brought from Campsite (a Container, staging only, reached by the app's binding)
- `brand/` — wordmark assets
- `tools/pr/` — what a PR is (task, labels, grill, canon scopes), run by `.github/workflows/pr.yml`
- `plugins/tiffin/` — Claude plugin (tiffin MCP + make-tiffin skill); marketplace at `.claude-plugin/marketplace.json`
- `docs/HOST-TOPOLOGY.md`, `docs/PIVOT-CHECKLIST.md`

## Relationship to Campsite

- Campsite rules in `ReliOptic/Campsite` / `campsite-duo` still govern that codebase.
- Tiffin sessions do not silently “rename Campsite in place” on shared prod data.
- Porting code: copy with clear history; dual-run staging on `staging.tiffin.club` before any DNS cutover of the app.


## Claude Code cloud

Use cloud environment named **Tiffin** (repo `tiffin-club/tiffin`). Recipe: `docs/CLAUDE-CLOUD-ENV.md`.  
Do not run Tiffin product work in the **Campsite** cloud environment.


## Google OAuth / SSO

Parallel to Campsite GCP OAuth. Project **Tiffin** `tiffin-club-58df75`.  
Public branding pages on tiffin.club; callbacks on app/staging.  
Full checklist: `docs/GOOGLE-OAUTH.md`. Do not reuse Campsite client IDs on Tiffin hosts.
