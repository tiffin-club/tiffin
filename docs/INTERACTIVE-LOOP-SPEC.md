# The interactive loop: from Touch to Spin-off (spec draft)

Status: **draft for discussion, 2026-12-28**. This is a Draft PR: no UI, schema, migration or tool change
rides with it. The owner and Claude Code read it together and settle the open questions at the end
before anything is built. The design of 2026-12-28 (시안) is where the four ideas were approved; it has
not reached staging yet — **시안 → staging** is the step this document prepares.

The person's way through tiffin already has a strong first half: they watch a work (**Play**), enter it
and move it with their hands (**Touch**), and say what to change in one line at its foot (`AskLine.tsx`).
What ends too early is the **hand-over**. What they just did with their hands dies with the frame; the
moment they have made something they like is not the moment they are offered to keep it; and the maker
never feels the return of the line unless they go looking.

This document is about closing that loop without taking a single pixel back from the work. Four pillars,
one rule:

> **The work keeps the screen. Everything this loop adds stands at its edge, or after it.**

---

## The words

| Word | What it is here | Where it is today |
|---|---|---|
| **Play** | A work playing as a spectator: a card in the Lounge grid, the reel, a card in a chat. The stage takes 95% of a 390×844 phone (5 buttons kept). | `docs/INTERACTION_SPEC.md` §1, state A (`inplace.ts`, `Reel.tsx`) |
| **Touch** | The work is entered and the page owns the finger. The stage takes 99.3% of the phone (1 button kept: `✕`). | §1, state B (**Focus**) |
| **Ask** | What the person says over a work while it plays; on someone else's work it comes to a spin-off. | `CONTEXT.md` "Ask", `src/ask/asks.ts`, `take_ask` |
| **Spin-off** | A new work someone made from another's; it names the page it came from, and all of them are one **Line**. | `CONTEXT.md` "Spin-off", `docs/SPIN-OFF-LINE.md` |
| **`state_snapshot`** | A tiny JSON summary a page gives of *where the person is in it* (camera, the part open, the value chosen) — the page's own words, free-form. | new (pillar 1) |
| **Ambient** | A quiet change on a surface the maker is already on, seen only if they look. | new (pillar 2) |
| **Breakpoint** | A moment where one thing has finished and the person is deciding what next; the only place a card of the app's (discovery, later a sponsor) may stand. | new (pillar 3) |
| **Trigger** | The one-line offer that appears at the foot after the person has actually touched the work and paused. | new (pillar 4) |

Examples are anonymous throughout: **User A** made the original, **User B** touches it.

---

## The loop, end to end

1. User A's work plays in the Lounge or the reel — **Play**, 95% of the screen.
2. User B presses into it — **Touch**, 99.3%. After 2 real touches and a 0.5 s pause, one quiet line at
   the foot: **Spin off from here** *(pillar 4)*.
3. User B presses it. The page's own **state snapshot** (a few hundred bytes) is read through the
   bridge; the ask carries the version on stage and the snapshot to User B's AI *(pillar 1)*.
4. The AI makes the spin-off from that point; the call carries `made_from` beside `state_snapshot`; the
   new work joins the **Line**.
5. User A's **Mine** card shows a quiet `+1 Line` — no toast *(pillar 2)*.
6. User A opens the line out of curiosity, touches the spin-off, and the loop turns again.
7. Between works, at a **natural breakpoint**, a labelled card (a discovery prompt today, a sponsor
   later) may stand in the flow — never over a work *(pillar 3)*.

Each pillar stands on its own; 1 and 4 are one loop and make most sense as one unit of work.

---

## 1. `state_snapshot` — from Touch to Spin-off

**The gap.** Touch happens inside the sandboxed page. When User B opens a deck, turns the model and
toggles a part to "open", that lives in the frame's memory only. The moment they start a spin-off, the
frame resets to the work as it was: the AI starts from the closed original, not from the thing User B
was just looking at. "Spin off from here" is a promise the system cannot keep yet.

**What it is.** A bridge, not a feature: `Touch` already reaches the app through the bridge
(`src/play/bridge.ts`). The page declares — if it wants to — how to describe "where the person is in
it". When the person pauses in Touch, the bridge asks for that description once, in the page's own
terms, and the app holds the tiny JSON until it is needed. Zero server cost: nothing is sent anywhere
while playing or touching; the snapshot travels only when the person themselves acts.

### The contract (minimal)

**In the page** (through the existing bridge script, beside `tiffin.live(fn)`):

