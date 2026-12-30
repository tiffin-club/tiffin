# Content boundary: tiffin.club and what it holds

tiffin.club is the platform. A page is content inside it. They never take each other's place.

| Layer | Who draws it | Where |
|---|---|---|
| Header, the Lounge's and the Profile's cards, curtain (the connection screen: the person's agents and whether each is connected) | the app | `app-shell/web/src/` |
| Focus's ✕ and the rail beside the page (Like, the Lounge, Share, Turn over, ⋯) | the app | `app-shell/web/src/` |
| The app's material: small clear glass controls (a thin fill, a blur that keeps the colour under it, a bright rim) that take the light of the page under them: white icons on a dark page, graphite on a light one, its system font | the app | `app-shell/web/src/styles.css` |
| The subject: its scene, words, pictures and its own controls in its own look | the page | a sandboxed iframe, the whole screen in Focus; in the Lounge and the Profile only its picture or colour, never the page itself |

## The rule, in code

- **Told:** `BOUNDARY` (`app-shell/src/make/boundary.ts`) goes to every call that makes a page: the in-app maker (`page/make.ts`, `make/maker.ts`), Hermes (`hermes/gateway.ts`), and the connector's `publish_page` and `find_capabilities` kind `frame` (`connector/mcp/list.ts`, `connector/frame.ts`), which the plugin's skills point to and never copy.
- **Measured:** `CHROME` in the same file runs inside the look's geometry (`make/geometry.ts`). It finds these in a page:
  - a bar fixed across the top or the bottom;
  - a close mark at the top right;
  - a row of three or more dots, or a page count (1 / 12) beside a way to turn;
  - Back and Next, or arrows at the left and right sides;
  - a small blurred glass control, or `.tk-glass` behind a control (named `GLASS`);
  - words that tell how to use the app (swipe, tap Next, how to read).
- **The width is the page's:** `BOUNDARY` says so (`WHOLE`, `app-shell/src/make/lean.ts`), and a phone page that stands to the left beside an empty strip is named (`LEANS_LEFT`) and sent back to its agent once, never refused.
- **Refused:** only `GLASS`, the app's own material, is never kept (`make/critic.ts` `NEVER_KEPT`), on the full look and on the smoke: a page that wears it passes for tiffin. The builder gets one repair line, and a page that still wears it is not published.
- **Advised (decision D3, 2026-12-19, `POLICY_CHANGELOG.md`):** a page's own bar, ✕, dots, arrows, count or how-to words are told to its maker and kept. An upload opens in Focus, where the app's chrome steps back and every touch is the page's, so a game's or a tool's own bar and arrows do not stand over the app's. The rule above (the app draws its chrome, a page draws its subject) still holds; Focus is how the two stay apart for an upload.
- **Held:** `app-shell/tests/boundary.test.ts`.

## What the platform owes the page

It never shows the page's name twice, never leaves an empty band where a page belongs, never shows an empty frame while a page loads, and never hides the one action a page offers. These are the app's work, not the page's gate.

- **The name once.** The page tells the app whether it says its own name in large type (the bridge's `words`, places only, never the words); then the app leaves it out in Focus. In the Lounge the name stands under the work. A name drawn into a canvas or a picture cannot be told.
- **Never on the page's words or controls.** A control is what the page listens to a finger on, words or none. Over the whole screen the app's buttons stand off the page: in one thin row over it, on the app's own ground, or at its sides on a wide screen (`web/src/rowed.ts`). None of them lies on a page, no touch on a page is the app's, at its edges neither, and it is so for every page, whatever it is. While a finger is down on a game the row takes no press. Back stands in the row from the first, so that it is never an empty band. All else of the app's stands around the work, which is set back whole for it and plays on: nothing of the app's lies on it then. In the Lounge's grid nothing of the app's lies over a work, and in its reel only its name for a moment, as a tap calls it, and who paid for it. A tap on a page's own control is the page's alone.
- **The one mark on it.** What an AI of its maker's noticed is a pin at the point it was seen (`CONTEXT.md` Notice): over the page, never written into it, and there for its maker alone, who left that AI in. It is there once the work is set back for them, a dot on the ⋯ telling of it until then, and only where it is known to point right: in Focus, on a screen near the size it was seen on, with the page as it opened. Scrolled, pressed into something else, turned over, paused, or changed, the pin is gone; over a game there is none; and Hide puts it away. Nothing of the page moves by it.
- **No empty frame, and no wait in words.** A page waits behind its own picture until the work itself stands: its files in and its own loader gone, 10 s at most, or a minute for one whose loader is still at work, and once the wait is long a soft light goes over it. Where it has no picture, that light goes over its colour at once. So it does on a wide screen in place of tiffin's own shot, which is a phone's screen. The app itself waits the same way: it opens on the objets of its sign-in, one after another and without a word, until its first work's picture is there, and that picture opens out into its card. A card whose picture is late has one of the same objets stand small in it until the picture opens out of its place; the objet belongs to the card's wait, never to the work, and is gone once the work draws.

Held by `app-shell/tests/owes-page.test.ts`, `play-edge.test.ts`, `foot.test.ts`, `focus-chrome.test.ts`, `empty-frame.test.ts`, `settled.test.ts` and `ais.test.ts`, and in a browser by `notice.e2e.mjs`.

## Shown by shape

The Lounge and the Profile show a page as its card: its picture or its colour, and its name and maker under it; the Lounge's first card is the largest. The reel and Focus give the page the screen.
