# Tiffin Interaction Standard (`INTERACTION_SPEC.md`)

The human-scale interaction rules that every app shell, Stage, overlay and generated page in tiffin follows.
A UI, touch, gesture, sheet or animation PR passes the §5 checklist before it merges (CLAUDE.md, Commits).

Sources, read 2026-12-16 (each line below names the one it rests on; a line with none is tiffin's own rule):
- **Vercel** `web-interface-guidelines` (`vercel-labs/web-interface-guidelines`, AGENTS.md).
- **Apple HIG**, Accessibility: iOS control size *default* 44×44 pt, *minimum* 28×28 pt.
- **Material 3**: touch target 48×48 dp; bottom sheets give a single-pointer alternative (a button) to every drag.
- **Vaul** (`emilkowalski/vaul`): React + Radix Dialog only, and marked unmaintained by its author. Not a dependency here;
  its release numbers are the reference for our sheets (§3).
- **@use-gesture** (`pmndrs/use-gesture`): React/vanilla hooks on Pointer Events, no release since 2024-03. Not a
  dependency here (the bridge is plain JS inside a sandboxed page); its `axis`/`threshold`/`filterTaps` rule is the
  reference for the bridge's own (§1).

Read again 2026-12-18 for §0 and §1, quoted where a line rests on them (from Apple's own page data, `developer.apple.com/tutorials/data/design/human-interface-guidelines/<page>.json`):
- **HIG Going full screen** (iOS/iPadOS and best practices; the macOS-only lines are not used).
- **HIG Gestures** ("Best practices", "Custom gestures"; the double-tap section is watchOS only).
- **HIG Layout** ("Guides and safe areas").
- **HIG Playing video**.
- Material 3 was not re-read on 12-18: its lines below stand as read 12-16.

---

## 0. The person's way through (what §1 is drawn from)

One stream, on a phone held in one hand. Each step: what they see, what their finger does.

1. **Open a tiffin.** The app opens on a page of it, playing, full-bleed under the header, the rail and the foot.
2. **Browse.** A sweep along the turning axis brings the next page; the foot's arrows and dots do the same with a tap. A tap
   on the page is the page's: a button presses, a link opens, a still area does nothing.
3. **Go into a page.** When they want the page alone (a game, a long read), they tap the rail's Focus button (`⛶`). Nothing else
   takes them there: not a tap on the page, not a pause, not the page asking.
4. **Use it.** The header, rail and foot are gone; every drag, pinch, key and tap the page takes is the page's.
5. **Look around without leaving.** A still tap on what the page does not take brings the marks back, and the page stands
   back so none lies on it. A tap on the page puts them away again.
6. **Leave.** With the marks up, the Focus button (pressed) takes them back to browsing. Escape and the system back do too.
   Nothing ends it on its own.
7. **Move on.** Back in browsing, the tiffins rail at the foot, a turn past the end of a tiffin, or the curtain's pill takes
   them to the next tiffin.

---

## 1. The Stage has two states (A ↔ B)

| State | Who owns the finger | Chrome (header, rail, foot) | In / out |
| --- | --- | --- | --- |
| **A · Browse** | **The app owns the turning axis** (up/down on Mine; sideways on the Lounge, owner 12-18, and on the others). A drag along it turns the page even on what the page claims (`owns()`: a canvas, a map, `touch-action: none`). Only a scroller in the page that can still move that way takes it first; at its end the next drag turns. The cross axis on a claimed element stays the page's (`keep`). **A tap is always the page's**: the app never reads it. | Stays as it is. A touch on the page never hides it (no `onTouched` → `calm`). | The default. |
| **B · Focus `⛶`** | **The page owns every drag, pinch, key and tap it takes** (`inside()` in the bridge). The app turns nothing. A still tap on what the page does not take (no control, no tap listener, not a page listening on its whole window) toggles the marks **up** (`up.ts`). | Gone: the page is full-bleed, and only `⛶` stays where the rail's Focus button stood, for a page that takes every tap. **Up**: the header, rail and foot slide and fade in; the page stands back, whole and rounded, into the room they leave (a transform only: its `--tf-safe-*` does not change). A tap on it puts them away. | In: the rail's Focus button. Up: that still tap, or `⛶`. Out: the rail's Focus button while up, `Esc`, the system back. |

Where each B rule rests:
- **In by a button only.** HIG Gestures: "people expect tap to activate or select an object. Avoid using a familiar gesture
  like tap or swipe to perform an action that's unique to your app." A still tap on what the page claims belongs to the
  page; taking it as "go full screen" was the full screen that seemed to come on by itself (owner 12-18). Retired: the grip (#613).
- **Out only when they choose.** HIG Going full screen: "Let people choose when to exit full-screen mode. People generally
  don't expect full-screen mode to end automatically."
- **The marks come back on a tap.** HIG Going full screen: "Prioritize content by temporarily hiding toolbars and navigation
  controls … let people restore the hidden elements with a familiar gesture or action like tapping." And: "a full-screen
  media experience needs to make playback controls persistently available or easy to reveal." The same tap hides them again.
- **The page stands back while they are up.** HIG Layout: a safe area is the area "that isn't covered on the edge by …
  another view within the window, like a toolbar"; respecting it keeps "content and controls" from being obstructed. The
  marks over the page in B up would lie on what the page drew for the whole screen, so the page makes room by a transform.
- **No double tap.** No HIG page read names a double tap for iOS (the double-tap section is watchOS). Waiting to tell a
  single tap from a double would hold every tap back, which §2 forbids (`touch-action: manipulation`, "no double-tap
  zoom wait", Vercel MUST), and a page's own double taps would be taken. Asked for by the owner on 12-18, and not done, for
  these reasons.
- **No edge pull.** HIG Gestures: "avoid creating a unique gesture to perform a standard action", and custom gestures only
  "when necessary". Leaving is a standard action with a button, a key and the system back. Retired: the left-edge pull (#649)
  and its 16 px `--tf-safe-left`; the foot band (#656, retired in #663).
- **Swipe down is not taken.** HIG names it as a restore gesture, but in B every drag is the page's (a game steers with it);
  the tap alone reveals.

- **Takes first** (owner 12-17; CONTEXT.md Take): on Mine a sweep sideways on a page that has other takes of its
  subject steps the take, and only past the first or the last does it do what it does on any page (the tiffin beside, the
  Lounge, Mine's fold into the gallery: a finger to the right goes back a take before it folds). Which of the two a drag is,
  is known when it locks, from where it is going, and kept to its end. Liked and Favorites turn sideways already: they
  list the take that was marked, alone. The button is the marks above the title (one per take, 44 px each), the key ← →.
  On what the page claims, the cross axis stays the page's (`keep`): its takes are reached there by the marks and the keys.
  On the Lounge (owner 12-18) the sideways sweep turns the page itself; a page's takes are reached by the marks and the keys.
  In B there are no takes: the page has every gesture.
- One gesture, one result: an axis belongs to one owner in each state. (Sourced by Vercel's "animations interruptible
  and input-driven" and M3's single-pointer alternatives; the one-meaning rule itself is ours.)
- The bridge decides like `@use-gesture`'s `axis: 'lock'`: no owner until the finger has gone 10 px, then the axis is
  the one at least 1.5× the other, and it is kept to the end of the drag. A still tap is under 10 px (use-gesture's
  `filterTaps` uses 3 px; a finger on glass moves more).
- Known limit: while the app turns on a claimed element, the page still hears its own `pointermove` for that drag. A
  sandboxed page's events cannot be taken back.

## 2. Human scale

- **Hit area**: every control on a phone ≥ 44×44 px, whatever its drawn size; ≥ 24×24 px elsewhere (Vercel). Apple's
  floor is 28×28 pt and its default 44×44 pt; M3 asks 48×48 dp. Tiffin holds 44.
- **Thumb zone**: the Stage's own controls (foot ‹/›, dots, rail, talk) sit in the lower third. Destructive actions
  stand apart from them. In B, `⛶` stands where the rail's Focus button stood, so the thumb that went in finds the way back in the same place (owner 12-18); the page is told that right edge in `--tf-safe-right`.
- **Press feedback** (ours; no source names a number): the pressed look starts on `:active`, with no delay, and
  settles within 150 ms.
- **Controls**: `touch-action: manipulation` (no double-tap zoom wait) (Vercel MUST); `-webkit-tap-highlight-color`
  set (Vercel SHOULD).
- **Zoom is never shut off** (Vercel NEVER: `user-scalable=no`, `maximum-scale=1`). The one exception:
  `viewport.ts` `heal` adds `maximum-scale=1` for a single frame to undo iOS's stuck zoom after the keyboard, and
  takes it off on the next frame.
- **Every swipe, drag or pinch has a tap and a key**: a button, and `←/→/↑/↓/Esc` (M3 bottom sheets; Vercel).

## 3. Drag and motion

- **1:1 tracking**: a sheet, card or page follows the finger, and settles with the speed it was let go at.
- **Sheet release** (Vaul's numbers): it closes when let go faster than 0.4 px/ms toward closed, or past 25 % of its
  height; a drag that starts within 100 ms of the sheet's own scroll scrolls, never drags; the ease is
  `cubic-bezier(.32, .72, 0, 1)` over 500 ms or less.
- **Overscroll**: modals, drawers and sheets `overscroll-behavior: contain` (Vercel MUST).
- **While dragging**: no text selection, and `inert` on the dragged element (Vercel MUST; not on everything else).
- **Compositor only**: animate `transform` and `opacity`; never `transition: all` (Vercel). Every motion stops when a
  finger comes down (Vercel: interruptible), and `prefers-reduced-motion` shows the end state at once.
- **Off-stage pages rest**: a page not on stage has its `requestAnimationFrame` held and its CSS animations paused.

## 4. Safe area, layout, access

- **Safe area**: full-bleed (`100dvh`) honours `env(safe-area-inset-*)` and the measured chrome box `--tf-safe-*`, so
  nothing of a page lies under the notch, the home bar or the app's marks.
- **No stray scrollbars**: containers `overflow-x: hidden`, flex children `min-width: 0`, empty strings and lists draw.
- **Semantics**: actions are `<button>`, places are `<a>`, icon-only buttons have `aria-label`, focus shows with
  `:focus-visible` (never `outline: none` without a replacement), async changes speak through `aria-live="polite"`
  (Vercel).
- **Performance**: batch layout reads and writes, no reflow loops (Vercel); lists over 50 items are virtualized
  (Vercel); a page off stage asking `tiffin.action` is answered `OFF_STAGE` at once.

## 5. PR checklist (merge blocks on any box)

- [ ] A phone control under 44×44 px.
- [ ] `transition: all`, or a property other than `transform`/`opacity` animated.
- [ ] A missing `touch-action`, so a drag of the page and the turn fight (or a control waits for double-tap).
- [ ] The chrome hiding, or the screen jumping, on a first touch in State A.
- [ ] A modal or sheet without `overscroll-behavior: contain`, or text selectable mid-drag.
- [ ] `prefers-reduced-motion` not honoured.
- [ ] A swipe or drag with no button and no key.
- [ ] A HUD under the notch, the home bar or the app's marks (`env(safe-area-inset-*)`, `--tf-safe-*`).

Tests that hold this: `tests/interaction.test.ts` (the CSS rules above), `tests/stealth.test.ts` (A keeps its chrome),
`tests/focus.e2e.mjs` (B), and the probe `docs/qa/2026-12-16-interaction-spec/probe.mjs`.