```js
// The page's own words for "where the person is". Return a plain JSON object, or null.
tiffin.state(() => ({
  view: { yaw: 0.32, pitch: 0.12, zoom: 1.4 },
  open: ["deck-3"],
  selected: "pool"
}));
```

- Free-form: tiffin imposes no keys, no genre schema, no required field. The page decides what "here"
  means for it. For one work it is a camera and an open part; for another it is the step of a recipe,
  the page of a book, the city on a map.
- Plain JSON only: object, ≤ 2 KB serialised (a typical snapshot is a few hundred bytes), depth ≤ 4,
  no string over 300 characters. Anything else is dropped silently by the bridge.
- A page that never calls `tiffin.state` is untouched: no message, no error, today's behaviour exactly.

**On the wire** (two messages, both through the existing `window.postMessage` bridge):

| Direction | Message | When |
|---|---|---|
| app → page | `{ tiffin: 'snapshot' }` | 600 ms after the last touch in Touch, and once before leaving Touch |
| page → app | `{ tiffin: 'state', snapshot: { ... } }` | the answer to that one request, or silence if the page declares none or `fn` throws |

- Nothing is asked per touch: one request after the pause. The bridge calls `fn` inside `try/catch`,
  JSON round-trips the result and enforces the cap.
- **The app keeps it in memory only** for that Touch session on that work version: cleared on Restart,
  on Leave, on a version change, on reload. Never written to D1/R2, never in analytics.
- The app never reads the page's DOM, storage or fields into a snapshot. The snapshot is the page's own
  declared summary and nothing else. Credential fields already never leave the page
  (`bridge.client.js`, `credential`) and are not part of this.
- **The original's maker never sees it.** Another person's snapshot never leaves the person who made it
  and their own AI.

**On the ask** (the person's own action: the trigger line, the Ask line, or any path that starts a
spin-off from the work on stage):

- The ask carries `state_snapshot` as an optional field beside what the ask already carries (`from`
  the version on stage, `label`, `proposed`).
- `take_ask` shows it to the person's AI in its own cleared line, after the ask's words and the
  version — and only to that AI:

```
They stopped at this view: {"view":{"yaw":0.32,"pitch":0.12,"zoom":1.4},"open":["deck-3"],"selected":"pool"}
Where they stood when they asked — a pointer to what they touched, not a spec of the page to make.
Start from it where it helps; go past it where you can make something better.
```

**On the upload**: `publish_page` (and `update_page` when a line is joined later) accepts an optional
`state_snapshot` beside `made_from` (`pg_x@3`), the same object the agent was shown. `made_from` alone
is unchanged. tiffin checks nothing about it against the new page.

### The Bitter Lesson guardrail (the owner's explicit concern)

> **The snapshot is a pointer, not a prescription.**
> It says where the person stood when they asked — the thing they were touching. It is not a
> specification of the next page, not an opening state the next page must reproduce, and not something
> tiffin verifies. No check compares the new page with the snapshot; no rubric scores fidelity to it;
> no tool description says "keep every value".
>
> Every word a model reads about it stays permissive: *where they stood — start from it where it helps,
> go past it where you can make something better*. A stronger model in 2027 must be able to read the
> same object and do something finer than copy it. What every page owes the person is that it honours
> what they just touched — the **intent** — never the literal serialisation.
>
> Corollary: no schema on the snapshot, no genre-specific fields, no required keys, no directive added
> to `/llms.txt`. One short line in `take_ask` and one property description on the upload tools is the
> whole of what the model is told.

### Never

- Serialising the DOM, `localStorage`, `IndexedDB` or field values into a snapshot.
- A server round trip per touch, or any snapshot sent while playing or touching.
- Requiring a page to implement it, or a work failing without one.
- Validating, scoring or requiring that the new page opens in the snapshot's state.
- Showing the snapshot to the original's maker, or to anyone but the asking person's own AI.

---

## 2. Ambient indicator — the quiet pull back to the Line

**The gap.** The strongest reason a maker opens tiffin again is that someone they do not know made a
new work from theirs. That is a pull model today: the maker sees it only if they happen to open the
line. The owner named the wrong fix outright — a push ("why is this covering my experience?"). The
right fix is an **ambient indicator**: a quiet change on a surface the maker is already on, which they
open out of curiosity. Figma (presence and comment markers in the toolbar), Linear (an inbox count on
an existing surface, no toast) are the references.

### Where it may stand — existing surfaces only, never over a work

