# Tiffin (tiffin.club) — agent rules

**tiffin has no agent of its own; it works with yours** (owner, 2026-12-19). A person's own agents make and upload; tiffin keeps, plays and passes on what they make. The curtain is where a person connects those agents (`app-shell/web/src/Connect.tsx`, a dial of their marks that turns on its own); the in-app maker and the Hermes gateway stay only as ordinary uploaders on their own account.

**The name** (owner, 2026-12-23): tiffin is a name. Never translate it, in any language, the owner's Korean
included (write tiffin or 티핀). It is a concierge curator, a very young, very capable French gentleman who
controls everything (`CONTEXT.md` "The name").

Product pivot from Campsite (`campsite.ing`) → **tiffin.club**.  
This repository is the Tiffin brand + edge surface + future app monorepo seed under org `tiffin-club`.

## Product goal

**No other brand, ever:** no document, PR, commit message, UI string or agent guidance names another company's brand or product to compare or describe tiffin; write the kind instead. Exceptions (owner, 2026-12-19): the agents a person can connect, by name, on the connection screen; the agent that uploaded a page, in its Details; and open-source libraries and tools, in advice to an uploader and in [`docs/TECH_CATALOG.md`](docs/TECH_CATALOG.md) (commercial services and competing platforms stay unnamed there too). A code path, file name or identifier that holds a name stays as it is.

- **Audience and language:** Tiffin is for users in the United States. The default language is English, in the UI, the agent's greeting and its replies. The agent follows the user's language: when they write or speak another one it answers in that one, and never announces the switch. UI wording stays English.

- **What tiffin is (2026-12-19, the upload pivot):** "Your agents publish everywhere. tiffin is where you keep and pass them." Any agent, any model, uploads a web app made as html through tiffin's MCP connector instead of deploying it, and one link plays it for anyone. It is neutral to who or what made a work, and it is where a work goes on from one person to the next: anyone its maker allows may make a spin-off of it, and whether the maker takes anything back from one is theirs alone to choose. tiffin runs no agent of its own for this. Terms: `CONTEXT.md` ("Upload and share"); the curator, tracks and upkeep are on hold.
- **Page:** one uploaded web app. No front and back, motion or source link is required of it (advice only). **Mine** is Shared and Received; numbers live only in a page's Details.
- **Platform promises, kept in code:** a link lives until its owner stops it, and an upload can be exported as it was sent and deleted at any time; tiffin's own pages pass the same gate as every upload: what is safe, what plays and what a finger does are checked the same for everyone, with no list of exceptions, and only what is said of the craft differs by account (a Featured account, `CONTEXT.md`); a change to the gate is written in `POLICY_CHANGELOG.md` and never applied to what is already up; the person who uploads owns it, and tiffin takes only what storing, playing and sharing it need.
- **Platform and content never mix:** tiffin.club draws its chrome (header, rail, curtain, ✕, page dots, turn arrows, its glass controls); a page draws only its subject, inside its card. Told, measured and refused in code: `CONTENT_BOUNDARY.md`.
- **Tagline:** Hello people. Upload your things to share with the others via MCP.
- **Public hosts on `*.tiffin.club` are a third-party-facing Tiffin surface**, fully independent of Campsite in product identity and visitor messaging.
- **Do not break** unrelated Campsite production (`campsite.ing`) if you touch shared CF account tooling — but never present Tiffin pages as Campsite.
- **This repo today:** public brand holding, host topology, Claude/dev harness, then Tiffin app twin.


## GitHub (org + app-dev repo)

