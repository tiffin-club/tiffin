# tiffin ERD (canonical)

This is the data model `tiffin-app` runs on: D1, R2 and one queue. `app-shell/tests/erd.test.ts` holds the Tables section below to `app-shell/migrations/`: every table and every column there is listed here, and nothing else. A PR that adds a table or a column updates this page.

Lineage. Campsite had two ERDs:

- **The Core ERD** (`users → workspaces → channels → runs → vistas → revisions → feed_entries`, `packages/contracts`). It was retired with `campsite-core` (Campsite #4, #196) and is not tiffin's.
- **The live ERD** (`next/docs/erd-account-do.md`, #338). tiffin keeps its lessons, but not its stores:
  - Campsite's camp → episode → run → run_cost maps to tiffin's tracks → pages → runs → run_cost.
  - Campsite kept these in Durable Objects because its release token had no D1 (#47) and KV lost concurrent writes (#202).
  - tiffin has D1. Per-person serialisation comes from D1 transactions and the `runs_open` unique index, not from a DO per person.

## Where things live

| Store | What |
|---|---|
| D1 `DB` (`tiffin-us`, `tiffin-staging`) | every table below; it has read copies near people, and what everyone sees alike is read from the nearest (`src/page/near.ts`) |
| R2 `R2` (`tiffin-us`, `tiffin-staging`) | `pages/{id}/index.html`, `pages/{id}/assets/*`, `pages/{id}/~loop.webp` (its moving cover), `pages/{id}/data.json`, `pages/{id}/data/{sha256}.json` (each version of a page's data), `next/{id}/{name}/*` (a change that has not taken the page's place: its own files alone, src/page/next.ts), `vers/{id}/{content id}` (a page's file as it was before a change overwrote it, kept while a version names it), `photos/*`, `forks/{id}.json` (a Lounge tiffin made someone's own), `runs/{token}/{n}` (what the person attached for a make run, as base64; let go when the run ends), `tongues/{id}/words.json` (the words a page says) and `tongues/{id}/{tongue}.json` (each of them in one tongue; src/tongue/keep.ts) |
| Queue `RUNS` (`tiffin-runs`, `tiffin-runs-staging`) | `{ run }`: one run per message; the run's row is the truth |
| Queue `LOOKS` (`tiffin-looks`, `tiffin-looks-staging`) | `{ look }`: play this kept page now; its `page_checks` row is the truth. `{ go }`: this work's ten minutes are over; its `lounge_auto` row is the truth |
| Queue `VIEWS` (`tiffin-views`, `tiffin-views-staging`) | `{ view, viewer, via, at }`: one view, written to `page_views` up to a hundred at a time |
| Queue `WORDS` (`tiffin-words`, `tiffin-words-staging`) | `{ words, to }`: translate this page now (nothing is sent unless `TRANSLATES` is on), into `to`, the tongue it was opened in, or with none into those its row still waits for. `{ front, to }`: shoot this page's first screen with its words in `to` (src/tongue/front.ts), once for the words it has there (`held` `front:<page>:<to>:<at>`). Its `page_words` row is the truth of both |
| Cron, a quarter past and to, on Hermes alone | hands each of its own tiffins due for keeping to the queue as a keep run (`src/keep/keeper.ts`), and shoots its own pages' dark and moving covers |
| Cron, every 30 minutes | wakes the agents of pages due by their schedule, and closes the wakes nobody answered in a day (`src/page/maintainer.ts`); staging's does it for Hermes too |

## Picture

```mermaid
erDiagram
  people ||--o{ sessions : "signs in"
  people ||--o| plans : "ChatGPT plan"
  people ||--o{ hermes_seats : "own Hermes, by QR"
  people ||--o{ hermes_lines : "talk with their Hermes"
  people ||--o{ talk_lines : "talk with the tiffin agent"
  people ||--o{ tracks : "keeps (a tiffin)"
  tracks ||--o{ pages : holds
  tracks |o--o{ talk_lines : "its own talk"
  tracks |o--o{ hermes_lines : "its own talk"
  pages |o--o{ talk_lines : "its own thread"
  pages |o--o{ hermes_lines : "its own thread"
  tracks ||--o{ alignment : "agreed with its person"
  pages ||--o{ page_state : "per person"
  pages ||--o{ page_seen : "per person"
  pages ||--o{ page_views : "views, once a viewer a day"
  pages ||--o{ own_opens : "opened by its maker, once a day"
  pages ||--o{ page_revisions : "data versions"
  pages ||--o{ page_versions : "every change, to bring back"
  pages ||--o{ page_changes : "one line a change"
  pages ||--o{ rooms : "played together in"
  people ||--o{ rooms : "counted on"
  pages ||--o| page_maintainers : "how it is kept alive"
  pages ||--o{ page_maintainer_triggers : "wakes for its agent"
  people ||--o{ page_maintainer_triggers : "their agent answers"
  page_maintainer_triggers ||--o{ hermes_wakes : "handed to a seat"
  people ||--o{ page_subscriptions : "fixes to their shelf"
  pages ||--o{ page_subscriptions : "fixed by"
  pages |o--o{ pages : "takes of a subject"
  pages ||--o| page_meta : "what it cost and how fast"
  pages ||--o| page_words : "its words in other tongues"
  people ||--o{ marks : "like / favorite / report"
  people ||--o{ comments : "says under a Lounge page"
  comments ||--o{ comment_votes : "thumb up or down"
  comments ||--o{ comment_reports : "reported"
  people ||--o{ runs : "asked for or kept for"
  tracks ||--o{ runs : "keep runs"
  runs ||--o{ run_cost : "each model call"
  runs ||--o{ run_acts : "each change a keeping made"
  runs |o--o| pages : "made"
  people ||--o{ tiffins : "made from a store"
  tiffins ||--o{ published : "publishes"
  people ||--o{ forks : "made a Lounge tiffin theirs"
  people ||--o{ kept_pages : "saved a page (Received)"
  people ||--o{ follows : "follows a maker"
  people ||--o| news_seen : "good news shown"
  people ||--o{ library_stewards : "runs a library"
  people ||--o{ memberships : "pays for"
  people ||--o{ asks : "said to a work"
  pages ||--o{ asks : "was said to"
  asks ||--o{ ask_says : "talked over"
  asks ||--o{ ask_files : "given with"
  pages ||--o{ noticed : "an AI noticed in it"
  people ||--o{ saved_tiffins : "saved a tiffin (Mine)"
  people ||--o{ mine_groups : "their agent grouped Mine"
  tracks ||--o| mine_groups : "stands in"
  people ||--o{ datasets : "rows their pages read"
  datasets ||--o{ dataset_rows : holds
  people ||--o{ hooks : "an API read with no model"
  pages |o--o{ hooks : "its data kept"
  datasets |o--o{ hooks : "its rows kept"
  hooks ||--o{ hook_runs : "the last 50 runs"
  pages ||--o{ page_prints : "printed"
  page_prints ||--o{ page_print_keys : "found by"
  pages ||--o| page_terms : "what its upload said"
  pages ||--o{ page_open_sources : "stands on"
  pages ||--o| starter_pages : "picked as a template"
  tiffins ||--o{ handoffs : "sent a person to its store"
  forks ||--o{ handoffs : "the tap came through"
  apps ||--o{ app_tokens : holds
  people ||--o{ app_tokens : allowed
  people ||--o{ app_pairs : "a code for their agent"
  people ||--o{ app_paused : "switched an app off"
  apps ||--o{ app_paused : paused
  people ||--o{ app_steps : "whose app took it"
  apps ||--o{ app_steps : took
  people ||--o{ event_subs : "whose words it hears"
  apps ||--o{ event_subs : "asked to hear"
  people ||--o{ ask_waits : "whose words it waits for"
  apps ||--o{ ask_waits : "waits"
  people ||--o{ upload_misses : "an upload that did not go up"
  people |o--o{ pair_misses : "a pairing code that let nobody in"
  people ||--o| google_grants : "connects Google Workspace"
```

User-facing words: a **tiffin** is a `tracks` row, and its **pages** are `pages` rows. The `tiffins` table is a store's tiffin (the store add-on, `src/store/`). It keeps its name for now, because it already has data on staging.

## Tables

| Table | Columns | What a row is |
|---|---|---|
| `people` | `id`, `email`, `name`, `picture`, `created_at`, `agreed_at`, `personal`, `about`, `shown_name`, `photo`, `turn`, `only_me`, `agent_at`, `featured`, `agent_note`, `no_spins`, `changes_wait`, `buyer` | a person who joined; `featured` 1 for a Featured account, whose finished works go up as they were made (0111, `src/page/featured.ts`), and `agent_note` what tiffin's operator tells such an account's agents (0112), and nothing in the app sets either; `agent_at`: when their first agent was let in, NULL for a new account that has none yet and is asked for one before it goes on, 0 for whoever was here before that was asked; `turn`: how their pages turn up and down (NULL: the device's own); `only_me` 1 where their new works stay in Mine, and none goes to the Lounge by itself; `no_spins` 1 where their new works open to no spin-offs as they go there (0115, `src/page/door.ts`); `buyer` a random id, made the first time they go to pay, that whoever sells memberships knows them by in place of theirs (0128, `src/membership/polar.ts`) |
| `sessions` | `token_hash`, `person_id`, `expires_at`, `began_at` | a sign-in: `expires_at` thirty days from its last use, moved on once a day at most, and never past a year from `began_at` (NULL: made before 0132, thirty days before its `expires_at`; src/account/auth.ts) |
| `invites` | `email`, `name`, `asked_at`, `state`, `decided_at`, `decided_by` | who asked to be let into a twin from its closed sign-in, one row an address, and the answer (src/account/auth.ts) |
| `held` | `key`, `value`, `expires_at` | a short-lived answer: sign-in state, whether the next sign-in shows Google's account list, OAuth codes, the keeper's wait after a failure, and `tick:<job>`, the lease one tick holds on a job while it runs (src/run/lease.ts) |
| `plans` | `person_id`, `sub`, `email`, `sid`, `access_enc`, `refresh_enc`, `expires_at`, `models`, `status`, `use`, `connected_at` | a person's ChatGPT plan, sealed |
| `hermes_seats` | `hash`, `person_id`, `name`, `seen_at`, `typing_at`, `made_at` | a Hermes Agent connected by QR: its token's hash, the machine's name |
| `hermes_lines` | `n`, `person_id`, `who`, `seat`, `text`, `page_id`, `next`, `at`, `win`, `visual`, `track_id`, `thread_page` | the talk between a person and their Hermes; `n` is the cursor Hermes reads after, `win` the app window it was said in, `visual` a working screen in its answer, `track_id` the tiffin it was said in (NULL: Home), `thread_page` the page it was said over, a thread of that tiffin (NULL: none) |
| `talk_lines` | `n`, `person_id`, `win`, `who`, `text`, `att`, `tap`, `shows`, `at`, `track_id`, `thread_page` | the talk between a person and the tiffin agent, kept 30 days (`TALK_DAYS`, deleted on the keeper's tick): every window reads it after its cursor and skips its own (`win`); each tiffin keeps its own talk (`track_id`, NULL: Home) and each page its own thread in it (`thread_page`, NULL: none) |
| `looks` | `hash`, `result`, `ok`, `at` | what one upload's look found (faults, gates), kept against a hash of its html, its files and the gate's version, so the same upload is never looked at twice (src/make/looks.ts); a refusal is kept a day, a kept page 30 days |
| `spend` | `key`, `day`, `n` | a counter per day: house-rail calls (chat `p:`, making `pm:`), makes, pages; `words` the translations asked for, `words:made` the ones answered, and `words:in` and `words:out` the tokens they read and wrote (src/tongue/keep.ts); `hear:` a person's seconds of speech heard (src/hear/hear.ts); `cside:all` the house's C-Side box seconds, and `cside:make`, `cside:keep`, `cside:covers`, `cside:eyes`, `cside:preview` each use's, and `cside:by:<person>` a person's own, and `cside:app:<name>` what the pages an AI app sent took (src/make/meter.ts) |
| `tracks` | `id`, `person_id`, `key`, `subject`, `field`, `cadence`, `asked`, `made_at`, `asked_at`, `upkeep`, `kept_by`, `kept_at`, `kit`, `seen`, `stance`, `place` | a tiffin: one subject a person keeps coming back to, the expert it is kept as (stance, one line), how it is kept (upkeep: character and sources), what the keeper last saw of each source, and its brand kit; `place`: whose Worker made it, '' the database's own host (production, staging) or `hermes`; a row from before 0064 is '' and may hold pages of either place |
| `pages` | `id`, `track_id`, `made_by`, `title`, `subtitle`, `cover`, `color`, `made_at`, `updated_at`, `hidden_at`, `lounge_at`, `disabled_at`, `origin`, `take_of`, `place`, `link_gen`, `feat`, `deleted_at`, `deleted_by`, `datasets`, `remixed_from`, `mine_hidden_at`, `made_app`, `pinned_at`, `loop`, `copy_of`, `remix_ok`, `dark_at`, `bytes`, `bytes_at`, `remix_asked_at`, `remixed_version`, `start_ms` | a page, a bundle in R2; `remix_ok`: whether others may make spin-offs of it, on as it goes to the Lounge (src/page/door.ts); `remix_asked_at`: when its maker said so themself, or was asked before 2026-12-26, NULL where it only goes with the Lounge; `bytes`: what its html and files weigh, read at `bytes_at` (src/page/weight.ts), so the app fetches a heavy one only on screen; `start_ms`: how long it holds an iPhone's one thread as it starts, as phones timed it (src/page/starts.ts), so one that holds it long starts only once it is on the screen, NULL not timed since it last changed; `feat`: what it is like (kind, hue, dark, motion), read once from its html at upload (src/page/feat.ts), and what it is about as its upload said (`cat` one of twelve categories, the one shown; `tags`; `aud` who it serves), read from its title and subject where none was given (src/page/tags.ts), and carried into its Lounge copy; `hidden_at`: a page made again stepped aside (src/page/make.ts), out of everywhere; `mine_hidden_at`: its owner hid it out of Mine alone (0056, D3), the Lounge and its link keep it; `deleted_at`: it is in the Trash (src/page/trash.ts), put there by `deleted_by` (the person or `app:{name}`): it plays, lists and shares nowhere, comes back whole under the same link, and is erased 30 days on, or sooner by its owner in the app; `lounge_at`: its owner sent it to the Lounge; `disabled_at`: the house took it down, so it plays, lists and shares nowhere; `origin`: who made it, `tiffin`, `hermes`, `app` or `person` (uploaded as it is, said at its foot); `take_of`: the subject's first page this page is another take of (CONTEXT.md Take), same tiffin and maker, never a take of a take; `made_app`: the AI app that put it up, kept as its origin; any app the person let change pages may change it; `pinned_at`: its maker pinned this Lounge work to the top of their @name page, three at most, the latest first (src/page/maker.ts); `loop`: its moving cover (src/page/loop.ts), NULL not tried since its files last changed, '' none, else the mark of `pages/{id}/~loop.webp`; `dark_at`: the `updated_at` its dark front was last settled for (src/page/dark.ts), NULL not looked at | `place`: the Worker it was made on where two share one D1 ('' the D1's own host, 'hermes' hermes.tiffin.club); it plays and lists only there. `link_gen`: the number its shared link's key is signed with (src/page/link.ts): it lives until its owner stops it (negative: stopped), and New link counts it on. `datasets`: the names of the person's datasets it reads, as JSON, NULL for none (src/page/datasets.ts). `remixed_from`: the page it was made from (src/page/remix.ts, or `made_from` of `publish_page` or `update_page`), shown in its Details while that page is up; `remixed_version`: which version of it (src/page/line.ts), NULL not known.
| `page_state` | `page_id`, `person_id`, `state`, `updated_at` | what one person did on one page |
| `page_views` | `page_id`, `viewer`, `day`, `via`, `at` | a view (src/page/views.ts): the page played two seconds or more, once a viewer a day, never its owner's; `viewer`: a person's id, or `v:` and a signed-out visitor's cookie; `via`: `link` or `lounge`; its owner alone sees them (Details) |
| `own_opens` | `page_id`, `day`, `home`, `at` | a page opened in full by its own maker (src/page/views.ts opened), once a day, on the original: never a view, and in none of the numbers its views are in; `home` 1 where the app was on a Home Screen that day, `at` the last that day |
| `paces` | `id`, `at`, `release`, `build`, `device`, `moves` | on a twin alone (src/beat/pace.ts): how fast the app answered a hand on a device, `moves` the times of each press, turn and scroll; `build` the app's own file it ran, `release` the commit that took it. Nobody's name and no work's; kept 30 days |
| `page_seen` | `page_id`, `person_id`, `items`, `at` | what one person last saw of one page: its items then, so what came in since is fresh |
| `page_revisions` | `id`, `page_id`, `sha`, `by`, `at` | one version of a page's data, by content hash |
| `page_versions` | `page_id`, `version`, `title`, `subtitle`, `cover`, `color`, `html_sha`, `sent_sha`, `data_sha`, `files`, `by`, `via`, `message`, `at`, `kept`, `shot`, `model`, `thinking`, `open_source`, `capabilities` | one change to a page (src/page/versions.ts): what it named then (its html, sent html, data and each file by content id, `files` as JSON), who made it (`by`, the person or `app:{name}`; `via` mcp, http, app or system) and its line (`message`); a file overwritten by a change is kept at `vers/{id}/{content id}`; bringing one back is a new version; every one stays until its page is erased; `kept` its maker's mark on one; `shot` tiffin's picture of the page as it then was, by content id; `open_source` the open source it stands on (JSON, `[]` where none was said, NULL where it is not known: a version from before it was kept), the page's own again when it is brought back; `capabilities` what it said it needs of tiffin beyond playing by itself (src/room/limits.ts; a JSON list, NULL where it said nothing), which nothing writes yet |
| `page_changes` | `id`, `page_id`, `place`, `at`, `by`, `via`, `version`, `data_sha`, `line`, `keys`, `moved` | one visible change of a page, appended and never edited: `line` says it in one line of at most 200 characters, `version` the `page_versions` row it made (NULL: its data alone), `data_sha` its data after it, `keys` the data that changed (JSON), `moved` up to three of its plain values as they were and are; `id` is the cursor a shelf reads after |
| `page_maintainers` | `page_id`, `place`, `mode`, `trigger`, `every_s`, `cooldown_s`, `max_daily`, `rewrites_day`, `rewrites_day_key`, `fail_streak`, `state`, `next_at`, `last_checked_at`, `last_rewrite_at`, `last_rewrite_by`, `last_trigger_at`, `last_error`, `created_at`, `updated_at`, `updated_by` | how one page is kept alive under the same id, one row a page: by its pipe (`keep`), by its person's agent (`agent`), by both or `paused`; `trigger` when the agent is woken, `cooldown_s` and `max_daily` how often at most; three wakes in a row that nobody answered set `state` to `breaker` |
| `page_maintainer_triggers` | `id`, `page_id`, `place`, `person_id`, `reason`, `detail`, `state`, `tries`, `delivered_to`, `delivered_at`, `created_at`, `done_at`, `expires_at` | one wake for an agent to rewrite a page: pending, delivered, then done, skipped or expired after a day; a change to the page answers it |
| `page_subscriptions` | `person_id`, `page_id`, `place`, `kind`, `at`, `key_gen`, `seen_change_id`, `seen_at`, `active`, `removed_at`, `muted` | a page a person fixed to their shelf: `seen_change_id` the last `page_changes.id` they saw, so what came after is unread; `key_gen` the link number it was fixed by (`pages.link_gen`), NULL when it needed none; `active` 0 once taken off, kept so the next delta can say so |
| `hermes_wakes` | `id`, `trigger_id`, `seat_hash`, `seat`, `delivered_at`, `seen_at`, `result`, `change_id`, `at` | which Hermes seat a wake was handed to and what came of it; Hermes alone writes and reads it |
| `datasets` | `id`, `person_id`, `place`, `name`, `visibility`, `row_count`, `bytes`, `updated_by`, `created_at`, `updated_at` | a person's named table of rows that several of their pages read (src/page/datasets.ts; hidden since 12-21, owner: shown only where a Worker sets `DATASETS = "on"`), one name a person a place; written only by their agents (MCP); `visibility` `private` (only the owner, playing the page, gets it) or `link` (whoever plays the page); `row_count` and `bytes` (characters of JSON, at most 250 KB) counted from its rows at each write; 20 a person, 2000 rows each |
| `dataset_rows` | `dataset_id`, `row_key`, `data_json`, `updated_at` | one row of a dataset, by key: any JSON of text and numbers, at most 64 KB; a write replaces it whole or takes it out, and no earlier row is kept |
| `hooks` | `id`, `person_id`, `place`, `name`, `kind`, `page_id`, `dataset_id`, `source_url`, `pick_json`, `into_json`, `every_s`, `secret_hash`, `mark_json`, `fails`, `active`, `next_at`, `last_at`, `last_status`, `created_at` | a public JSON API read by plain code, no model, into one page's data or one dataset's rows, never both; retired 12-21 (owner): no code writes it now, `publish_page`'s `keep` does this, and an account's deletion still clears it, and gone with it; `kind` `schedule` (every `every_s`, 1800 at the least, by staging's clock in every place) or `webhook` (`POST /api/hooks/{id}/run` with its key, kept only as `secret_hash`); `mark_json` what was read last (ETag, Last-Modified, hash), so an unchanged answer writes nothing; `active` 0 after five failures in a row, until a run by hand succeeds; ten a person |
| `hook_runs` | `id`, `hook_id`, `status`, `bytes`, `ms`, `error`, `at` | one run of a hook: `changed`, `unchanged`, `skipped` (its page is in the Trash or taken down) or `failed`, with why; the last 50 a hook are kept |
| `page_prints` | `id`, `page_id`, `at`, `mod`, `sample`, `like_of`, `digest` | a print of what a page is made of and when that print first appeared (src/page/origin.ts); its sample is the file `prints/<page_id>/<digest>` (R2), and `sample` is empty but in a row from before, until the clock moves it; `digest`: NULL before it has a file, '' for a page too small to print; `like_of`: the private work it nearly is, told to nobody |
| `page_print_keys` | `h`, `print_id` | the first values of a print's sample, by which near prints are found |
| `page_terms` | `page_id`, `commerce`, `provenance`, `for_whom`, `at`, `repo`, `open_source`, `slides`, `slides_at`, `slides_ok`, `build_meta` | what an upload said of a page beside the page (src/page/terms.ts): what it sells (`commerce`, JSON) and whose work and money is in it (`provenance`, JSON), both said in its Details; `for_whom`: the brief it was made to, read back by its owner's own agent alone and never shown; `repo`: the GitHub repository it is built from (src/page/repo.ts), linked in its Details and told to the AI of whoever goes on from it; `open_source`: the open source it stands on (JSON, `[{name, url, license?}]`), named in its Details and carried on to its spin-offs: that of the version that plays (one said while a change waits stays with the change until it is up); `slides`: how many slides it has and their size (JSON, `{count, width, height}`, src/page/slides.ts), carried on too; `slides_at`: the page's `updated_at` they were last shot for, and `slides_ok` whether each opened by its number then, which is when it is shown as slides; `build_meta`: what the work took to make, as its maker says it (JSON, src/page/build.ts), shown in its Details and carried on to nothing |
| `page_open_sources` | `page_id`, `url`, `name`, `license`, `pos`, `at` | one open source project a page stands on, by its address in lower case (src/page/opensource.ts): the same list as `page_terms.open_source`, normalised so a page is found by what it is built with (the reverse index; `url` is indexed); `name` as its maker called it, `license` as the work states it (NULL where not said), `pos` its place in the list, and from 100 on what tiffin read in the page's own code that the list does not name (src/page/found.ts), which only the reverse index and Details have; a spin-off keeps its original's list, merged by address |
| `public_repos` | `url`, `at` | a public repository GitHub answered for (src/page/listed.ts), by its address in lower case, and when it last did: only what is one is named in a page's list of open source; a no is not kept |
| `library_stewards` | `url`, `person_id`, `repo_id`, `owner_id`, `github_id`, `login`, `role`, `at`, `until`, `words` | who runs an open source project, as GitHub said when they asked (src/page/steward.ts), by the project's address as `page_open_sources` has it: `repo_id`, `owner_id` and `github_id` GitHub's numbers of the repository, of whoever it is under and of the person; `login` their name there; `role` owner, admin or maintain. From `until` on it is as if never said. No token and no address of theirs is kept |
| `memberships` | `id`, `person_id`, `seller`, `tier`, `state`, `until`, `said_at`, `at` | a subscription a person pays for, by its seller's own id (src/membership/tier.ts): `state` active, late, ending or ended, `until` when it is paid up to, `said_at` when the seller says it became so, so an older word never takes the place of a newer. No card, address or amount |
| `rooms` | `id`, `page_id`, `version`, `person_id`, `people`, `opened_at`, `until`, `closed_at` | a room people play one page in together (CONTEXT.md Room, src/room/limits.ts): `page_id` the work (a Lounge copy's room is its original's), `version` the one everyone in it plays, `person_id` whose membership its minutes count on, `people` the most in it at once, `until` when it is over at the latest, `closed_at` when it was (NULL while open). No player is named and nothing said in it is kept. Nothing writes it yet |
| `starter_pages` | `page_id`, `rank`, `at` | a page someone at tiffin picked as a template (src/page/remix.ts): Profile → Templates lists the first eight that are up and whose maker allows spin-offs (`pages.remix_ok`), by `rank` |
| `alignment` | `id`, `track_id`, `who`, `text`, `page_id`, `state`, `made_at` | a line between the curator and the person about one tiffin |
| `marks` | `page_id`, `person_id`, `kind`, `at` | a like, favorite or report |
| `asks` | `id`, `person_id`, `page_id`, `seen_id`, `gen`, `version`, `words`, `at`, `state`, `app`, `taken_at`, `heard_at`, `made_id`, `made_version`, `said`, `ended_at`, `seen_at`, `shown_to`, `shown_at`, `met_at`, `put_at`, `told_app`, `told_at`, `for_app`, `made_next`, `apart`, `from_version`, `model`, `thinking`, `with_id`, `proposed`, `label`, `working`, `working_at`, `asking`, `more_at`, `claim`, `sent`, `sent_at`, `making` | what a person said to a work while it played (CONTEXT.md Ask, src/ask/asks.ts), to the AI of theirs they named (`for_app`; null: whichever comes): `waiting`, `taken` by an AI of theirs, then `done`, `failed` or `stopped`; `page_id` is the work, `seen_id` the page they played it as, `version` the one the ask is about, `made_id` the page that came of it, `made_next` the change it came to while that waits for its owner's word (no `made_version` yet), `apart` the change that stood apart when it was taken, `proposed` 1 where the work proposed the words with tiffin.ask() and the person sent them (src/ask/proposed.ts), `with_id` the other work they put with it, as they were shown it (src/ask/second.ts), `from_version` the earlier version of their own page that was on the stage as they said it, `seen_at` when its person saw it; `shown_to` the maker of the work it was made from, once its person shows it to them (`shown_at`; null taken back), who saw it (`met_at`) or put it away (`put_at`); `model` and `thinking` what the AI that took it, or sent what came, said it runs on, `label` what the work called the control the person pressed (tiffin.ask with a label, 60 letters at most), `working` the AI's own last short line on how its work goes while it has the ask and `working_at` when it said it (take_ask with working); `claim` which taking of it stands, so a session that no longer has it changes nothing; `sent`, `sent_at` and `making` what is being sent for it and the page it is to be, so it comes to one work however often it is sent |
| `ask_says` | `id`, `ask_id`, `app`, `said`, `at` | what was said over an ask after its first words (src/ask/says.ts), in order: the lines of the AI that has it (`app`), and the person's own (`app` NULL); the last hundred of an ask. What its AI asks back stands in `asks.asking` (JSON `{said, answers, at}`) till answered, and `asks.more_at` is when the person last said more, till that AI has read it |
| `ask_files` | `ask_id`, `n`, `say_id`, `name`, `type`, `bytes`, `key` | a picture or a file given with an ask's words, or with later ones (`say_id`); its bytes in R2 at `asks/{ask_id}/{n}`, opened by `key` (src/ask/says.ts given) to the AI that took the ask while it is open and a day after, and gone with the work or the account |
| `noticed` | `page_id`, `app`, `words`, `x`, `y`, `w`, `h`, `seen`, `at`, `put_at` | what an AI of its maker's noticed in a page (CONTEXT.md Notice, src/ask/notice.ts), one an AI a page: the words of what it would do, the point (`x`, `y`) on the screen (`w`, `h`) it was seen on, or neither for the whole page; `seen` is the page as it stood then, a change by its name or its `updated_at`, and it is shown while that stands; `put_at` when the maker put it away |
| `signals` | `person_id`, `page_id`, `read_at`, `used`, `w`, `w_at`, `h`, `left_at`, `done` | a person's own signals on a page (src/marks/signals.ts), one row a person a page, so read and seen follow the person and not the browser: first read, plays of their own page seen, a signed weight as of `w_at` that the device fades, the hour it was last given, when they last left it and whether they stayed to the end; the device works the numbers out, a drag in Mine forgets the weight |
| `ingest_tokens` | `id`, `hash`, `person_id`, `name`, `created_at`, `last_seen_at`, `revoked_at` | a machine credential a person mints for a shortcut or a script that drops things into their journal (src/squirrel/tokens.ts): only the SHA-256 of `tf_ing_…` is kept, shown once; five live at most; `revoked_at` stops it for good |
| `squirrel_items` | `id`, `person_id`, `day`, `source`, `kind`, `captured_at`, `received_at`, `caption`, `text`, `path`, `media_key`, `media_type`, `media_bytes`, `sha256`, `idem`, `status`, `issue_id`, `number`, `error` | one thing dropped into a person's journal (src/squirrel/ingest.ts): a photo, voice memo, note or vault document, in its Seoul `day`; its file is in R2 at `media_key` (`squirrel/{person}/items/{id}/orig.*`), never under a page's assets and never sent out; kept once a day by its bytes; numbered once in its issue and never again; `error` STT_OFF on a memo waiting for words |
| `squirrel_issues` | `id`, `person_id`, `page_id`, `day`, `number`, `state`, `revision`, `title`, `subtitle`, `cover`, `essay_draft`, `essay_edited`, `essay_lang`, `essay_edited_at`, `cost_estimate_micros`, `cost_actual_micros`, `cost_load_tier`, `approved_at`, `audio_sha`, `audio_key`, `audio_ms`, `audio_spoken_from`, `voice_id`, `tts_model`, `error`, `created_at`, `updated_at` | one day's issue of a person's journal (src/squirrel/issues.ts): its number since the first, where the person's approval stands (`state`, `revision` for stale writes), the agent's draft and the person's edit, and from M1 its voice (`audio_*`, `cost_*`); `page_id` is its private page once made (M2) |
| `squirrel_decisions` | `issue_id`, `item_id`, `intent`, `category`, `reason`, `confidence`, `insight`, `source_refs`, `decided_by`, `decided_at`, `corrected_from` | an item's decision in its issue (src/squirrel/decide.ts): the agent's, checked whole by code so every decision but noise names the items it rests on (`source_refs`, JSON); the person's corrections are `human` and an agent's later draft does not overwrite them |
| `squirrel_events` | `n`, `issue_id`, `person_id`, `op`, `actor`, `payload`, `idem`, `at` | what was done to an issue, appended and never changed: compile, draft, and from M1 the person's commands; `n` is the cursor an agent reads after, `idem` a command sent twice is answered once |
| `comments` | `id`, `page_id`, `person_id`, `parent_id`, `text`, `at`, `hearted`, `app`, `answered_in` | what a person says under a Lounge page, an uploaded work (`pg_…`) among them while it is in the Lounge; a reply has its comment's id in `parent_id`, and goes with it; `app` names the agent that wrote it for them, null for their own hand; `hearted` is the heart of the page's maker; `answered_in` is the version of the work that answered it, null until one has |
| `comment_reports` | `comment_id`, `person_id`, `at` | a report of a comment; it stays |
| `page_reports` | `page_id`, `reporter`, `reason`, `note`, `at` | a report of a page with its reason (src/page/report.ts), once a reporter a page; `reporter`: a person's id, or `v:` and a signed-out visitor's cookie; reports after a page's last decision are open, and three open, or one that a child is at risk, hold it out of the Lounge |
| `page_decisions` | `page_id`, `at`, `decision`, `reason`, `by`, `appeal_note`, `appeal_at`, `appeal_state`, `appeal_by`, `appeal_decided_at` | what a person at tiffin decided about a reported page: `keep`, or `disable` (sets `pages.disabled_at`) with the reason; its owner's one appeal (`waiting`, `restored`, `upheld`), read by another person where /admin has more than one |
| `legal_requests` | `id`, `kind`, `page_id`, `url`, `says`, `work`, `acting`, `name`, `email`, `at`, `due_at`, `state`, `decided_at`, `decided_by`, `why`, `pages` | a request to take a page down that the law gives a time for (src/page/legal.ts), sent by anyone: `intimate`, `copyright` or `child`; `id` is its receipt; `pages`: every page taken down for it, copies with it |
| `upload_appeals` | `sha`, `person_id`, `code`, `says`, `note`, `at`, `state`, `decided_by`, `decided_at` | an upload refused by the static purpose check (S3) and appealed with one line; `sha` hashes its html and scripts; `state`: `waiting`, `allowed` (that exact upload goes up when sent again) or `upheld` (final); read when the same upload is sent again (src/page/appeal.ts) |
| `comment_votes` | `comment_id`, `person_id`, `vote` | a thumb up or down on a comment, one per person; its likes are the up votes |
| `runs` | `id`, `person_id`, `kind`, `lock`, `track_id`, `asked`, `state`, `stop`, `steps`, `tiffin`, `page_id`, `code`, `rules`, `release`, `started_at`, `ended_at`, `place` | one piece of model work, made outside the request that asked for it; `place` as in `tracks` |
| `run_cost` | `run_id`, `rail`, `model`, `tokens_in`, `tokens_out`, `searches`, `cost_micros`, `at`, `cache_read`, `cache_write`, `ms`, `first_ms` | what one model call of a run cost tiffin, its input split into fresh, read from the prompt cache and written to it, and how long it took whole and to its first word |
| `page_meta` | `page_id`, `source`, `run_id`, `models`, `turns`, `tokens_in`, `tokens_out`, `cache_read`, `cache_write`, `cost_micros`, `list_micros`, `ms`, `first_ms`, `enriched`, `reported`, `at`, `unchecked`, `gate`, `look_due`, `thinking` | what a page cost to make and how fast, one row a page: made in the app, summed from its run's `run_cost` (`cost_micros` is what tiffin paid, 0 on the person's own plan; `list_micros` the same tokens at list price; `first_ms` until the page could first be opened; `enriched` 1 when a fixed page took the first one's place); made by a connected app, what that app reported of its own work (`reported` 1; `source` names the app); `unchecked` 1 when a page from Hermes or an app was kept on the static gate alone, not played; `gate` the five gates it was kept under, as JSON (src/make/verdict.ts), NULL where it was never judged; `look_due` no longer written (`page_checks` holds the looks pages wait for); `thinking` the thinking level said with each of `models`, a JSON array in their order, NULL where none was said |
| `page_words` | `page_id`, `version`, `engine`, `state`, `asked`, `made`, `goes`, `next_at`, `at` | a page's translations, sent by its maker's agent (src/tongue/sent.ts) or made (src/tongue/keep.ts), one row a page: the version of the page and the engine they are of, `making`, `ready`, or `waiting` for `next_at`; `asked`: the tongues it was opened in that are still to make; `made`: by tongue, how many strings, the page's title and subtitle in it, and `shot`: where its first screen is kept in it, the number of the way the words were laid over it (keep.ts LAID), 0 where there is none to keep; `goes`: how often this version was tried. The words are in R2, and the picture beside them |
| `page_checks` | `page_id`, `state`, `tries`, `next_at`, `paid`, `at`, `found`, `lounge`, `next`, `view`, `eye`, `yours`, `back` | a kept page's look (src/page/checks.ts), still to come or over before the page was kept, one row a page: `waiting`, `passed`, `failed`, or `stuck` when no box answered after every try; `next_at` when it may be played next, moved ahead while one plays it; `at` when it was asked, so what a look finds of a page changed since is dropped; `paid` 1 once counted in its maker's day; `found` what the look says to its maker (JSON says, devices), read by `page_status`; `lounge` 1 while its maker's wish for the Lounge waits for the look to pass; `next` the change the look is at, kept apart at `next/{page}/{name}/` in R2 until it passes (src/page/next.ts), NULL where it is the page as it plays; `yours` 1 while that change waits for its owner's word too (src/page/confirm.ts), `back` the change they undid last, which they can bring back until another comes; `view` the key that opens a stuck page to the person at tiffin who is to say whether it plays; `eye` what they said, `plays` or `fails`, until the app acts on it |
| `lounge_auto` | `page_id`, `state`, `due_at`, `kinds`, `at`, `held` | a work and the Lounge by itself (src/page/byitself.ts), one row a page, none for a page that goes nowhere by itself: `goes` there at `due_at` unless stopped; `asks`, kept in Mine for the `kinds` seen in it (JSON, never its words) until its maker says; `went`; `stopped` by its maker, held on its way with its `due_at` kept, so that `due_at` less `at` is what it had left, until they let it go on or it changes; or by its agent alone, with no word of theirs (`held`: `agent`, `private`); `sent` by its maker |
| `run_acts` | `run_id`, `n`, `what`, `page_id`, `code`, `at` | one change a keeping made while the person was away (patch, add, ask) or the checks refused (refused), in order |
| `tiffins` | `id`, `origin`, `name`, `made_by`, `verified`, `data`, `made_at` | a store's tiffin |
| `forks` | `id`, `person_id`, `tiffin_id`, `name`, `data`, `made_at`, `kept_at` | a Lounge store tiffin a person made their own: a 1:1 copy of what was read and the pages it was published with (in R2 at `forks/{id}.json`, or in `data` without R2), kept up from the store a day apart; it outlives the tiffin it came from |
| `kept_pages` | `person_id`, `page_id`, `at`, `gen` | a page a person saved (Save, once "Make it mine"), from the Lounge or by a shared link: it stands in their Mine under Received as the page itself, while it is in the Lounge or, saved by a link, while that link lives; `gen`: the link number it was saved by (`pages.link_gen`), NULL when saved from the Lounge |
| `news_seen` | `person_id`, `at` | the time of the last good news a person has been shown (src/page/goodnews.ts): nothing at or before it is brought again |
| `follows` | `person_id`, `maker_id`, `at` | a person following a maker (CONTEXT.md Follow), asked by one of the maker's Lounge works: the maker's @name page counts them, and the Lounge brings a followed maker's unread works first for the follower (src/page/maker.ts) |
| `saved_tiffins` | `person_id`, `track_id`, `at` | a tiffin a person saved from the Lounge: its cover stands in their Mine beside their own tiffins and opens on all its Lounge chapters; it copies nothing |
| `mine_groups` | `person_id`, `track_id`, `name`, `pos`, `at` | the group of a person's Mine a tiffin stands in, put there by their own agent (`group_tiffins`, src/page/groups.ts): one group a tiffin, its name on each row; `pos` is where the group stands among the others |
| `handoffs` | `id`, `page_id`, `tiffin_id`, `publisher_id`, `fork_id`, `fork_by`, `person_id`, `url`, `at` | a checkout handoff: a tap on Buy that sent a person to the store's own site (`/go`), kept with the store tiffin, its curator, the fork it came through and whose it is; matched orders are attributed from it, nothing is paid from it |
| `published` | `id`, `tiffin_id`, `person_id`, `pages`, `lead`, `at` | a publish of a store tiffin: the meter brands are billed from |
| `beats` | `name`, `ok`, `code`, `release`, `at` | the system's last beat: each keeper tick reads the weather through the queue and writes it here (`weather`), and each look at a page says whether the browser answered (`looks`, `at` its last answer); `/api/health` reads both |
| `apps` | `id`, `name`, `redirects`, `made_at` | an AI app connected over MCP |
| `app_tokens` | `hash`, `kind`, `person_id`, `app_id`, `expires_at`, `family`, `used_at`, `audience`, `scope` | a token a person let an app hold; `family`: every token from one consent, ended together when a used refresh token comes back; `used_at`: when a refresh token was used, kept a week to see it reused; `audience`: the origin that gave it out, the only one that takes it; `scope`: what the person let the app do, none for a token of before (all) |
| `app_pairs` | `hash`, `person_id`, `expires_at`, `used_at`, `replaced_at` | a one-time pairing code a person hands to an agent that cannot open a sign-in page, as its SHA-256: five minutes, once, the newest unused one alone (`replaced_at`: when a newer one took its place); kept a day past its end, to tell a late agent why (src/connector/pair.ts) |
| `pair_misses` | `id`, `at`, `reason`, `person_id`, `app`, `caller` | a pairing code that let nobody in: why, in one of tiffin's own words; whose, where the code was theirs; the name the agent gave; its network as a hash, for a day, by which guessing is held; never the code (src/connector/pair.ts). Kept 30 days; gone with the account |
| `app_paused` | `person_id`, `app_id` | an app a person switched off: connected still, refused until switched on |
| `event_subs` | `id`, `person_id`, `app_id`, `name`, `kid`, `iv`, `ct`, `made_at`, `checked_at`, `until`, `missed` | an app of a person's that asked to hear at once what they say in tiffin (MCP Events by webhook, src/connector/events.ts), or, `name` call, whose person gave the address that starts its work (src/connector/calls.ts; `checked_at` 0 until a call has got through): where it is called and its key, sealed; gone with the connection |
| `ask_waits` | `hash`, `person_id`, `app_id`, `made_at`, `until`, `seen_at`, `told` | an address an app with none of its own waits at for what the person says in tiffin (src/connector/wait.ts): the hash of its key, till when it opens (a day from when it was last listened at, thirty in all), till when it is listened at or when it last was, and what it was given then, so that an answer that never reached it is given again; gone with the connection |
| `app_steps` | `person_id`, `app_id`, `origin`, `step`, `at`, `n`, `note` | how far a connected AI app has come, a row per step (allowed, renewed, hello, list, done, bad, events, away): when last, how often, a word; never what was sent. Read by the doctor (src/connector/doctor.ts); gone with the connection or the account |
| `upload_misses` | `id`, `at`, `person_id`, `app`, `tool`, `reason`, `size`, `place`, `upload` | an upload over the connector that did not go up: a page or file refused, a put_url that took no file, or an upload begun and never finished (`upload` its id, kept once); `reason`: one of tiffin's own codes; `place` NULL where not known; never what was sent (src/connector/misses.ts). Kept 30 days, at most 200 a person a day; gone with the account |
| `google_grants` | `person_id`, `email`, `scopes`, `access_enc`, `refresh_enc`, `expires_at`, `status`, `use`, `connected_at` | a person's Google Workspace connection: which of Calendar, Drive and Gmail Google granted, tokens sealed, whether it works and whether the agent may read |
| `settings` | `key`, `value`, `set_by`, `set_at` | a setting the owner set (src/admin/settings.ts): laid over the Worker's env on each request, run and tick, so a change needs no deploy; no row, the value in code or wrangler.toml |
| `audit_log` | `id`, `at`, `actor`, `role`, `action`, `target`, `before`, `after`, `place` | what an operator did, a refresh token used twice and an account deleted (src/admin/audit.ts): written only, never changed or deleted |

## A run

How a page is made, or a tiffin is kept (`src/run/runs.ts`; Campsite #160 → #263 → #314 → #315 → #546 → #539 → #595):

1. **Open.** The request, or the cron for a keep, opens a `runs` row on a `lock`:
   - `make:{person}` for what the talk asked: a page into a tiffin (▸), or a tiffin kept from now on (⊕ tracking or travel: its sources proven, its upkeep agreed, its first page, `src/make/maker.ts`);
   - `keep:{track}` for a keeping. A keeping whose sources said nothing new since `tracks.seen` asks no model.

   The `runs_open` unique index allows one open run per lock:
   - The same ask again is the open run.
   - Another ask gets `409 MAKING`.
   - A run open past 20 minutes is closed as `STALE` first.
2. **Queue.** The run's id goes on the queue. The request answers `202` at once.
3. **Work.** The consumer does the work in its own invocation, which has 15 minutes and is billed for CPU, not for waiting on the model. Along the way:
   - Each step goes onto `steps`, at most every 1.5 s.
   - Each model call's tokens and cost go into `run_cost`. A call on the person's own plan costs tiffin 0.
   - It looks at `stop` every 3 s. When the person asks it to stop, it ends the model call.
4. **End.** The run ends, once, as `made` (with `page_id`), `failed` (with `code`) or `stopped`.
   - `rules` names the instructions it ran under (sha256 of `PLAYBOOK`, `MAKE` or `KEEP`).
   - `release` names the commit that ran it.

The app only reads the row (`GET /api/runs/:id`). Closing the app loses nothing, and on opening it picks up the person's runs from the last hour (`GET /api/runs`).

## Backup

- **D1**: Time Travel restores any minute of the last 30 days on Workers Paid, or the last 7 on Free (`wrangler d1 time-travel restore`).
- **R2**: never overwritten for history. A page's file that a change overwrites is kept first at `vers/{id}/` for as long as the page is, and each version of its data is kept by hash.
- **The drill**: `app-shell/scripts/drill.mjs` checks both on a target. It reads the Time Travel bookmark, then checks that every page row's files are in R2.