| Surface | Signal | When |
|---|---|---|
| The work's card in **Mine** (corner of its picture) | `+2 Line` (or `2 spin-offs`) | spin-offs the maker may see joined the line after they last opened it |
| The **line** under the work (`LineStrip.tsx`) | the new step stands last, as it already does — the figure that waits for a change | while the line is open |
| The **header**, at the profile's corner (optional, discuss) | one small number | new spin-offs since the maker last opened Mine |

- **Only the maker.** A viewer of the original sees nothing.
- **Only what the maker may already see** by the line's own rules: a spin-off in the Lounge, or one its
  maker showed them. The signal never reveals a private spin-off.
- **A version is not a spin-off.** The maker's own change of their own page counts for nothing.
- **Opening the line clears it.** The act of opening is the seen, nothing else is required.
- **Still, not loud:** no pulse, no red dot, no `!`, no sound, no haptic, no motion that pulls the eye
  when it is not being looked at. It settles in with the existing fade, once. With reduced motion it
  is simply there.
- **Zero push transport:** no email, no OS notification, no app-icon badge, no inbox, no worker.

### The contract (read on demand, no event delivery)

- The event *a spin-off joined a line* already exists as the upload that joins it (`made_from`,
  `joinsLine`). Nothing is delivered: the count is derived when the maker reads.
- `GET /api/pages/{id}/line` gains, for the maker alone, `unseen` — how many nodes came after their
  watermark. `at`, `nodes`, `more` are unchanged.
- Mine's cards for the maker gain one number (`newSpins`) on a work whose line has unseen spin-offs.
- **One watermark**, not an event row per spin-off: when the maker opens the line (the LineStrip or
  the line's entry in Details), one timestamp is written for that maker and that work (e.g. a
  `line_seen (person_id, page_id, at)` row). Everything newer than it is unseen.

---

## 3. Natural breakpoints — where a sponsor or a discovery may stand

**The references.** TikTok puts cards between videos, never over one. Pinterest puts a card between
pins. A grocery store puts the milk at the back because people already walk that path — it never
blocks the aisle. The same in tiffin: the stage belongs wholly to the work; a card of the app's may
stand only where a person has finished one thing and is deciding what to do next.

**The rule — zero during the work:**

- **Play** (95%): zero ads, zero banners, zero pop-ups, zero new chrome.
- **Touch** (99.3%): the same. No slot, no overlay, no bottom bar, no badge.
- This is `INTERACTION_SPEC.md` §0's rule ("nothing of the app's lies over a work"), stated for
  sponsorship too: **a slot is never a layer.**

### The slots (only these)

| Slot | Where the person is at that moment | What may stand there |
|---|---|---|
| `tiffin-end` | the last chapter (n/n) of a tiffin is playing and a turn would leave it | one card in the place the next tiffin would come |
| `reel-next` | after a reel work has played to its end, or the person has rested on it, the card that would come on the next turn | one reel page — the next item, not drawn over the finished one |
| `round-end` | the Lounge grid turns over into its next round (`magazine.ts` `ROUNDS`, `endless()`) | one card in the grid flow, not floating |
| `after-game` | a game's result screen is dismissed | one card before the next work |

### The slot contract

- **A slot is a card, never an overlay**: the footprint of a work card (or a reel page), in flow, in
  the same geometry, and labelled **Sponsored** in words. It has no maker, no Like, no comment, no
  spin-off, no Ask.
- At most one slot per breakpoint; never two in a row; never the same sponsor twice in a session;
  never while an ask is waiting, nor within a minute of the spin-off trigger being pressed.
- A slot never plays sound and never runs motion the work would not in the same place; reduced motion
  shows its still picture.
- A slot never takes a tap meant for a work: it is not under the finger, and the turn past it is the
  same single gesture as any card.
