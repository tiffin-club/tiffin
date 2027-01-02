# The line of a work

Status: **read for real** (`app-shell/src/page/line.ts`, `app-shell/tests/line.test.ts`): the column, `made_from` and `GET /api/pages/{id}/line`, as
said under "What it answers", and drawn in the app under the work as it plays (`app-shell/web/src/LineStrip.tsx`, `app-shell/tests/line.e2e.mjs`) and in the chat. The words are
`CONTEXT.md`'s: a **spin-off** is a page made from another, the page it came from is the **original**, and all of them are one **line**.

A maker sees every version of a work and every work made from it as one picture, each by whose it is or by what was said and changed,
taps the one to go on from, and says what to change. It is a way to point, not a place to edit: nothing on it is dragged, wired, trimmed or typed.

![The line under a work as it plays, an earlier version on the stage, a change waiting on it, and a spin-off](qa/2026-12-26-line-under/line.jpg)

## What the person does

The line has no window of its own (owner 2026-12-26: it lay over the work, apart from Details). It lies **under the work as it stands back** (`docs/INTERACTION_SPEC.md`,
Set back), where the work's name stands, and the work goes on playing over it.

1. **The cards on the rail**, a work standing on the others of its line, bring it, and put it away. So do the work's name and its small line in Details. All three lead to the one place.
2. **A card for every step**: a page keeps a row, a spin-off's row starts one step after the version it came from, and the way back to the original is drawn brighter. It scrolls in its own box, along and down.
3. **A press on a card plays that version** where the work was. The arrow keys go along the line, and so does a sweep over the work.
4. Under the cards stands what was said and what came of it, a line each, then whose it is and when. A name is never put on a card. Words are told only to the one who said them and to the maker they were shown to (`CONTEXT.md`, Ask).
5. **What is typed next is said over the version on the stage.** The AI is told which one it was (`from` of an ask), and starts from that one. What it makes has its place in the line from the moment it is said, dashed, and breathes once an AI is on it.
6. On an earlier version of their own: **Bring back** makes it the page again, as a new version, so nothing is lost; the bookmark marks it; and the two sheets copy its Handle for any agent of theirs.
7. Escape, and the step back, put the line away alone, and the work is again as everyone has it. A press on the work gives it the whole screen with the version chosen, and `⋯` brings the line back.

A change that still waits for its maker's word stands at the end of the row, as no version yet.

## In the Lounge

A work with others of its line in the Lounge stands on them: their covers come out from under it, two at most, the nearest first (`pilesOf`, `app-shell/src/page/line.ts`; `app-shell/web/src/Pile.tsx`). No word and no number says so.

- **A press on them** plays the work with its line under it, and leaving it leads back to the card.
- **A line has one place in the first round**, where the first of it to come stood, with the original on top. In the rounds after, each work of it has a card of its own on the same pile (`oneEach`, `app-shell/web/src/magazine.ts`).
- The pile holds only works that stand in the Lounge, whoever asks: a private spin-off, one shown to its maker alone or one taken back is neither in it nor counted.
- The reel has the same on its rail. In an AI app's message the Lounge row (`src/connector/picker.ts`) stands works on their piles too, and a press plays the work with its line open.

The Lounge feed, a maker's page and a project's page also carry each work's **branch** (`branchesOf`, `line.ts`): what it was made from, the first four made from it, each with the first made from that, and `n`, every work that came of it. Only works that play for everyone are of it, so `n` is the number that opens, whoever asks.

## In Mine

A tiffin whose pages are all one line is one card there: the latest work of it, on the pile of the others (`mineTiffins`, `app-shell/src/page/chapters.ts`; `pilesOf` asked for its person).

