# UI spikes — Lounge cards, sideways cube turn, pill chrome, calm on first touch

Exploration, not a change to ship. Every spike is off unless `localStorage['tiffin.spike']` names it
(`app-shell/web/src/spike.ts`); with it unset the app is main (`9fac2b5`): on this commit `npm run check` passes and `vitest run` is 1762/1762.

Measured locally: `wrangler dev`, a test person signed in, four real published pages in one tiffin, all sent to the
Lounge; 390×844, DPR 2, real CDP touch, Chromium (not WebKit). Again: `cd app-shell && npx vite build && node ../docs/qa/2026-12-17-ui-spikes/probe.mjs <out>`.
Numbers: `numbers.json`. Pictures: `pair-1..5.jpg` (left main, right spike), `overview.jpg`.
"settle" is touchEnd → the page on stage and the cube lie flat; "gap" the longest frame gap in the gesture (software
raster, so only a gap far above main's would mean anything; none was). One run each (n=1 per variant; earlier runs
agreed within ~40 ms), so settle differences under that are noise. Every variant, main too, logged one error: `/api/talk`
503 (no model key in local dev), 429 once re-asked: environment, not the spikes. No page error in any variant.

| Spike (`tiffin.spike`) | Hypothesis | Counter (where it can break) | Measured (main → spike) | Revert when |
|---|---|---|---|---|
| `cards` Lounge opens on Gallery cards, a tap opens the page | Skimming first raises what gets opened | Cards hold colour and title only, no picture of the page; one more tap to play; the Lounge→Mine sweep needs the page folded first; keys | first on screen: stage 176 ms → cards 141 ms; +1 tap (tap → stage 77 ms); turn 309 → 296 ms; from an opened Lounge page to Mine: 1 sweep → fold + sweep; on the card floor Enter opens a card (as on Mine's gallery), ArrowRight does not (on Mine's gallery it opens the page) | cards stay colour-only (no picture of the page to skim by) |
| `x` pages turn sideways as a cube (Lounge, Mine's opened page) | The cube feel carries into the page turn | The sideways axis was taken: the tab cube, Mine's fold (right) and its way to the Lounge (left); iOS Safari's left-edge back | turn settle 313 → 271 ms (n=1); measured: Lounge page 1 right sweep → Mine (331 ms), Mine left sweep → Lounge becomes → next page. From code, not run: Lounge→Mine only from the first page, Mine's right sweep folds only at its first page, up/down on Mine's page does nothing | a real iPhone in a Safari tab shows the left-edge back taking "previous page", or the fold/Lounge way is not found |
| `pill` awake chrome: the rail as one see-through 44 px pill above the foot | The middle clears without losing the controls | Counts squeeze in; the page loses height at the foot; discoverability can only be read by proxy here | rail 192 → 44 px tall; band over the bottom 300 → 104 px, but the chrome's total area does not shrink (11.4 → 11.6 % of the screen: the pill has a fill); page told `--tf-safe` 56/60/56/0 → 56/**0**/**104**/0; hits stay 44 (24 is the foot's dots, the same on main); turn and cube unchanged | pages lose what they placed at the foot, or the owner's iPhone shows the pill read as part of the page |
| `calm` a first touch on the page sends the chrome back (stealth §4.6, as told) | Less chrome sooner | Fails INTERACTION_SPEC §5 ("chrome hiding on a first touch in State A"); a tap meant for the page hides Like/More, so one more touch to wake | after a tap: calm false → **true**; turn and cube unchanged | stays a spike: it cannot merge while §5 holds |

Not shown here: the pill's see-through tabs over a light page (only dark pages were run), WebKit paint and touch feel, the iOS edge back (not in a standalone PWA; in a Safari tab it is), whether
people find the controls. The stealth spec file (`tiffin-mobile-stealth-ux-spec.md`) was not in this checkout; `calm`
follows the one line of it the request quoted.
