# Three magazines on tiffin: what the platform owes them (staging, 2026-12-20)

Three makers, each with its own design language, uploaded through the MCP connector to staging:
a luxury group's magazine (MAISONS), a Korean local benefits magazine (곳간) and a racing news magazine (SECTOR).
Each has one cover and four stories, taken as `take_of` the cover. That is 15 works, uploaded twice (v1, then v2 after a review).
Every number below was measured on staging, unless it says it was read from code.

## The homework, most important first

| # | What | Evidence | Recommended fix | State |
|---|---|---|---|---|
| 1 | A maker cannot find its own magazine | `my_tiffins` answered with two store tiffins and none of the four tiffins `publish_page` filed into (MAISONS, 곳간, SECTOR, the probes). It reads `tiffins WHERE made_by` (`src/connector/mcp.ts`); `publish_page` files into `tracks`. The guide still says "read my_tiffins first and give that tiffin by its id", so an agent that follows it makes a new magazine every session | `my_tiffins` lists the person's tracks too: id, subject, page count, newest page | open |
| 2 | Mine shows a magazine as loose pages | The test person saved all 15 by link. "Shared with you" shows them as one list of 15 full-width cards, the newest save first (SECTOR 04 above SECTOR 01). The four stories are `take_of` their cover, but Mine does not keep them together | Group Mine by tiffin: the cover is the card, and its takes are behind it, reached sideways as they already are in play | #771 (merged the same day, after this measurement): Mine is the tiffins a person keeps, each opening its chapters |
| 3 | A magazine cannot share its files or fix an issue in place | An asset given as the address of the same maker's earlier page (`/play/<id>/assets/…`) is refused (`ASSET_UNREADABLE`), so each issue repeats its styles and helpers inline. Each `publish_page` makes a new page, so a fixed issue is a second page and the first one stays: 17 pages of this test now wait for the owner to delete | Let `assets` name a file of the person's own page (`from: "pg_…/style.css"`). Let `publish_page` take `page: "pg_…"` to replace that page's html and files under the same link | open |
| 4 | The app's rail sits on the work | Phone 390×844, rail at x 330–378. In v1, body prose ran under the rail in 15 of 15 works and the source credit in 15 of 15. In v2 the makers moved their prose in by 68 px on the right: the credit was clear in 15 of 15, but captions, stat numbers and contents lines still ran under it in 11 of 15. Tap targets whose label reaches under the rail went from 129 only to 128, and 8 targets still had less than 44 px clear beside the rail. The safe box (`--tf-safe-*`) is not in the `publish_page` guide | The platform owns the overlap: while a work scrolls or is touched inside the rail's band, the rail fades. The guide now names the `--tf-safe-*` insets (#769). The overlap itself is open |
| 5 | Leaving by script lost the work | Link probe B2 (`location.href = 'https://…'`): the frame ended on an error page and the work was gone. #760's Navigation API hold never runs, because a frame sandboxed without `allow-same-origin` (origin `null`) fires no `navigate`. Only `beforeunload` and `pagehide` fire | #766 and #770: the bridge says `left` with its page on `pagehide`, and the app puts that page's frame back. #766 alone did not work: the message comes from a window the browser has already swapped. The address cannot be caught, so the guide and the gate's advice should say: leave by a link or `window.open` | work comes back (#770); the guide now says a link out is an `<a href>` or `window.open` (#769) |
| 6 | Links do nothing in the in-chat card | `connector/card.ts` answers only `ask` from the frame. A tapped link's `{tiffin:'open'}` is dropped | The card forwards `open` to the host's open-link request, https only | open |
| 7 | The size limits are told wrong | Code: 16 MiB (16,777,216 bytes) per file and 30,000,000 bytes per page (`src/page/limits.ts`). Guide and error text: "16 MB each, 24 MB together". Measured by address: 17,843,041 bytes refused; 16,276,361 + 12,201,445 = 28,477,806 kept (the guide says that should fail); 16,276,361 × 2 = 32,552,722 refused, and its error still says 24 MB. Refused calls make no page (the probe tiffin went from 2 pages to 3, with the 28 MB probe the only new one) | One number in `limits.ts` writes the guide and the error, in the same unit | open |
| 8 | The quality check did not look | G2–G5 read "unchecked" on all 30 uploads: the look budget is spent after about seven looks a day. The advice that comes back is the same generic lines for every work | Look at a magazine's cover once per tiffin per day and pass its advice to the takes. Say "not looked at today" instead of a blank | open |
| 9 | Korean card titles broke inside words | Lounge, 390 px: "…가기 전 / 에", "…얼마 / 가 돌아올까" | #763: `.card-name` keeps words whole; live it reads "…가기 / 전에", "…보내면 / 얼마가" | fixed |
| 10 | An empty journal is a blank tile | A new journal page in Mine draws an empty dark card next to the magazines' photo covers | Give the journal a cover: the day's first picture, or its date set as type | open |
| 11 | Works reach the Lounge only by the owner | Uploads land only in Mine. The mixed Lounge of this test had to be simulated (the feed answer replaced, with the real covers and the real page turn) | A maker posts a whole magazine to the Lounge (its cover, with its takes behind it), still by the person's own tap | the Lounge became magazines (#768); getting a maker's magazine into it is open |

## What works

- Upload: 31 of 32 content uploads were kept on the first call. The one refusal is #3. Each upload took about 90–190 s, almost all of it fetching the files.
- Playback of a work's own media: files are served whole and answer a byte range with 206, so a `<video>` asset can play on iPhone. A video-host link opens the app's player.
- Links: a plain link, `target=_blank` and `window.open` all open from the app (#760). A link to a slow government host opens late, because of the host, not the app.
- The Lounge, mixed (simulated order, real covers): the turn from luxury to a tax credit to racing stays one calm motion on phone, tablet and web. Each cover carries its own type and colour, and the app's chrome stays the same.

## How it was measured

- iPhone screens: simulated iPhone classes (a desktop browser engine emulating each class), `scripts/iphone-check.sh --smoke`, plus the release's `iphone` job.
- Rail: each work played at 390×844. The right edge of every prose class and of every tap target was compared with the rail's band.
- Sizes: public pictures fetched by address, so no file passed through the maker. Pages were counted with `tiffin_pages` before and after.
