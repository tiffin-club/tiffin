# Making a page: speed, fixes and what was measured (2026-12-11)

One session's record (PRs #321, #323, #325, #347, #353), measured on staging. The pipeline is `makePage` in `app-shell/src/page/make.ts`: Haiku lens and scout → Opus work order (SPEC) → Sonnet build (WRITE) → order check (`breaks`) → C-Side look and critic (`refine`, `src/make/critic.ts`) → publish.

## What changed

| PR | Change | Why |
|---|---|---|
| #321 | The build call runs at `effort: 'low'` (the write tier's default was medium; Sonnet's own default is high) | Thinking took most of the build: first text came at 150 s of 198 s |
| #323 | `mend`: a fault is fixed first by a patch (`PATCH`, `{"edits":[{"find","replace"}]}`, effort low), and only rebuilt whole if the patch does not apply or the page then misses its order | A whole rewrite per fault took 235 s |
| #325 | The progress card shows seconds since the stage began (`doingOf`, `web/src/doing.ts`), and a write step replaces the one before it instead of stacking (`teller`, `src/run/runs.ts`) | The wait looked frozen. This hides nothing; it only shows the wait |
| #347 | Each `mend` fix (the order check and the critic's rounds) logs `page.patch` `{run, at, faults, model, ms, chars, ok, why, rebuilt}`; `patchOf` says why a patch failed (not JSON, no edits, a `find` not on the page exactly once, the page not whole) | A failed patch left no reason |
| #353 | The first page the look can keep is published at once (`page.shown`, `runs.page_id` via `showing`); the critic keeps working, and its fixed page replaces the shown one under the same link (`replaceHtml`, `src/page/bundle.ts`, logs `page.replaced`). If the fix fails, the shown page stays | A person waited through every critic round for a page that was already fit to show |

Later PRs from other sessions build on this: #359 stores per page its cost, speed and whether a fixed page took the first one's place; #361/#367/#370 extend the stage floor and C-Side play to pages made in one call; #369 lifts the per-person share for the owner and on staging/Hermes.

## Measured runs (staging, one brief, same order)

| Run | Code | Total | Order (Opus) | Build (Sonnet) | Fixes | Result | Cost |
|---|---|---|---|---|---|---|---|
| v8 | before #321 | 540 s | 57 s, $0.27 | 198 s, first text 150 s | whole rebuild 235 s | made | $0.68 |
| v9 | #321 + #323 | 238 s | 91 s, first text 58 s, $0.35 | 42 s, first text 1.3 s | order: patch 4 s, held. Critic: patch 4.5 s failed, rebuild 43 s failed | PAGE_FAILED (critic majors: back text overlapping, crowded table, low contrast, 11 px captions) | $0.60 |
| v10 | as v9 | 16 s | – | – | – | HOUSE_LIMIT (see below) | $0 |
| v11 | #347 + #353 | 232 s | 102 s, first text 68 s, 10k tokens, $0.39 | 51 s, first text 1.4 s | order: patch 3.9 s failed, whole rebuild 57 s still off its order | PAGE_FAILED at the order check; never reached the look, so nothing was shown | $0.62 |

What this shows: the build is now ~50 s with first text at ~1.4 s (goal: under 60 s, met). The **Opus work order is now the slowest and costliest step** (91–102 s and $0.35–0.39 in v9/v11, about 60% of the run's cost; it was 57 s and $0.27 in v8, so it varies with the order it writes). A patch is quick (~4 s) but has failed on structural faults; then the whole rebuild still runs.

**Not yet observed live:** `page.shown` and `page.replaced` (v11 failed before the look), and the reason v11's patch failed: `wrangler tail tiffin-staging` captured no queue-consumer log for the run. Tests hold these paths (`tests/maker.test.ts`, `tests/critic.test.ts`); the live check is still owed.

## Constraints found

- **House share per person:** `PER_PERSON = 60` model calls per person per UTC day (`HOUSE_PER_PERSON`) and `PER_DAY = 3000` for everyone (`HOUSE_PER_DAY`, `HOUSE_FULL`), counted in `spend` (`p:<person>`, `all`) in `src/model/rails/house.ts`. A refused call still counts. The runs above made 6–8 model calls each (`run_cost`), so about 7–10 makes a person a day. v10 hit it before #369; since #369 the per-person share is lifted on staging and Hermes (`HOUSE_UNLIMITED = "*"` in `wrangler.toml`) and for addresses set on production. It still holds for everyone else on production, and the day share holds everywhere.
- **A run cloned from someone's run spends that person's share and writes into their runs.** Verification by re-queuing the owner's run used up the owner's day (v10). Verify on a test person instead (`test-…@staging.tiffin.club`), with a fresh `asked` that carries no other person's track.
- **`wrangler tail` misses queue-consumer logs** (v11: 2.5 MB captured, zero lines for the run). Read `run_cost` and `runs` in D1 for timings; for the log events, a durable log sink is needed.
- **Concurrent merges cancel the staging release.** Wait for a successful `Release staging` whose head contains the merge commit before checking.
- **Spend:** about $5.4 of model calls across v1–v11.

## Open

1. Observe `page.shown` / `page.replaced` on a run that reaches the look.
2. Why order-stage patches fail on v11-like faults (needs the `page.patch` line; see the tail limit above).
3. The Opus order step: the next place to cut time and cost.
4. Progress labels are English; #302 (talk restore) still unchecked on staging by sign-in.
