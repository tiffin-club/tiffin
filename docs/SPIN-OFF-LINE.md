# The line of a work

Status: **read for real** (`app-shell/src/page/line.ts`, `app-shell/tests/line.test.ts`): the column, `made_from` and `GET /api/pages/{id}/line`, as
said under "What it answers", and drawn in the app from a page's Details and from its pile in the Lounge (`app-shell/web/src/LineView.tsx`, `app-shell/tests/line.e2e.mjs`) and in the chat. The words are
`CONTEXT.md`'s: a **spin-off** is a page made from another, the page it came from is the **original**, and all of them are one **line**.

A maker sees every version of a work and every work made from it as one picture, each by whose it is or by what was said and changed,
taps the one to go on from, and says what to change. It is a way to point, not a place to edit: nothing on it is dragged, wired, trimmed or typed.

![A page's Details, its line, a place that waits, and the new work in it](qa/2026-12-26-line-in-the-app/phone.jpg)

## What the person does

1. A page's Details show its line small, once it has more than one step; a tap opens it. It stands on the version playing now.
2. A tap on a version, or a finger drawn along the line, shows that version large, with its own words on what changed. The way back to the original is drawn in the accent.
3. Under its picture a step is named: by its maker, where it is someone else's; else by what was said to the work it came of, or what changed; by a number only where neither is known. A name is never cut: where it has not the room whole, the step says which it is, `Original`, `Spin-off` or its number (`stepIn`, `app-shell/web/src/lineway.ts`). Chosen, it shows both, a line each. Words are told only to the one who said them and to the maker they were shown to (`CONTEXT.md`, Ask).
4. **Change it**, on a step that plays now, brings that work up on the stage with the line to say it on, as over any work.
5. **Spin off from here**, on a version that no longer plays, copies one sentence with the version's Handle in it, for any agent of theirs. An empty place appears in the line where the new work will stand; it is filled when an agent has put it up.

One screen, with no scroll, from 390 by 844 to 1440 by 900. A page keeps a row; a spin-off's row starts one step after the version it came from.

## In the Lounge

A work with others of its line in the Lounge stands on them: their covers come out from under it, two at most, the nearest first (`pilesOf`, `app-shell/src/page/line.ts`; `app-shell/web/src/Pile.tsx`). No word and no number says so.

- **A press on them** spreads the line at once: its steps come out of the pile to their places, and Play plays any of them where the person was. The line is asked for while the work is near, so nothing is waited for at the press.
- **A line has one place in the first round**, where the first of it to come stood, with the original on top. In the rounds after, each work of it has a card of its own on the same pile (`oneEach`, `app-shell/web/src/magazine.ts`).
- **More rows take more of the screen**, up to 48% of its height, so that a spread line is seen whole.
- The pile holds only works that stand in the Lounge, whoever asks: a private spin-off, one shown to its maker alone or one taken back is neither in it nor counted.
- The reel has the same on its rail. In an AI app's message the Lounge row (`src/connector/picker.ts`) stands works on their piles too, and a press plays the work with its line open.

## In Mine

A tiffin whose pages are all one line is one card there: the latest work of it, on the pile of the others (`mineTiffins`, `app-shell/src/page/chapters.ts`; `pilesOf` asked for its person).

- **The picture** plays the latest, whichever step was looked at last. **The name**, with what comes out from under the picture, opens the line, asked for anew at each press: a work an agent has just sent is on it.
- One page changed several times has a line and no pile: its name opens it all the same.
- The pile holds what the line would tell its person: their own, private ones and other takes too, and anyone else's that stands in the Lounge or that its maker showed them.
- A tiffin with a page that is not of the line is several works, and is laid out as before.
- **As it plays**, its versions are one press away: on the rail, where Chapters would be, and by its name at the foot. A step played from there still belongs to Mine, and Escape leads back to its card.

![One work in Mine on the others of its line, the same work playing with its versions on the rail, and its line](qa/2026-12-26-mine-one-work/phone.jpg)

## In an AI app's message

![The line in a page's card beside the chat, on a phone, and in the Lounge row](qa/2026-12-26-line-in-the-chat/chat.jpg)

A page's own card and the Lounge row (`app-shell/src/connector/view.ts` LINE, `app-shell/tests/line-chat.e2e.mjs`) have a mark under the stage once the work on it has more than one step. It lays the line over the stage: the same picture, the same keys.

- **Play** brings the work of that step up on the stage: a page of the person's own through their connection, anyone else's as the Lounge gives it.
- **Spin off from here** is said in the chat as the person's own line, with the Handle and no title. The work goes on playing, and the spin-off comes up in its place.
- The agent is told which step the person stands on, so words alone are enough to start from it.
- The pictures of a person's own versions are asked for with no cookie, each by a key of its own (`pictureKey`, `app-shell/src/page/link.ts`): it opens that one picture, and no longer than the page's link number stands. The key a page's files go by opens none.

## Who may make one

On for a work in the Lounge, until its maker turns it off; off for every other page, until its maker turns it on (`app-shell/src/page/door.ts`).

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
2. **An argument**, `made_from` on `publish_page`: `pg_x`, or `pg_x@3`. It sets `remixed_from` and `remixed_version`, and goes with `private`. The page must be the person's own, or one `openTo` (`src/page/remix.ts`) lets them copy; of someone else's work only the version playing now is taken, since its history is its maker's.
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
- The original above a page is told by `sourceFor` and by nothing else, so the line never names a source that Details would not.
- A Handle holds no key. Whoever pastes someone else's opens nothing by it.
- Titles and change lines were written by people and their agents: they are shown as text, and go to an agent as data.

## At its edges

- **A copy nothing was changed in**: no step. It is the work it was copied from, so it has no line of its own and stands in no other until its first change, or until something is made from it.
- **A version no longer kept** (ten are, for 30 days, unless the maker keeps one): the spin-off stays joined to its page, and the version stands as an outline with its number.
- **An erased original**: the line begins with what was made from it, as Details then name no original either.
- **Spin-offs turned off later**: those already made stay in the line; no new one starts there for anyone but the maker.
- **One version alone**: one picture and the same button.
- **More works than are shown** (24): the way from the first to the one asked for is always there, then the newest; `more` is how many are not.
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