- **None in Mine, none in Touch, none in a chat card, none on a line.**
- **Discovery before sponsors:** the same slots may carry a discovery prompt ("more like this", a
  maker's other work) before any sponsor exists. The contract is the slot, not the advertiser.
- **No ad network, no SDK, no fill logic** in the first build. The slot list and the rule land first,
  held by a test that no slot renders while a work is in Play or Touch. The frequency cap is a setting
  (e.g. at most one slot per 12 works seen); its number is settled in the build.

---

## 4. In-context trigger — the half-second offer after Touch

**The gap.** The way to spin off a work lives behind the rail / `⋯` / the Ask line. That is right for
someone who goes looking, and wrong for the moment right after the person has changed something they
like: by the time they find it, the impulse has cooled.

**The references.** CapCut and Canva put their contextual action where the edit just happened, and
only after it happened. So: not a `Make my version` button pinned on screen — pinned, it stops being
an offer and becomes furniture. One line, at the foot, after real touching and a pause.

**What it is.** One quiet line at the foot, in the place the ask line already stands (`AskLine.tsx`,
between `✕` and `⋯`), reading **Spin off from here** — the words a card in a chat already uses for the
same act. One press starts the spin-off with the current `state_snapshot` attached.

**When it may appear** (all must hold):

1. In **Touch** (Focus), on a work others may spin off (`spinsAt` in `src/page/door.ts`), never on a
   work whose spin-offs are off, never in Play or the reel.
2. The person has made **at least 2 touches** on the page this session — the bridge's `touch` in
   Touch. Not the tap that entered Touch, not a scroll, not a page turn (the edge sweep, a key), not a
   tap on the app's own marks.
3. The last touch is **≥ 500 ms** old and no finger is resting on the page. (Today the bridge says
   `touch` at finger-down and `tap` at a still lift, and `hand` only for a page that is played — so the
   build likely needs one small bridge addition here. Open question 13.)
4. Not a game: a page played with the hands (`tiffin-mode` `play`) keeps its screen; the same act stays
   in `⋯` for it.
5. It was not just shown and ignored: once faded, it stays away until 2 more touches; once per work
   per Touch session.

**When it stands and how it leaves.** Same safe rule as the ask line: clear of the page's own controls
(`safe.ts` `footAt`); over a page that leaves no room at the foot, it waits behind `⋯`. Hit area
≥ 44×44 px. It fades on its own after ~4 s, or at the next touch, leaving nothing behind — no collapsed
pill, no permanent button. Reduced motion: appears and leaves without a fade.

**What a press does.** One press, no dialog, no sheet: it says the ask as the person's own — `from`
the version on stage, the words of the label (which `take_ask` already quotes as `They pressed: "…"`)
— and attaches the `state_snapshot`. The work keeps playing; the line says it waits for their AI; the
AI is told the version, the words and where the person stood.

**Never:** before any touch; on the first tap (the tap is the way in); while a finger is down; during
Play; on a work whose maker turned spin-offs off; as a permanent button; as a modal; twice for the same
pause; with sound.

---

## Explicit non-goals (the anti-pattern wall)

- **No interruptive push.** No toast, banner, modal, pop-up, sound, haptic, OS notification, email or
  app-icon badge for anything this spec adds. Anything that covers the stage or blocks watching and
  touching is wrong even when it "works".
- **No permanent furniture.** No always-on "Make my version" button, no sticky ad bar, no floating
  widget.
- **No overlay, ever.** Nothing of the app's over a work in Play or Touch; no slot, trigger or signal
  is a layer.
- **No prescription to the model** (see pillar 1): never a spec, never a fidelity check, no genre
  schema, no required keys.
- **No scraping of the person.** No DOM dump, no storage serialisation, no keystroke capture; nothing
  from a credential field; a snapshot stays local until the person's own action sends it.
- **No leak to the maker.** The original's maker never sees another person's snapshot or words.
- **No push infrastructure.** No notification worker, no per-event fan-out for ambient counts.
- **No ads wired.** No SDK, no network, no fill — only slots and the rule.
- **No new visual language.** The existing foot line, the existing card corner, the existing line and
  reel components.
- **No schema drift.** Each new field or argument has one name, read by the tool description, the API
  and the screen alike, held by a contract test.

---

## Open questions for Claude Code

1. **Order of work.** One PR each (repo rule): (a) snapshot bridge + contextual trigger — one loop;
   (b) the ambient count; (c) breakpoint slots with the no-slot-in-Touch test. (b) and (c) do not
   depend on each other; both depend on nothing in (a) except the loop's naming. Agree?
2. **Page-side API.** `tiffin.state(fn)` beside `tiffin.live(fn)` / `tiffin.ask`, or a `<meta>` tag?
   Our lean: `tiffin.state(fn)`; the bridge calls it only on the app's `{tiffin:'snapshot'}`, inside
   `try/catch`, JSON round-trip, cap 2 KB.
3. **A fallback with no page change.** Pages that already call `tiffin.action` keep the person's keys
   (`mine`). Should a page that never calls `tiffin.state` send those keys as a default snapshot, or
   stay silent? Our lean: stay silent at first — kept keys are saved preferences, not the view now;
   revisit if pages rarely declare a snapshot.
4. **Where the snapshot rides.** The ask (`state_snapshot` optional in the ask body, shown by
   `take_ask`) and `publish_page` / `update_page` beside `made_from`. Should it be kept after the ask
   ends (a JSON field in `page_terms` like `open_source` / `brief`), or is the ask the carrier? Our
   lean: the ask is the carrier; nothing kept on the page at first, no column.
5. **The words to the model.** One permissive line in `take_ask`; the upload tools' property
   description no more than "optional: where the person stood when they asked". No directive in
   `/llms.txt`, no rubric, no check. Agree?
6. **Ambient source.** Derived on read from the existing line tables plus one watermark per
   (maker, work), or an event row per spin-off? Our lean: one watermark; `unseen` on the line read,
   `newSpins` on Mine's cards.
7. **Where the watermark is written.** Opening the LineStrip, opening the line's entry in Details,
   or both? Our lean: any open of the line — one function both call.
8. **Breakpoints against today's screens.** The Lounge grid is endless (`endless()`) and a "round" is
   not a boundary a person can feel; the reel turns forever too. Are `tiffin-end` and `reel-next` the
   two real ones, with `round-end` and `after-game` left until a fill exists? Our lean: yes, start
   with `tiffin-end` and `reel-next`.
9. **Games.** The trigger waits in `⋯` for a page played with the hands (no overlay while it is
   played). Agree?
10. **The label.** `Spin off from here` (already in a chat card) or `Make my version`? UI text is
    English. Our lean: `Spin off from here` — one noun everywhere.
11. **On press.** Does the trigger create the ask directly (words = the label, the snapshot attached),
    or open the ask line pre-filled? Our lean: direct, one press.
12. **`update_page`.** Accept `state_snapshot` beside `made_from` there too (a line joined later), for
    symmetry with `publish_page`?
13. **A finger-up signal in Touch.** The bridge's `hand` is said only for a page that is played
    (`tiffin-mode` `play`), and `tap` only for a still press under 300 ms. To hold "no finger is
    resting on the page" for any page, add a finger-up (`touchend` / `pointerup`) signal in Touch, or
    let `hand` go for every page in Touch? Our lean: the smallest addition — `hand` for every page in
    Touch.

---

## Done when (checked in the build, not in this PR)

- [ ] A page that never calls `tiffin.state` sends no `state` message and behaves exactly as today.
- [ ] The bridge asks nothing per touch: one `{tiffin:'snapshot'}` after a 600 ms pause and once
      before leaving Touch.
- [ ] An oversize, non-JSON or throwing `fn` is dropped silently and never breaks the bridge.
- [ ] No snapshot reaches the server except on the person's own ask or upload; nothing is stored for a
      pass-through.
- [ ] `take_ask` shows the snapshot to the asking person's AI alone; the original's maker sees nothing.
- [ ] `publish_page(made_from: 'pg_x@3')` without `state_snapshot` behaves byte-for-byte as today; with
      it, nothing is compared against the new page.
- [ ] No new chrome over a work: a test holds zero slot, zero trigger and zero indicator in Play and
      Touch (extends `tests/interaction.test.ts`, `tests/stealth.test.ts`).
- [ ] The trigger never appears before 2 touches + a 500 ms pause with no finger resting on the page;
      absent in Play, in a game and when spin-offs are off; hit area ≥ 44 px; reduced motion shows no
      fade.
- [ ] The ambient count appears only for the maker, only for works they may already see, clears when
      the line is opened, and creates no push, email or badge anywhere.
- [ ] A slot is one card in flow, labelled Sponsored; never two in a row; never in Touch or Mine; no
      sound; frequency capped.
- [ ] Every UI change of the build passes `docs/INTERACTION_SPEC.md` §5.

---

## Sources

- The 2026-12-28 design (시안) measurement on a 390×844 phone: stage share — ordinary detail 59.8%,
  Play 95.0%, Touch 99.3%; and its "after an edit" card: the state just changed becomes the spin-off's
  starting point, one offer only.
- Patterns named in the discussion, not copied: Figma (ambient presence, comment markers), Linear
  (inbox count), TikTok (feed interstitials), Pinterest (between-pin cards), CapCut / Canva
  (contextual actions after an edit), grocery store traffic flow (end-cap along the path; the aisle is
  never blocked).
- Today's tiffin places this rests on: `docs/INTERACTION_SPEC.md` §0–§1 (the person's way through,
  the Stage's states), `docs/SPIN-OFF-LINE.md` (the line, `made_from`), `app-shell/src/play/bridge.ts`
  (the bridge's messages), `app-shell/src/page/door.ts` (`spinsAt`), `app-shell/web/src/AskLine.tsx`,
  `LineStrip.tsx`, `safe.ts`, `magazine.ts`.
