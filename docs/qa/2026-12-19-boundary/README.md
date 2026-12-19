# Three Lounge pages kept to the content boundary (staging, 2026-12-19)

The pages live in staging's R2 (`pages/<id>/index.html`); this keeps each one's source before (`before.html`) and now (`index.html`).
The owner approved these fixes after the boundary review (`CONTENT_BOUNDARY.md`: a page draws none of the app's chrome).

| Page | id | Was | Now |
|---|---|---|---|
| Event Horizon | `pg_1f655k1g006y3h4v6e` | Turn over and Details were small blurred glass buttons, as the app's own controls are; the details sheet was blurred glass too | Both buttons and the sheet are the page's own dark (`#1b1612`, `#16120f`), with no blur. Then (owner 12-19, later) the buttons came down from two thirds of the screen to the bottom corner, 12 px above the app's foot (`--tf-safe-bottom`), and the sheet opens just above them |
| Call tonight's Moon (a take) | `pg_3j4q6f1x4s001c6q1g` | Seven 8 px dots in a row for the last seven nights, read as page dots | Seven 26 px day letters (S M T W T F S): gold for a right call, a ring for a wrong one, today bright |
| Claude, what shipped | `pg_0i5b17146j0k1h5g5l` | Seven dots of its own under the card deck, as the app counts pages; the card behind showed its words through the front card's edge | No dots: the deck shows that more cards wait by its stack. A card behind the front shows no words until it comes to the front |

Checked with `tools/smoke/gate.mjs --html` (the page's `data.json` as `__INITIAL_DATA__`, its assets from staging):

- Event Horizon: `GLASS` gone. `CANVAS_SCALE` and `EMPTY_SCREEN` on its back fail before and after alike (not touched here). The same two, and nothing new, after the buttons came down.
- The Moon take: `CHROME` gone; every judged gate passes.
- Claude: `CHROME` and `TEXT_OVERLAP` gone; every judged gate passes.

The fourth fix of that review, the Moon's two rows of marks over the foot, is app code (#710).
