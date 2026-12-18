# VC Lounge walk (2026-12-18)

One link to the Lounge, two minutes on a phone. Probes run on a 390x844 Chromium with an iOS Safari user agent,
signed out unless said (Chromium, not WebKit; WebGL through SwiftShader, so frame times are a CPU floor).
Run with Playwright resolvable (e.g. a `node_modules` link to `$(npm root -g)` beside a copy of the scripts).
`LOCAL_DIST=<app-shell/dist>` plays a local build against the host's API (`local.mjs`).

- `walk.mjs <origin> <out>`: the hero over time, six sideways and seven upward swipes (real touch via CDP), the rail.
- `more.mjs <origin> <out>`: Mine signed out (tab tapped), "Make it mine" signed out, Mine just signed in.
- `rehearse.mjs <origin> <out>`: the demo path with timings: link, hero, swipes, Make it mine, sign-in (the test
  sign-in stands in for Google with the same `then`; birth date and Agree are tapped), the page in Mine, Share, the
  preview's tags and image, and a friend opening the link signed out.
- `fps.mjs <origin> [s]`: Event Horizon's frame time inside its iframe (rAF deltas).

Data changed on staging D1/R2 (reversible; earlier values in `data-before.jsonl`):
- Lounge order by `lounge_at`: Event Horizon, Tonight's Moon, Artemis, Claude, 구슬 그랑프리 (`pg_212c6z4n3l3v033z61`,
  the owner's own marble race), Daylight in New York (`pg_0w6w3e5v235q4q6p5t`, its tiffin renamed from
  "Share flow test: daylight"), then the stores.
- `pg_6a3d6d616p1p0q6u69` taken out of the Lounge: `take_of` cleared, so it is a private page in its owner's Mine.
- Covers: each of the six pages' front frame shot as the stage plays it (`assets/front.jpg`), `pages.cover` pointed at it
  (the link preview's `og:image`).

After, on staging at 5948b6b (390x844, headless Chromium, signed out): `compare/compare-{1,2,3}.jpg`, as-is above, after below.
The rehearsal's steps 7 to 11 (Make it mine, sign in, Artemis in Mine, Share, a friend opening the link): `compare/rehearsal.jpg`.

| Step (rehearse.mjs, staging) | ms |
|---|---|
| Open the link | 5218 |
| Watch the hero | 6004 |
| Swipe sideways to Tonight's Moon | 3393 |
| Swipe sideways to Artemis | 3267 |
| Swipe sideways to Claude | 3262 |
| Swipe back to Artemis | 2064 |
| Tap Make it mine | 835 |
| Sign in (test sign-in stands in for Google) | 2243 |
| Skip the birth date, Agree: Artemis in Mine | 4103 |
| Share it (More, Share) | 555 |
| The friend opens the link (signed out) | 4861 |
| Total (scripted; a person reads and waits longer) | 35805 |

Event Horizon in software WebGL (SwiftShader, 390x844 at dpr 3): canvas at 3.7 s, 292 ms a frame mean, p95 333 ms.
The link now holds the page's front (its cover) until the page has drawn (#668); on a real iPhone's GPU it is not measured here.

## Stores and curators (D1–D6), locked link (E1–E2)

Store tiffin (D2): Mejuri (`t-mejuri-com`), made by the connector's `make_tiffin` from `https://mejuri.com` (schema.org
data, US prices, sizes 4–10), posted to the Lounge with three product pages. The four hero pages were re-posted above it
(earlier `lounge_at` in `data-before.jsonl`). Lounge on staging: Event Horizon, Tonight's Moon, Artemis, Claude,
Mejuri ×4, 구슬 그랑프리, Daylight in New York, YARN-A ×4 (11th), weather.

`store.mjs <origin> <out>` (390x844, signed out, iOS UA; Google stood in by the test sign-in) on staging at a0ea771:
`compare/store.jpg` (the store page with its curator's mark, a size picked, Make it mine, the fork in Mine).

| Step (store.mjs, staging) | ms |
|---|---|
| Open the store tiffin the curator posted | 6967 |
| Pick a size | 1021 |
| Tap Buy (handoff kept, then mejuri.com) | 3045 |
| Tap Make it mine | 990 |
| Sign in (test sign-in stands in for Google) | 2878 |
| Mine: the fork, with its curator (lands at 27 s) | 3091 |
| Total (scripted) | 17992 |

Handoffs (D4, `handoffs`): Buy from the Lounge keeps page, tiffin and publisher; Buy from a fork adds the fork and who
forked it. A `to` off the store's own host answers 404 and keeps nothing.

Found and fixed on the way: a store page's Make it mine signed out lost its way back (#676), and once back the app
returned to the Lounge instead of the fork (#677).

Locked link (E1): `compare/shut.jpg`, as-is and after for a private page and a missing one (staging, dark).
Public stays public (E2): every Lounge page answers 200 signed out; the links that locked were Mine pages.

The loop (D6): `loop.html`, `loop.png`.