- **The picture** plays the latest, whichever step was looked at last. **The name**, with what comes out from under the picture, plays it with its line under it.
- **A family stands in one place** (`families`, `app-shell/web/src/hand.ts`): a work of theirs and whatever they made of it since are one hand, what changed last in front. A press lays out the work it all came of. Under its name are that work's versions, the spin-offs in the whole line, and the faces of who else made one: the numbers of what opens. Search, All and the filter still have each work by itself.
- One page changed several times has a line and no pile: its name brings it all the same, and as it plays the rail has the cards.
- The pile holds what the line would tell its person: their own, private ones and other takes too, and anyone else's that stands in the Lounge or that its maker showed them.
- A tiffin with a page that is not of the line is several works, and is laid out as before.
- A step played from there still belongs to Mine, and leaving it leads back to its card.

## In an AI app's message

![The line in a page's card beside the chat, on a phone, and in the Lounge row](qa/2026-12-26-line-in-the-chat/chat.jpg)

A page's own card and the Lounge row (`app-shell/src/connector/view.ts` LINE, `app-shell/tests/line-chat.e2e.mjs`) have a mark under the stage once the work on it has more than one step. It lays the line over the stage: the same picture, the same keys.

- **Play** brings the work of that step up on the stage: a page of the person's own through their connection, anyone else's as the Lounge gives it.
- **Spin off from here** is said in the chat as the person's own line, with the Handle and no title. The work goes on playing, and the spin-off comes up in its place.
- The agent is told which step the person stands on, so words alone are enough to start from it.
- The pictures of a person's own versions are asked for with no cookie, each by a key of its own (`pictureKey`, `app-shell/src/page/link.ts`): it opens that one picture, and no longer than the page's link number stands. The key a page's files go by opens none.

## Who may make one

On for a new work an agent puts up, until its maker turns it off (`app-shell/src/page/door.ts`): as it goes to the Lounge, for everyone there; where works do not go
there by themselves, from the start, for whoever has its link. Off, until its maker turns it on, for one kept back (private, kept in Mine, or by a maker whose new works open to no
spin-offs), for one with something of somebody's own in it, and for every page that was up before this.

- **It is said as the work goes up**: on the app's notice, on the page's card in an AI app's message and in the agent's answer. The mark of a spin-off stands there, struck through where it is off, and one press turns it.
- **A word of the maker's stands**: once they have turned it either way, nothing but they turns it again. Where they never said, it goes off again as the work leaves the Lounge.
- **A work that was in the Lounge before** (2026-12-26) stays as its maker left it, shared again or changed.
  Its maker opens all of theirs in one press, in Settings under My Tiffins, and the same press shuts exactly those again. One they
  ever turned, or were asked about, is not among them. No agent has this press.
- `spin_off` of `publish_page` and `update_page` says it with an upload; `update_page` with `id` and `spin_off` alone says it of a page that is up.

## What it reads

| On screen | Where it is today |
|---|---|
| Versions, their change lines, who and when | `GET /api/pages/{id}/versions`, for the owner (`historyOf`, `src/page/bundle.ts`) |
| The picture of a version | `GET /api/pages/{id}/versions/{n}/picture`; absent where none was kept |
| The original of a page | `pages.remixed_from`, told through `sourceFor` (`src/page/views.ts`), which says who may know it |
| The first work of a line | `seedOf` (`src/page/origin.ts`) |
| One version, whole, for an agent | `get_page_version` and `get_page_source` with a Handle (`src/page/node.ts`) |

## What it answers

No new tool, and no new table.

1. **A column**, `pages.remixed_version`, null where it is not known. Such a page is drawn from its original as it is now.
2. **An argument**, `made_from` on `publish_page`: `pg_x`, or `pg_x@3`. It sets `remixed_from` and `remixed_version`, and goes with `private`. The page must be the person's own, or one `openTo` (`src/page/remix.ts`) lets them copy; of someone else's work only the version playing now is taken, since its history is its maker's. The files of that version that the new page's html names come with it, but for those it sends itself, and so does who they are by; `preview_page` takes `made_from` too and plays the page with them (`carried`, `src/page/bundle.ts`). Both take `edits` with it in place of the html, only what changes in that page, as `update_page` does (`spunOf`, `src/connector/mcp.ts`): of someone else's work they are put into what plays, as its code is read.
   **Said later**, `made_from` on `update_page`, with `id` alone or beside a change: a page that is up already joins the line of the one it was made from (`joinsLine`, `src/page/line.ts`), and `none` takes it out again. `change_description` becomes the word on its first step, the last one said standing, and the answer says how it reads there. Said with no version, none is known. A page made from somebody else's work goes on naming it, and no page is made from itself or from what came of it.
   **Offered**: the answer to `publish_page` names what the new page stands beside in its tiffin, where nothing was said of its making. The agent says whether it was made from one of them; tiffin links nothing by itself.
3. **A read**, `GET /api/pages/{id}/line`, for whoever may see the page, signed in or not. `at` is the page asked for, as it plays now; `col` and `row` are where each stands, so every screen draws one picture; `open` is where the asker may start one:

```json
{ "at": "pg_b@1", "nodes": [
  { "page_id": "pg_a", "version": 2, "handle": "pg_a@2", "title": "…", "at": 0, "by": "…", "changed": "…", "current": true, "picture": "/api/pages/pg_a/versions/2/picture", "made_from": null, "col": 0, "row": 0 },
  { "page_id": "pg_b", "version": 1, "handle": "pg_b@1", "title": "…", "at": 0, "by": "…", "changed": null, "current": true, "picture": "…", "made_from": "pg_a@2", "col": 1, "row": 1 } ],
  "more": 0 }
```

`more` counts the works left out for length, never those left out because the person may not see them.

## Who sees what

- A person's own pages: every version kept, private ones too, to them alone.
- Someone else's page in the line: only while it is in the Lounge, as it plays now, by the Lounge's own id and with no version (`version` null, `maker` whose it is). Any other is left out with whatever stands beyond it, and the answer does not say that something was left out.
- A work its maker showed the asker stands in their line like one in the Lounge, until it is taken back or put away. An AI app's message is given neither its words nor its line of change.
- The original above a page is told by `sourceFor` and by nothing else, so the line never names a source that Details would not. Where the asker is told its name and cannot play it (they made theirs by its link), it is no step: the line has it as `from`, and its first step says Spin-off, never Original.
- A Handle holds no key. Whoever pastes someone else's opens nothing by it.
- Titles and change lines were written by people and their agents: they are shown as text, and go to an agent as data.

## At its edges

- **A copy nothing was changed in**: no step. It is the work it was copied from, so it has no line of its own and stands in no other until its first change, or until something is made from it.
- **A version no longer there** (from before every version was kept): the spin-off stays joined to its page, and the version stands as an outline, with nothing to press.
- **An erased original**: the line begins with what was made from it, as Details then name no original either.
- **Spin-offs turned off later**: those already made stay in the line; no new one starts there for anyone but the maker.
- **One version alone**: no cards on the rail. Asked for from elsewhere, it is one card.
- **More works than are shown** (24): the way from the first to the one asked for is always there, then the newest; `more` is how many are not.
- **Less motion asked for**: nothing moves or breathes, and a choice changes at once.

## Done when

- A test asks `line` as the owner, as another person, signed out, for a private, a stopped, a held and an erased page, and gets no title or id Details would not give.
- `made_from: pg_x@2` with `private` keeps both columns; a page of someone else that is not open is refused, with the same answer as a page that does not exist.
- An agent given the copied sentence makes the page, and it stands in the place shown for it.
- It lies on nothing, the screen does not scroll, taps are a whole 44 px, and there is an arrow key for each way a finger goes, on the iPhone classes, the Duo and 1280 by 860.
- `docs/ERD.md` has the column.

## The prototype

A page of its own on staging, private to the owner. It holds the line of one demo as it stood on 2026-12-25: four versions, and a spin-off from the second. It was played at six sizes, and
its two buttons copy real Handles. It does not read tiffin: the line is written into it, that the spin-off came from version 2 is in its credits and not in a column, and the empty place is not filled by itself.
