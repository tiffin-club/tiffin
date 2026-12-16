# Interaction spec (docs/INTERACTION_SPEC.md) — before / after on staging

staging.tiffin.club, 390×844, DPR 2, `hasTouch`, real CDP touch; fixture `pg_*` pages through `ctx.route` with the bridge
built from the commit staging serves. Chromium, not WebKit.
Before: `d2ef35b` (#604). After: `628de58` (#608, #612, #613, #616, #617, and #620 from another session).
Again: `cd app-shell && npm run bridge && node ../docs/qa/2026-12-16-interaction-spec/probe.mjs https://staging.tiffin.club ../docs/qa/2026-12-16-interaction-spec after`.
One picture: `compare.png` (top before, bottom after). Numbers: `before.json`, `after.json`.

| # | To-be | Before | After | Held by |
|---|---|---|---|---|
| 1 | State A: a first touch on the page leaves the chrome | header, rail, tiffins faded at once (`calm: true`) | stays (`calm: false`) | `stealth.test`, `stealth.e2e` (#608) |
| 2 | State A: an upward drag on a claimed canvas turns the page | the canvas drew it, no turn | turned to "Second page" | `turn-axis.test`, `foot-turn.e2e` (#612) |
| 3 | State A: a sideways drag on the canvas stays the page's | 10 moves, no turn | 10 moves, no turn | `turn-axis.test` |
| 4 | State B: a still tap on what the page claims enters Focus | no Focus | Focus (`focus: true`) | `turn-axis.test` (#613) |
| 5 | State B: the page keeps every drag | 10 moves, no turn | 10 moves, no turn | `focus.e2e` |
| 6 | State B: exit and HUD inside the safe box, apart | box `56,56,0,0`, exit `334–378×12–56`, HUD `241–334×56–89`, no overlap | same | `focus.e2e`, `turn-axis.test` (exit inset, #613) |
| 7 | Esc leaves Focus, and only that | — | Focus off, page stays | `focus.test` (#620) |
| 8 | Comments sheet: 1:1 drag, closes on Vaul's numbers | not draggable | finger 80 px → sheet 80 px; 25 % / 0.4 px/ms close | `sheet.test`, `sheet.e2e` (#616) |
| 9 | Controls: no double-tap wait; ≥44 px | `touch-action: auto`; tabs 88×36 | `manipulation`; tabs hit 44 | `interaction.test` (#617) |

Not shown here (only a real iPhone can): WebKit touch feel, Safari paint under the notch and home bar.