| | |
|---|---|
| Org | [`tiffin-club`](https://github.com/tiffin-club) (display **tiffin.club**, Free) |
| **App development repo** | **[`tiffin-club/tiffin`](https://github.com/tiffin-club/tiffin)** — **public** ([Elastic License 2.0](LICENSE)) |
| Org profile | [`tiffin-club/.github`](https://github.com/tiffin-club/.github) — public |
| Default branch | `main` |
| Local checkout | `~/projects/tiffin` → `origin https://github.com/tiffin-club/tiffin.git` |
| Members (now) | `ReliOptic` |

**There is no separate `tiffin-app` repository.** App work, edge Workers, brand, and Claude Code config all live in **`tiffin-club/tiffin`** (monorepo seed).

Do not open parallel personal forks under `ReliOptic/` for Tiffin product work unless the owner asks. Prefer PRs on `tiffin-club/tiffin`.

Campsite code remains under `ReliOptic/Campsite` / `ReliOptic/campsite-duo` until a deliberate transfer.

**This repository is public: it holds the app's code and nothing about running the service** (owner, 2026-12-25). Accounts
and access settings, people's addresses, costs, the reasons behind limits, incidents, runbooks and internal screens go to
the owner's private repository, never here: not in a file or a comment, a branch name, a commit message, an issue, a PR or
its pictures. A comment says what the code does, not what went wrong or what it cost. If a task needs such a note, say so
to the owner instead of writing it here.

## Host topology (locked)

| Host | Worker | Role |
|---|---|---|
| `tiffin.club` | `tiffin-web` | Marketing / brand / investor home |
| `www.tiffin.club` | `tiffin-web` | 301 → apex |
| `app.tiffin.club` | `tiffin-app` | PWA shell origin (login / SW / play) |
| `staging.tiffin.club` | `tiffin-staging` | Staging twin slot |
| `make-staging.tiffin.club` | `tiffin-staging` | Where an AI puts a work up with nobody signed in (`app-shell/src/carried/open.ts`) |
| `hermes.tiffin.club` | `tiffin-hermes` | Owner's Hermes space on staging data, released with staging; the agent version, with what is asked for it alone |

Deploy:

```bash
cd holding && wrangler deploy
cd ../app-shell && wrangler deploy
cd ../staging-shell && wrangler deploy
```

**Staging and Hermes always ship together**: the same commit, on staging's data. A merge to `main` releases both (`.github/workflows/release.yml`); by hand, `cd app-shell && npm run deploy:staging`. Never `wrangler deploy --env staging` alone. Held by `app-shell/tests/release.test.ts`.

**Hermes is the agent version; staging is the product without agents** (owner, 2026-12-21). What goes to staging goes to Hermes; what the owner asks for on Hermes alone stays off staging. It ships in the same commit, in the whole app that Hermes alone runs (`app-shell/src/worker.ts`); staging and production run the core (`app-shell/src/core.ts`), and `app-shell/tests/core.test.ts` holds that nothing of it is in there.

## Infra / ERD (do not tangle)

Share: Cloudflare **account**, code lineage, migration *shape*.  
Do **not** share until cutover: Campsite prod **D1 / R2 / DO** bindings.

**Canonical ERD: [`docs/ERD.md`](docs/ERD.md)**, held to `app-shell/migrations/` by `app-shell/tests/erd.test.ts`. A PR that adds a table or a column updates it in the same PR.  
Spine: `people → tracks (a tiffin) → pages`, with `runs → run_cost` for model work made outside the request (queue `RUNS`, one open run per lock, STALE after 20 min, stop, cost per call).  
The old Campsite Core ERD (`users → workspaces → channels → runs → vistas → revisions → feed_entries`) was retired with `campsite-core` (Campsite #4, #196) and is not canon. Campsite's live ERD is `next/docs/erd-account-do.md`.  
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
   For a change to what the owner sees on an iPhone (“Check as much as the change touches” below says how much), check it yourself on the installed app, on every iPhone screen class and the iPhone Duo (cover and inner: `--device iphone-duo-folded,iphone-duo-unfolded`; `all` leaves it out; and the inner display stood upright, which many people use: `--device iphone-duo-unfolded --orientation landscape`, 669x951), in light and dark. Then report with the screenshots you opened. Never end with "restart the app and check on your phone".
   A staging release already does it (jobs `iphone` and `iphone-webkit` in `release.yml`: every screen class and the Duo, light and dark; artifacts `iphone-screens-*`): read their results and open their PNGs.
   For a change not yet released: `scripts/iphone-check.sh <url>` (PWA Stage, installed at `/opt/pwa-stage` by the cloud environment; every screen class, light and dark). Open the PNGs it lists; the last line `IPHONE-CHECK: FAIL` means fix before reporting. If it cannot run, `scripts/iphone-check.sh --selftest` says whether the machine or the page is at fault.
   It also runs the keyboard check (`tools/iphone/keyboard.mjs`: the visible area shrunk as a phone's keyboard shrinks it, 390x844 to 390x500 and the other classes; the page is the real bundle, signed out): the line where a person says what to change must rest on the keys, with Send and Back in sight. `TIFFIN_KEYBOARD_CHECK=0` leaves it out.
   **Check as much as the change touches, and no more.** Run the unit test of the area you changed, then one smoke: `scripts/iphone-check.sh <url> --smoke` (one phone, dark, no keyboard sweep; `TIFFIN_KEYBOARD_CHECK=1` only when the line (`Talk.tsx`) or keyboard code changed). Do not repeat the full class, WebKit or PWA sweep for a change that is not UI (backend, logic, tests, docs), nor after every fix of a UI one: run the full sweep once, for a change that moves layout across screens. The staging release's `iphone`, `iphone-webkit`, `keyboard` and `signed-out` jobs run only when a UI file changed since what staging runs (`tools/iphone/ui-changed.mjs`), so a merge that is not UI is not swept there either. Report the unit test, the smoke screen you opened, and what you did not sweep.
   It is Chromium emulating iPhones, not WebKit: say "simulated iPhone classes". Ask the owner only for what it cannot show (real Safari paint, touch feel, push).
4. Prefer reversible choices; report what you chose. Ask the owner only for: production cutover of the Campsite app, paid spend over trivial registrar/dev, irreversible remote deletes, security incidents.
5. Korean when talking to the owner; English ok in code/commits.
6. **Do all of it at once.** When several options or fixes do not exclude each other, apply them all in the same run (independent calls together, parallel branches, still one task per PR) instead of asking which comes first. Never end a turn with "which one first?" or "shall I go to the next step?"; when a step fails, fix it and keep going. Ask only when two options truly exclude each other, with your pick and why, or for the exceptions in 4 (owner, 2026-12-21).
7. **Archive only when nothing is left.** Never ask to archive or close the session while any work remains: an open or unmerged PR, a release not yet checked, a follow-up you found, a before/after not yet shown. Do those first, on your own. Ask about archive once, at the very end, with the before/after, when there is truly nothing left to do (owner, 2026-12-21).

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
- **One task, one PR**. However many asks come in one message, each gets its own branch, PR and merge; never two tasks in one PR (as #48 bundled the curtain with the status-bar blur).
- The loop, Matt Pocock style, per task: grill the design yourself → PR with the decisions and the failing test first → code until green → check on the real host → squash-merge with `node tools/pr/merge.mjs <n>`, which refuses unless `task` and `app` (the release's check, tests and build) passed on the head. Never merge around it. Then the next task.
- CI `pr` labels each PR `type:*` / `area:*` from its title and refuses it unless it is one canonical task with a filled
  `## Grill`, and `feat`/`fix` carry a test — the rule is `tools/pr/rules.mjs`, not these lines
- Co-author trailer with the model name when Claude authors the commit
- **A UI, touch, gesture, sheet or animation PR passes the checklist in [`docs/INTERACTION_SPEC.md`](docs/INTERACTION_SPEC.md) §5** before it merges: the Stage's two states (A browse, B Focus), 44 px targets, `touch-action`, `overscroll-behavior: contain`, `prefers-reduced-motion`, a button and a key for every gesture, safe area. Say in the PR's `## Checked` which boxes it touched and how they were checked.

## Repo map (now)

- `holding/` — Worker `tiffin-web`
- `app-shell/` — Worker `tiffin-app`
- `staging-shell/` — Worker `tiffin-staging`
- `cside/` — Workers `tiffin-cside` (staging) and `tiffin-cside-production`: C-Side, the browser brought from Campsite (a Container, reached by the app's binding)
- `bell/` — Workers `tiffin-bell` (staging) and `tiffin-bell-production`: a bell a person, held by an AI app of theirs that waits and rung as they speak (reached by the app's binding)
- `brand/` — wordmark assets
- `tools/sound/` — `ingest-suno.mjs`: a sheet of sounds (one WAV) split, levelled and placed in `app-shell/web/public/sounds/`, and the catalog's `PRESENT` updated
- `tools/mcp-doctor/` — the connector asked step by step by the official MCP client: `node tools/mcp-doctor/run.mjs --base <origin>`. Run it first when someone's AI app has no tiffin tools; their own app's side is `/mcp/doctor`
- `tools/pr/` — what a PR is (task, labels, grill, canon scopes), run by `.github/workflows/pr.yml`
- `plugins/tiffin/` — source of the Claude plugin (tiffin MCP, make-page, see-it-play, the craft skills). People install it from the public `tiffin-club/tiffin-plugin`, which copies each release by itself; never edit it there. How: `plugins/tiffin/README.md`
- `docs/HOST-TOPOLOGY.md`

## Relationship to Campsite

- Campsite rules in `ReliOptic/Campsite` / `campsite-duo` still govern that codebase.
- Tiffin sessions do not silently “rename Campsite in place” on shared prod data.
- Porting code: copy with clear history; dual-run staging on `staging.tiffin.club` before any DNS cutover of the app.


## Claude Code cloud

Use cloud environment named **Tiffin** (repo `tiffin-club/tiffin`). Recipe: `docs/CLAUDE-CLOUD-ENV.md`.  
Do not run Tiffin product work in the **Campsite** cloud environment.


## Google OAuth / SSO

Callbacks are on each host's own origin (`/auth/google/callback`, `/auth/google/workspace/callback`). Do not reuse Campsite client IDs on Tiffin hosts.
