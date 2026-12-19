# Policy changelog

Every change to the gate (what refuses a page) or to how pages are shared is written here: the date, the reason and
what it changes. A change holds for what is uploaded after it. It is never applied to a page that is already up: such a
page is neither taken down nor let through again under the new rule.

## 2026-12-19: the Lounge is one shelf, newest first; Mine is only what the person keeps (the strip)

**Why.** The home becomes one strip (owner 2026-12-19): Mine above, the Lounge below. The Lounge's order is a public rule,
so it is written here.

**What changes.**
- The Lounge is listed newest post first: a page by when its owner sent it, a store's tiffin by when it was made, a
  store's pages kept together (`byPosted`, `app-shell/src/store/routes.ts`; `app-shell/tests/lounge-order.test.ts`).
  tiffin's own house pages carry no post date and stand after every post.
- Mine holds only what the person keeps (Shared and Received). Someone with nothing there is shown an empty Mine that
  leads to connecting their agents, never the Lounge's pages in its place.
- Mine tells its owner, by a ring on the card, that someone else played their page since they last opened it here. Who
  played it, and how often, stays in that page's Details.

**Effect.** No page is refused or let through by this; it changes only where pages stand on the home.

## 2026-12-19: the floor is one, and it is advice beyond what never plays (decisions D2, D3)

**Why.** tiffin turns from a curator that makes pages into the place where any agent's web app is uploaded and shared.
Most web apps (games, tools, 3D scenes) were refused by the house's style: a front and a back, an arrival in two
seconds, a source link. A game's own bar or arrows were refused as the app's chrome. And tiffin's own pages, made by its
maker and its keeper, were never held where a page is published.

**What changes.**
- Every page, whoever made it (a person, Hermes, a connected app, tiffin's own maker or keeper), is played once and held
  to the same floor: refused when it reaches a server, throws, shows nothing (an empty canvas or box, a broken picture,
  an empty screen), or wears tiffin's own small blurred glass control. There is no list of makers held to more or less
  (`app-shell/src/make/inspect.ts` `heldBy`, `playedBy`; `app-shell/tests/inspect.test.ts`).
- The static floor (one face or two, the arrival and its calm, the source link, the stage's floor, the taps that do
  nothing) is advice to every maker, sent back with the page it kept (decision D2).
- A page's own bar, ✕, dots, arrows, count or how-to words are advice. Only the app's glass is refused (decision D3,
  `CONTENT_BOUNDARY.md`). An upload opens in Focus, where the app's chrome steps back.
- Pages from Hermes or a connected app are no longer refused for showing no photograph, and new data
  (`set_page_data`) is no longer held to the static floor; data that carries markup is still refused.

**Effect.** Pages refused before this change can be uploaded again and kept. Pages already up stay as they are.
tiffin's own pages are now played at publishing as everyone's are: one more look in C-Side for each of them.
