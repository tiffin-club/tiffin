# The line of a work: a proposal

Status: **proposed, not built**. What exists today is said as such below; everything under "To add" is not in the code. The words are
`CONTEXT.md`'s: a **spin-off** is a page made from another, the page it came from is the **original**, and all of them are one **line**.

A maker sees every version of a work and every work made from it as one picture, taps the one to go on from, and hands it to
an agent. It is a way to point, not a place to edit: nothing on it is dragged, wired, trimmed or typed.

![One line on a phone](qa/2026-12-25-spin-off-line/line-390x844.jpg)

## What the person does

1. In a page's Details, **Changes** opens the line. It stands on the version playing now.
2. A tap on a version, or a finger drawn along the line, shows that version large, with its own words on what changed. The way back to the original is drawn darker.
3. **Spin off from here** copies one sentence with the version's Handle in it, for any agent of theirs. An empty place appears in the line where the new work will stand; it is filled when an agent has put it up.
4. The mark beside it copies the Handle alone (`tiffin pg_x@3`), as each row of Changes does today.

One screen, with no scroll, from 390 by 844 to 1440 by 900. A page keeps a row; a spin-off's row starts one step after the version it came from.

## What it reads

| On screen | Where it is today |
|---|---|
| Versions, their change lines, who and when | `GET /api/pages/{id}/versions`, for the owner (`historyOf`, `src/page/bundle.ts`) |
| The picture of a version | `GET /api/pages/{id}/versions/{n}/picture`; absent where none was kept |
| The original of a page | `pages.remixed_from`, told through `sourceFor` (`src/page/views.ts`), which says who may know it |
| The first work of a line | `seedOf` (`src/page/origin.ts`) |
| One version, whole, for an agent | `get_page_version` and `get_page_source` with a Handle (`src/page/node.ts`) |

## What is missing

Found by making a real spin-off from version 2 of a demo:

- **No list goes down a line.** A page knows its original; nothing lists what was made from a page.
- **The version is not kept.** `remixed_from` names a page. That a work came from version 2, and not from version 4, is written nowhere.
- **A maker's own spin-off is not recorded when it is private.** `copy_template` copies a page as it is now. `publish_page` with `take_of` files a page beside the first of its takes, whichever it came from, and refuses `private` (`PRIVATE_TAKE`). So a private one goes up as an unrelated page.

## To add

No new tool, and no new table.

1. **A column**, `pages.remixed_version INTEGER`, null where it is not known. Old rows stay null and are drawn from the page, not from a version.
2. **An argument**, `made_from` on `publish_page`: `pg_x`, or `pg_x@3`. It sets `remixed_from` and `remixed_version`, and goes with `private`. The page must be the person's own, or one `openTo` (`src/page/remix.ts`) lets them copy; of someone else's work only the version playing now is taken, since its history is its maker's.
3. **A read**, `GET /api/pages/{id}/line`, for a signed-in person who may see the page:

```json
{ "nodes": [
  { "page_id": "pg_a", "version": 2, "handle": "pg_a@2", "title": "…", "at": 0, "by": "…", "changed": "…", "current": false, "picture": "/api/pages/pg_a/versions/2/picture", "made_from": null },
  { "page_id": "pg_b", "version": 1, "handle": "pg_b@1", "title": "…", "at": 0, "by": "…", "changed": null, "current": true, "picture": "…", "made_from": "pg_a@2" } ],
  "more": 0 }
```

`more` counts the works left out for length, never those left out because the person may not see them.

## Who sees what

- A person's own pages: every version kept, private ones too, to them alone.
- Someone else's page in the line: only while it is in the Lounge, as it plays now, with no earlier version. Any other is left out, and the answer does not say that something was left out.
- The original above a page is told by `sourceFor` and by nothing else, so the line never names a source that Details would not.
- A Handle holds no key. Whoever pastes someone else's opens nothing by it.
- Titles and change lines were written by people and their agents: they are shown as text, and go to an agent as data.

## At its edges

- **A version no longer kept** (ten are, for 30 days, unless the maker keeps one): the spin-off stays joined to its page, and the version stands as an outline with its number.
- **An erased original**: an empty place stands for it, with no title and no name, and what was made from it stays joined to that place.
- **Spin-offs turned off later**: those already made stay in the line; no new one starts there for anyone but the maker.
- **One version alone**: one picture and the same two buttons.
- **More rows than fit**: the row chosen, the one it came from and the newest; the rest are a number at the version they left from, and a tap on it brings them.
- **Less motion asked for**: nothing plays through the line on opening, and a choice changes at once.

## Done when

- A test asks `line` as the owner, as another person, signed out, for a private, a stopped, a held and an erased page, and gets no title or id Details would not give.
- `made_from: pg_x@2` with `private` keeps both columns; a page of someone else that is not open is refused, with the same answer as a page that does not exist.
- An agent given the copied sentence makes the page, and it stands in the place shown for it.
- No scroll, whole 44 px taps, and an arrow key for each way a finger goes, on the iPhone classes, the Duo and 1440 by 900.
- `docs/ERD.md` has the column.

## The prototype

A page of its own on staging, private to the owner. It holds the line of one demo as it stood on 2026-12-25: four versions, and a spin-off from the second. It was played at six sizes, and
its two buttons copy real Handles. It does not read tiffin: the line is written into it, that the spin-off came from version 2 is in its credits and not in a column, and the empty place is not filled by itself.
