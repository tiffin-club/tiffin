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

1. **Open a tiffin.** The app opens on a page of it, playing, as a card that starts below the header; the rail and the foot
   float over its right edge and its foot.
2. **Browse.** A sweep along the turning axis brings the next page; the foot's arrows and dots do the same with a tap. The
   page is looked at here, not played: no press of it reaches it.
3. **Go into a page.** A tap on the page (or a double tap) or the rail's Focus button (`⛶`): the card grows from its place to
   the whole screen.
4. **Use it.** The header, rail and foot are gone; every tap, drag, pinch and key is the page's. Only `✕` stays, at the top right.
5. **Leave.** `✕`, a pull down from the page's top edge, Escape or the system back: the page goes back into its card. Nothing
   ends it on its own.
6. **Move on.** Back in browsing, the tiffins rail at the foot, a turn past the end of a tiffin, or the curtain's pill takes
   them to the next tiffin.

---

## 1. The Stage has two states (A ↔ B)

| State | Who owns the finger | Chrome (header, rail, foot) | In / out |
| --- | --- | --- | --- |
| **A · Browse** | **The app owns the turning axis** (up/down on Mine; sideways on the Lounge, owner 12-18, and on the others). A drag along it turns the page even on what the page claims (`owns()`: a canvas, a map, `touch-action: none`). Only a scroller in the page that can still move that way takes it first; at its end the next drag turns. **No press of the page reaches it** (the bridge's `looked()`); its own scrolling stays. **A tap on it is the way into B** (`enter`). | Stays as it is; the page is a card below the header (`.app:not([data-focus]) .pages { top }`). Nothing hides the chrome out of Focus: no touch on the page, and no wait with no hand (owner 12-19; the 2.5 s step-back is gone). | The default. |
| **B · Focus `⛶`** | **The page owns every tap, drag, pinch and key** (`inside()` in the bridge). The app turns nothing and reads nothing, but a pull down that begins in the page's top 48 px (`down`). | Gone: the page has the whole screen. Only `✕` stays, at the top right, inside the insets. | In: a tap or a double tap on the page, or the rail's Focus button; the card grows from its place (a transform). Out: `✕`, a pull down from the top edge, `Esc`, the system back; the page goes back into its card. |

Where each rule rests (owner 12-19, over the HIG reading of 12-18):
- **A is looked at, B is played.** The owner's rule: browse is for choosing, a page is played inside Focus. So a tap in A is
  the app's way in, and no press reaches the page there; HIG Gestures asks that a familiar gesture not do an app-only thing, and
  the owner chose this over it (12-19), as a gallery opens a photo with a tap.
- **A double tap leads in too.** The first tap already leads in; the second, within 450 ms of Focus beginning (bridge
  `SECOND`), is kept from the page, so it never presses what the first tap opened. No tap waits to learn whether a second comes.
- **Grows from its place.** The card grows to the screen and goes back into it, a transform only (§3, compositor only).
- **Out only when they choose.** HIG Going full screen: "Let people choose when to exit full-screen mode." The ways out are a
  button (`✕`, where a full-screen view keeps its close), a pull down (as a sheet is pulled down), a key and the system back.
  The pull begins only at the top edge, so a page that steers with a drag down keeps it.
- **Retired** (12-19): the marks up on a tap in B and the page stepped back (#663, `up.ts`), `⛶` at the foot (#649).
- **Page below the header.** Nothing of the app lies over the page's top, so a page needs no rule to keep clear of it.

- **Takes first** (owner 12-17; CONTEXT.md Take): on Mine a sweep sideways on a page that has other takes of its
  subject steps the take, and only past the first or the last does it do what it does on any page (the tiffin beside, the
  Lounge, Mine's fold into the gallery: a finger to the right goes back a take before it folds). Which of the two a drag is,
  is known when it locks, from where it is going, and kept to its end. Liked and Favorites turn sideways already: they
  list the take that was marked, alone. The button is the marks at the head of the title's line (one per take, 44 px each), the key ← →.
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
  stand apart from them. In B the way back is `✕` at the top right (owner 12-19); a pull down or the system back are under the thumb.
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

- **Safe area**: the app's own marks honour `env(safe-area-inset-*)`. A page is not told to keep out of a box (owner 12-19):
  out of Focus it is a card below the header, looked at; in Focus it has the whole screen. `--tf-safe-*` is still told, for
  pages made before.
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
