# Content boundary: tiffin.club and what it holds

tiffin.club is the platform. A page is content inside it. They never take each other's place.

| Layer | Who draws it | Where |
|---|---|---|
| Header, rail, curtain | the app | `app-shell/web/src/` |
| Focus's ✕, the page dots, the arrows that turn pages, the takes marks | the app | `app-shell/web/src/` |
| The app's material: small blurred glass controls, white icons, its system font | the app | `app-shell/web/src/styles.css` |
| The subject: its scene, words, pictures and its own controls in its own look | the page | a sandboxed iframe, inside the card in browse and the whole screen in Focus |

## The rule, in code

- **Told:** `BOUNDARY` (`app-shell/src/make/boundary.ts`) goes to every call that makes a page: the in-app maker (`page/make.ts`, `make/maker.ts`), Hermes (`hermes/gateway.ts`), the connector's `publish_page` (`connector/mcp.ts`), and the plugin skill (`plugins/tiffin/skills/make-page/SKILL.md`).
- **Measured:** `CHROME` in the same file runs inside the look's geometry (`make/geometry.ts`). It finds these in a page:
  - a bar fixed across the top or the bottom;
  - a close mark at the top right;
  - a row of three or more dots, or a page count (1 / 12) beside a way to turn;
  - Back and Next, or arrows at the left and right sides;
  - a small blurred glass control, or `.tk-glass` behind a control;
  - words that tell how to use the app (swipe, tap Next, how to read).
- **Refused:** `CHROME` is never kept (`make/critic.ts` `NEVER_KEPT`), on the full look and on the smoke. The builder gets one repair line, and a page that still draws chrome is not published.
- **Held:** `app-shell/tests/boundary.test.ts`.

## What the platform owes the page

It never shows the page's name twice, never leaves an empty band where a page belongs, never shows an empty frame while a page loads, and never hides the one action a page offers. These are the app's work, not the page's gate, and no test holds them yet.

## Shown by shape

Browse shows the page inside its card, below the header. Focus grows that card to the whole screen. The card's edge is the line between the two, and no words on screen explain it.
