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

The Lounge first, on a phone held in one hand (owner 2026-12-20, final). Each step: what they see, what their finger does.

1. **Open tiffin.** Always the Lounge: the newest work they have not read first and largest under the header, the next row in
   sight below it, and the rest in rows with no end (two across on a phone, three on a tablet, five on a computer; `feed.ts`).
   It scrolls, up and down. Where the scroll rests one work plays in its card, heard (below), and takes no touch (owner 12-21, `inplace.ts`); one of
   each of the next two rows is loaded and held. With reduced motion each is its picture. Its name, its maker and `⋯` stand under a
   work and the header has a place of its own: nothing of the app's lies over a work. `⋯` opens its menu at the foot, with the rail's own actions
   first; no rail stands in the grid, and a finger that rests there does no more than a tap (owner 12-25).
2. **Go to their own.** Only the header's Lounge and Mine turn the cube to the Profile (their uploads, what they saved,
   what they read); no sweep or overscroll does.
   The person's picture, at the right, opens Settings: what can be set, what was hidden and the Trash; no list of works stands there. Escape and back go one step. An AI that is connected has a small still
   point under its mark there, a hollow one where it has to be connected again.
   Mine scrolls down (01-02): what changed last, large, and on a wide window lying on a bench that stays while the shelf goes by; then the months or, grouped by their
   agent, the groups, each whole under its name, whose press lays that group out as a grid. Under them *Made from yours* and *From others* are a row each, swept across; its name opens
   all of it as a grid, so nothing needs the sweep. All opens every one, a page at a time; Ask my agent to group copies the line for their agent.
   A card plays while a mouse rests on it 0.3 s, one at a time; never by itself or under a finger, nor with reduced
   motion or data saving. A press does what it did: it is an extra, and a key loses nothing by it.
   In Mine a card shows what a tap does (12-22): a work plays; a tiffin of several is one picture with how many it holds, and a tap lays
   it out in Mine's place (`Bundle.tsx`, 01-02): its own works and nothing else, each by its own number and name, what all their names begin with said once
   over them. An arena (several models, or works made from one another) has the one liked most in front, and Compare stands them at one size, playing side by side, at most four;
   a daily has its latest issue in front and the earlier ones in a list by the day; a series stands in order (`src/page/bundlekind.ts`). It scrolls down.
   Back, Escape or the system back leads out of Compare first, then to the shelves, where they were; closing a chapter leads to the tiffin
   laid out, that chapter marked.
   **The drawer** (`Drawer.tsx`). The button before the two places (left of the mark where there is room) brings it in from the left in 400 ms; a press beside it, Escape, the system
   back or a sweep to the left (past 28% of it, or quicker than .4 px a ms; it follows the hand) puts it away in 320, and what was looked at is where it was. No sweep from the edge opens it:
   that is the phone's own back. A kind in it makes the Lounge that kind alone, from its top, its name where the mark was; the name opens the drawer again, and Back, or the Lounge pressed again, is all of it.
   Before the kinds stands News, with the pictures of the works something came back to, only while something did and has not been looked at: pressed, the cloth opens on it. Nothing comes down by itself and no work is named before it is asked for: until then there is a light at the edge of the screen and a dot on the menu. After them Played and Saved, each a row of covers whose name opens all of it in the Index. At its foot New, Search and Settings.
   **Somebody with no account, over a work whose maker opened versions** (`Guest.tsx`). The pen opens the same field, with no faces and no `+`. What they said stands over the work with a lock, a press on
   it is the field again, and the field's place is *Make yours* with three AIs. One press copies the line, hangs the cloth with where to paste it, and opens that AI 1.32 s later, only if the copy went
   through. The same line is copied for as long as it lives; past its time the press makes a new one. When their AI takes it the cloth goes up and the talk is there; after 20 s *Add the file* is under it. Their version
   plays in place of the work, and only then is there *Sign in to keep it*: a sign-in keeps it in one step.
   Opened by its link the work is alone on the screen, with every touch. After two touches (a mouse: 160 px over it is one) and 0.5 s of rest the way back, the ⋯ and the pen come, the pen with the faces of the two most
   liked who said something; a touch makes them marks, and after 3.6 s they stay marks. Tab brings them at once. In a wide window the words have a column at the right and the work moves to the middle of the rest.
   Over a version of theirs the work it came from is beside it: held (or pressed by a key), it is seen in its place.
3. **Open a work: the reel** (owner 12-25, `Reel.tsx`). A tap on a card brings the work out of it over the whole screen, playing, still
   untouched. A swipe up is the next work, a swipe down the one before (the wheel, ↑ ↓ and Page keys too), turned as the person chose. The
   header is away and only `✕` stands, faint. A quick tap brings the work's rail and its place, whose two buttons turn the reel, around the work set back as in 4; a press on the work
   or Escape puts them away. Escape then opens the menu (5). `✕` or the system back leads to the grid, into the card of the work the reel stood on.
   It is one page all the way (owner 12-28, `lent.ts`): the card, the reel, the whole screen, the hands and the grid again show the same frame, never loaded again, so what it plays goes on.
   Where works turn as paper, a cube or a fade, with reduced motion, and for a work of slides, the reel loads its own.
   **Go deeper: Focus.** The hand is the way in, one press. A tap on a work that is only watched does nothing to it: its name comes, and the hand answers where it stands (a ring, twice).
   A finger that rests on the work is the same as the hand, as a shortcut: after 700 ms the hand lights, and the work is touched as the finger lifts; moving first only turns. The work never bends, sinks
   or blurs for a press, and no button goes (`shield.ts`). The very page that played goes on, now touched.
**Where the buttons stand** (owner 12-27, 12-30; over every earlier word here on `✕`, `⋯` and the foot; `web/src/rowed.ts`): off the work. Over the whole screen, in the reel and in B, nothing of the
app's lies on a work and every touch on the work is its own. The buttons stand in **one thin row over it**, on the app's own ground whatever plays (4 + 48 + 8 px under the device's own edge; 56 px ones from 1200 px): three things in it, Back at the left,
`⋯` at the right, and between them, in the middle of the screen, one glass with what one does to the work: the hand, Pause, `Sound` and the pen, each in its own place always. In B the hand's place is lit and the rest stays as it was, so how the work is touched and heard is
read there at any time: waves, it is heard; crossed out, it is not; the bare speaker, faint, there is nothing in it to hear. A pen that is faint says that this work is not one's to change. The work is laid out under the row from the start, so nothing moves or is laid out anew when it goes into the hands and out. Its place goes by the size of the screen, never by what a work is.
On its side the row stands at the end where the work begins. On a phone that lies (lower than 600 px) height is what there is least of: the same buttons stand **at its two ends**, each end as wide as what the device takes there and 64 px at the least, and the work
has all of the height between them: Back at the top left with the hand and Pause at its foot, `⋯` at the top right with `Sound` and the pen at its foot, where the thumbs are. On a wide screen a work that stands upright has them **at its sides** and there is no row: Back and the hand at the top left, Pause at the bottom left, `⋯` and `Sound` at the
top right, the pen at the bottom right. Slides that lie wide keep a room of their own for them. Under the row nothing comes over the work by itself, its name neither: a quick tap in the reel calls the name and its maker for a moment, and what was asked for (the line, a menu) may stand over it. Who paid for a work is told on it at all times.
The hand goes into B and, pressed again, back to where it was pressed; it stands on the work's own screen too, left of Play, and there takes the work to the whole screen and into the hands in one press. Paused, it stays where it is and goes on in the hands;
Play and From the start have the bottom left corner, so that no press meant for the hand starts the work over (owner 12-29). In the row nothing grows small or goes. At the sides a finger's quick tap makes them small or large again; the rail is by the
name, once a quick tap has called it, and by the keys. Pause also pauses in the reel.
On an upright screen a work is laid out once, as the whole screen has it, and is seen from its top in its card and on its own screen: neither Play, the hand nor the way home lays it out anew (`sidework.ts` `fromTop`, `tests/laid-once.e2e.mjs`).
A work goes from its card to its own screen in 380 ms (`1 - (1 - t)^4`), to the whole screen in 400 and back in 380 (`(1 - (1 + 9t)e^(-9t)) / (1 - 10e^(-9))`), from where it stands and as round as it is, never past where it ends. The ground stays until it has all but filled the screen, and the new buttons come from 190 ms; Back is there throughout. With reduced motion it is there at once (`web/src/sidework.ts`).

Back alone never grows small, fades or moves (owner 12-28): whole at rest, as a work turns, on its side and in the work's hands, inside the device's own edges. One press of it
leaves the whole screen, out of the hands too. Over a game the row stands as it is, and takes no press while a finger is down on the game, nor for 280 ms after (`ROW_OFF`). Its glass is one material, lit from above and as clear or as solid as the person has set the app's (`glassway.ts`; `--lg-row`, `--lg-rim`), on the row's own ground with no blur, so a game pays nothing for it. In B the row is swept from anywhere in it, from a button too: across, to the next or the previous work; down, out of the hands.
**What is heard** (owner 12-28, `sound/heard.ts`): the one work on the screen, in the Lounge as in the whole screen, and never two. Nothing before the person's first touch, which a browser
asks for (a scroll alone is none); from then on each work sounds as it comes, with nothing to press. It goes on without a break into its card, the whole screen, the hands and back. One left
goes out over about 110 ms and is then stopped; a page's own `<audio>` or `<video>` stops at once on an iPhone, which lets no page set its volume. Under a sheet, in Mine and in the Index it is silent.
One switch, `Sound`, turns all of it off and on and is kept on the device: at the right foot of a card that plays, and beside `⋯` in the whole screen, only where the work has something to be heard.
**How loud** (owner 2027-01-02, `Sound.tsx`): over the whole screen a press on `Sound` is how loud it is. The glass it stands in fills as far as the work is loud, along the row or up the end of a phone that lies, and `Sound` stays where it was pressed: a finger
that stays down and moves from there sets it at once, one to one with the finger; a press elsewhere on the glass brings it there; a second press on `Sound` is off, and on again as loud as before. It closes 2.6 s after it is let go, and as the work is touched. None of it is the
switch off. What is heard follows without a step, as an ear hears it (half the way is a quarter of it), for every work and kept with the switch. By key: the arrows, a tenth each. A finger that goes along the glass is `Sound`'s; one that goes across it sweeps the row, or turns to the next work, as from any other button there. Where a
phone keeps the volume of a page's own `<audio>` or `<video>` for its buttons (an iPhone), and nothing else of the work sounds, `Sound` is off and on, as in a card.
**Full screen on a phone** (owner 2027-01-02, `fullscreen.ts` `useWhole`, `Whole.tsx`, `whole.ts`): beside `Sound` in the row, one press gives the work every edge and takes the row away, from looking on too, and then into the hands. It is the app's own, as an iPhone gives
its screen to nothing but a film; a browser that can give the screen is asked for it as well (not an iPad: it stops a work to ask about quick taps). The work stays where it is, is never loaded again, and is told what the device takes of each edge. One small tab of glass is left at an edge: at the
right side of a phone held upright, over the thumbs; at the top of one that lies, in the middle, as far from both as there is; off the work's own words and buttons, or on the least of them. A finger puts it anywhere along an edge, and it is there the next time, one place for each way the phone is held. Pressed,
it draws out four things and nothing of the row besides: put away, out of full screen, Pause, `Sound` as above. The first stands where the tab stood, so a press that was not meant, and its second, do nothing to the work. It goes back 2.6 s after the last press and as the work is touched, and answers a second finger while the first holds
the work. Paused and gone on with, and as the phone is turned, it is full screen still; another work begins in the row. Out of it the work is in the hands, in its row. Where five do not stand in the row (375 px), it has the pen's place, and the pen is in `⋯`.

4. **Use it.** The header is gone; every tap, drag, pinch and key is the page's. None of the app's lies on it (§0.3): in the row or at its sides stand Back, the hand,
   `⋯`, and one mark more, the door (`Door.tsx`: the faces of the person's AIs, joined to the work), where there is someone to say something to: a work is watched first (`over.ts`). How the last words stand is told in
   its place as it happens, in one line (`AskLine.tsx`), and goes once it is read (6 s; what waits for their word stays until it is answered or the work is called back);
   after that, and on a later visit, a dot on the `⋯` tells of it. The whole line stands under the work set back.
   Both stand clear of the page's words and controls (what it listens to a finger on, words or none): under a last line that brushes them, or, with no
   room below, as far up as they need (`safe.ts` `footAt`; the bridge says where things are, never what they say). The door and the line are over the work only where the
   page leaves the foot to them (`footFree`, each for its own width); over any other, and over every game, they wait behind the `⋯`, first in the row at the foot of the work's details (`About.tsx`, `Change it`), where a dot tells of what is new (owner 12-26: it lay on a page's own buttons).
   **Set back** (owner 12-26: panels lay on the work and on each other; `setback.ts`). `⋯`, or a still tap on the page's ground, sets the whole work back,
   playing on, seen smaller and never laid out anew. What is the app's stands around it on tiffin's own ground, and nothing of it lies on the work or on another part:
   the rail at its right (Like, Comments, Save or Send to the Lounge, Share, Turn over, and `⋯`, which keeps Favorite, Details, Hide, Move to Mine, Delete, or Report),
   the pause above it, the work's place under it (`Place.tsx`: its name, its tiffin, 16/40, and a button each way), and the line at the foot. There is no panel.
   A work that has just changed is the same: what it was is in the line, and the picture of it over its corner and the switch beside it wait until the work has the screen again.
   **Its versions** (`LineStrip.tsx`, `docs/SPIN-OFF-LINE.md`) lie where its place stands, brought by the cards on the rail, its name or its Details: a press on one plays it there, a sweep along the work
   goes along them, and what is typed next is said over the one on the stage.
   A press on the work, or Escape, gives it the whole screen again; a sweep along it turns to the next work, as the two buttons do.
   **Say what to change** by pressing the door, or the line under the work set back (`/` on a keyboard). The door draws out into a field on the keys, and the work keeps the whole screen above it, playing on.
   It goes to the AI whose face stands in the field; a press on the face, or "@" in the words, opens the others by name. What can be said in one press and the works that can be put with it stand over the field: one pressed lies on
   the corner of the work until it is said, and a press on it takes it off. What was said before is a row of its More.
   **The field is one height.** More than a line of words, and all that is heard, leaves it for the screen: large, in no box, six lines at most and then they roll, over the work going out of focus and its own colour coming up from the foot.
   **Held to speak** (`useHeld`, 280 ms): the door, and the field while no keys are up. It hears for as long as the finger is down, the field all there is from side to side; let go and it is sent, let go 72 px further up and it is taken back.
   The microphone in the field does the same by a press, Escape and `✕` take it back, and Enter or `↑` sends. While the keys are up a finger held in the words is the phone's own (paste, select, copy): the app takes nothing of it.
   **A game** (it says so, `tiffin-mode` `play`, or its category is Games) has the whole screen while it is played, and its own sticks and buttons keep their places
   (owner 12-26: `✕`, `⋯` and "Change it" lay on a stick; hung from the top edge instead, they were out of the thumb's reach. `safe.ts` `sidesUp`).
   - All that is the app's stands in the row over it, or at its sides (§0.3): none of it lies on the game.
   - While a finger, a mouse's button or a key is down on it, and for 280 ms after, the row takes no press; at the sides they are gone, and for 2 s after.
   - `⋯`, or a tap at the game's top edge, sets it back. A press on it gives it the screen, and is not one in the game; a key played on does too.
     An Escape the game keeps for itself sets it back; one it does not opens the menu.
   What a work is and who made it is said as it opens; the person's own work is not described to them, nor a game once played.
5. **Pause.** Escape, or the button at the top right that comes once the work is set back, opens a menu over the work, as in a game (owner
   12-23, `Pause.tsx`): Play, From the start, Back. The work stands whole behind it, its frames, clock, timers and sound (the bridge's
   `stand`), and goes on from that very moment. ↑ ↓ Tab choose, Enter takes, a tap beside the words goes on.
   **Back, a second Escape or the system back lead to the work's own screen** (owner 01-02), however it came to the whole one: played again there, read, its line
   followed; one more leads to where it was opened from, that work in sight. Two Escapes in one breath are two, with the keys in the app or in the work.
   A page that holds the mouse gives it back by Escape, and that Escape opens the menu too.
   - **Camera** (owner 12-23, `Camera.tsx`, `src/play/lens.client.js`): a row of the menu wherever the work has a picture to look round.
     The work stands, what it wrote over its picture goes, and the eye moves a little as it opens. A three.js work is turned round what
     it shows, or, from inside its world, by the head; any other canvas is brought near and moved, never past its edge. A drag turns;
     two fingers, the wheel or `+` `−` come nearer; two fingers together, the right button or Shift move aside; the arrows turn; two
     taps or `0` put it back; Space lets the work run meanwhile. Nothing of the work is changed: its own camera is where it left it.
   - In Focus itself the wheel and two fingers bring a canvas near, unless the work hears the wheel, scrolls, holds the mouse or (for
     two fingers) is a game. A press lands on what is seen under it. Held by `tests/camera.test.ts` and `tests/camera.e2e.mjs`.
6. **Leave.** Back, a pull down on the row over the work or the system back all lead to one place (the menu's Back to the work's own screen first, §0.5), with the work just
   left in sight there. Nothing ends it on its own.
   - Opened from the reel: the reel, on that work; Focus gone on to another tiffin's leaves the reel on that one.
   - Opened from a shelf: that shelf, where they were.
   - Opened from none (a link, a reload, the Profile's list; owner 12-23): where the work lives (`leave.ts`). Their own work is in
     Mine, though the Lounge shows it too: a tiffin of several is laid out with that chapter ringed, a tiffin of one has its cover
     brought into sight. Someone else's is in the Lounge, on that work; one they kept and the Lounge does not show is in Mine.
     Mine is under Focus before it is left, so no cube turns: a link is the one way there but the pill.
   Held by `tests/leave.test.ts` and `tests/leave.e2e.mjs`.

---

## 1. The Stage's states (A → the reel → B)

| State | Who owns the finger | Chrome | In / out |
| --- | --- | --- | --- |
| **A · The strip** | **The app.** The strip scrolls up and down (`touch-action: pan-y`, `overscroll-behavior: contain`); a card is a button. The work on screen plays in its card, untouched; the rest are held or stand as pictures (`inplace.ts`). | The header (mark, the two tabs, the agents, the person) stays. Nothing hides it in the grid (owner 12-19). | The default. |
| **A · The reel** (12-25) | **The app.** One work fills the screen and plays, untouched. A drag up or down turns it (`touch-action: none`, the axis locked by `Leaves.tsx`); a quick tap calls the name; the hand goes into B, as does a finger that rested and is let go. | `✕` alone, faint; on a tap the work stands back, with the rail and its place around it. | In: a tap on a card, Enter or Space on it. Out: `✕`, `Esc`, the system back; each to the grid, that work in sight. |
| **B · Focus** | **The page owns every tap, drag, pinch and key** (`inside()` in the bridge). The app reads nothing of a touch on the page, at its edges neither (owner 12-30). It is swept in its own room (`.edge`): on the row over the page, down to go out, across to turn; where there is no row, beside the page: the next or the previous work, as a cube (owner 12-19). Ctrl or Cmd with ← → does the same; a plain arrow never does (owner 12-23): the page holds the keyboard from the moment Focus begins, not only once clicked (`giveKeys`), and a button of the app's keeps it only while the keyboard itself is on it. Nothing turns up and down. | None on the page: one thin row of buttons over it, or at its sides on a wide screen (§0.3); the rest stands around the work once that is set back. | In: a tap on a card, or a link that names a page (`?p=`). Out: Back, the hand, a pull down on the row, the menu's Leave (`Esc` opens it), the system back (where to: §0.6). |
| **B · Focus, the curtain down** (hermes.tiffin.club: the person's own page, 12-22, and a work open to spin-offs, 12-26) | **The curtain.** The page goes on playing under it, whole and undimmed, and takes no touch. On a wide screen the curtain stands beside the page, and the page keeps every touch. | The curtain: the page's title and how it is kept, a few words with Hermes about it (what last moved it, what was asked, what came of it, with Undo there), one place to ask or change. No list of versions: that is in Details. Words may be spoken: the microphone is tapped, what is heard stands in the line as it is said, and a rest sends it; `✕` drops it, `↑` sends it at once. Over someone else's work the first words make a spin-off, which comes up as the next page once it is drawn, the work itself one page back. Under it on a phone, no rail, place or `✕`. | In: the umbrella on the rail, `/`, or the microphone beside `✕`, which comes down listening. Out: a tap on the page, the grip, `Esc`, the system back; each leads to B, not to A. |

Where each rule rests (owner 12-19, over the HIG reading of 12-18):
- **The Lounge is looked at, Focus is touched.** The home is for choosing: a work plays there by itself, one at a time (owner
  12-21, D6), and no finger or key reaches it. The reel is for watching one after another (12-25). A work is used in Focus alone, and the hand
  is the way in (§0.3).
- **Out only when they choose.** HIG Going full screen: "Let people choose when to exit full-screen mode." The ways out are a
  button (`✕`, where a full-screen view keeps its close), a pull down (as a sheet is pulled down), a key and the system back.
  The pull begins only on the row, so a page that steers with a drag down, or shuts a sheet by one, keeps it.
- **Retired** (2026-12-19, the strip): the tabs as two faces of a cube, the page as a card below the header with its rail
  and foot, Mine's gallery and tiffins rail, the takes' marks and sweeps; before them (12-19) the marks up on a tap in B
  (#663, `up.ts`) and `⛶` at the foot (#649).
- One gesture, one result: an axis belongs to one owner in each state. (Sourced by Vercel's "animations interruptible
  and input-driven" and M3's single-pointer alternatives; the one-meaning rule itself is ours.)
- The bridge decides like `@use-gesture`'s `axis: 'lock'`: no owner until the finger has gone 10 px, then the axis is
  the one at least 1.5× the other, and it is kept to the end of the drag. A still tap is under 10 px (use-gesture's
  `filterTaps` uses 3 px; a finger on glass moves more).
- Known limit: while the app turns on a claimed element, the page still hears its own `pointermove` for that drag. A
  sandboxed page's events cannot be taken back.

### 1.0 The player over a page

A clip a page opens plays in a curtain that comes down from the top, and the page steps down under it, still in use (`Player.tsx`).

- **A still press on the page closes the curtain** (owner 2026-12-26), upward, the page rising with it as one piece, and does nothing else:
  the page is told the press was called off (the bridge's `under`). A drag, a scroll and a long press are the page's. A pull up on the
  curtain's foot, Escape and the system back close it too. What is the app's own around the page (the rail, `✕`, the header) keeps its press.
- **The small window** comes out of the edge the curtain went through and plays on. A tap grows it back, two turn it wide, a carry takes
  it to a corner. `✕` at its top right ends it: nothing else does.
- **Slid to a side it is tucked away there**, playing on with its sound: 28 px of it stay in sight with the way back drawn on them. A press
  or a pull brings it out. Its keys: Enter, `W`, and `←` `→` to tuck it at a side.

Held by `tests/player-mini.test.ts`, `tests/under.test.ts` and `tests/player.e2e.mjs`.

### 1.1 Escape

One Escape closes one thing, the topmost, and what is under it stays as it was (owner 12-23). The system's back does the same,
and so does the thing's own button. The topmost first:

| On top | Escape leads to |
| --- | --- |
| A clip's player, full or down over the page | The small window, and it plays on. The small window covers nothing and takes no Escape; its `✕` ends it. |
| The menu, the comments, the chapters, a maker's page, the sign-in at a work (`opening/Reach.tsx`) | What it was opened over: the page still playing in Focus, or the card. |
| A work's versions, under it as it stands back (`LineStrip.tsx`) | The work set back, as everyone has it. |
| The rail, the place and the line around a work set back | The work, over the whole screen again. |
| The line to say what to change (`AskLine.tsx`) | The page still playing in Focus; what was begun is there when the line is opened again. |
| The same line on tiffin's card in a chat (`src/connector/view.ts` `FOOT`) | The page playing in the card; the next Escape gives it back to the chat. |
| What a page asks of the phone (`PhoneAsk.tsx`) | The page still playing in Focus, with a no. |
| What a page proposes to the person's AI (`PageAsk.tsx`, `tiffin.ask()`) | The page still playing in Focus; nothing is sent. |
| The curtain | What it came down over. |
| The profile | A page of it: the profile. The profile: the home. |
| The camera | The pause menu it was opened from. |
| The pause menu | The work's own screen (§0.5, owner 01-02). Play, or a tap beside the words, goes on with it. |
| A work on its own screen | Where it was opened from, that work in sight (§0.6). |
| A work in full screen on a phone (`Whole.tsx`) | The same work in the hands, in its row. So does the system's back, and the browser as it takes its screen back. |
| **A page in Focus**, or playing in the reel | The pause menu (§0.5, owner 12-23). `✕` and the system's back lead to the reel it was opened from, or to where the work lives, that work in sight (§0.6). A game that keeps an Escape for its own pause takes that one, and `✕` comes up. |
| A shut stage (a link that does not open, or whose answer did not come) | The Lounge. |
| The reel's rail | The reel, on that work. |
| A tiffin or a shelf laid out in Mine | Mine's shelves, where they were. |
| The Lounge, Mine's shelves | Nothing: this is the ground. |

A new thing that lies over the app takes a row here, hears Escape, and takes its entry in the history (`opener.ts` `backCloses`).
Over Focus it also counts in `sheet` (App.tsx). Held by `tests/escape.test.ts` and `tests/escape.e2e.mjs`.

## 2. Human scale

- **Hit area**: every control on a phone ≥ 44×44 px, whatever its drawn size; ≥ 24×24 px elsewhere (Vercel). Apple's
  floor is 28×28 pt and its default 44×44 pt; M3 asks 48×48 dp. Tiffin holds 44.
- **Thumb zone**: the Stage's own controls (foot ‹/›, dots, rail, talk) sit in the lower third. Destructive actions
  stand apart from them. Over the whole screen the thumb's room is the work's own: a game's stick, a sheet, a player's keys are there, so the app's row is at the other end, and the ways out of it by a gesture (a pull down, the system back) are under the thumb.
- **Press feedback** (ours; no source names a number): the pressed look starts on `:active`, with no delay: 4 px in
  each way whatever the size, there within 190 ms, back as it is let go and never past its size (`web/src/press.ts`).
  Over a work that is played it is a spring's (owner 2027-01-02): the row, what the tab of full screen draws out and the pause menu go in to
  .88 of themselves in 90 ms, and let go come back past their size once, by 3 % at the most, and rest within 480 ms; the glass a button
  stands in gives with it (`PLAYED`). Transform alone, and none of it with reduced motion.
- **Controls**: `touch-action: manipulation` (no double-tap zoom wait) (Vercel MUST); `-webkit-tap-highlight-color`
  set (Vercel SHOULD).
- **Zoom is never shut off** (Vercel NEVER: `user-scalable=no`, `maximum-scale=1`). The one exception:
  `viewport.ts` `heal` adds `maximum-scale=1` for a single frame to undo iOS's stuck zoom after the keyboard, and
  takes it off on the next frame.
- **Every swipe, drag or pinch has a tap and a key**: a button, and `←/→/↑/↓/Esc` (M3 bottom sheets; Vercel).

## 3. Drag and motion

- **1:1 tracking**: a sheet, card or page follows the finger, and settles with the speed it was let go at.
- **A field in a sheet rests on the keys**, from the first frame they rise to the last they fall, in a browser tab (the window stays, and the page may be
  carried up) and in a Home Screen app (the visible area is said to be smaller first, and the window shrinks after with nothing said again): the sheet is
  read on every frame while they come or go (`withkeys.ts`). Held by `tests/comment-keys.e2e.mjs`.
- **Sheet release** (Vaul's numbers): it closes when let go faster than 0.4 px/ms toward closed, or past 25 % of its
  height; a drag that starts within 100 ms of the sheet's own scroll scrolls, never drags. It comes up, goes back
  and leaves on one spring that does not go over (`motion.ts` `SPRINGS.sheet`, 640 ms), on from the speed of the hand; caught on
  its way, it stays where it is caught.
- **The app's opening** (`opening/open.ts`, `cuts.ts`, `land.ts`): on a device that knows the Lounge, and back from signing in, the
  objets stand one after another on one spot, never three changes in a second, the eye going along sideways through every cut,
  until the first work's picture is there; seen for .3 s at least, then the picture stands in the last one's place and opens into the
  first card in .5 s. A press, a key or a wheel goes to the Lounge from then on and ends it. It only fades where that card is not
  what is seen; where only its picture is still late, the one that stands there goes into the card in .56 s and waits in it (next).
  Less motion: one stands still, then fades. A reload in the same window shows it only where the wait passes .4 s; a
  machine that draws without its graphics, never.
- **A maker's page is never empty** (`Maker.tsx`): from the first frame it shows the name, the face and the works this device already
  knows of them by the work it was opened from, and the server's answer fills it in. An answer that does not come is asked for again, 1 s to 15 s
  apart. On their own page a person also has their works that are not in the Lounge, each with its switch (`Where.tsx`).
- **A card whose picture is late** (`late.ts`, `opening/waits.ts`): in the Lounge, in Mine and on a maker's page, .3 s after it is seen, one of
  the objets stands small in it, on a plain wall under what lies on the card. It does what it is for, and again every 5 s; four
  move at a time. The picture comes in its place and opens over the card in .46 s. It takes no press, and Play plays all the
  while. Under a work that has the screen nothing of it is drawn. A picture that is there in .3 s shows nothing of this. Less motion: it stands still, and the picture comes through.
- **The sign-in's water** (`opening/water.ts`, `spin.ts`): what the objets stand on is still water. A mouse stirs it wherever it
  goes, a finger where it is down; the waves push the objets a little out of their places. A sweep takes whoever looks along them
  (`aisle.ts`): all go by the same way, the near ones faster, never past two a second, and the water slows it until one stands at the
  front. A drag holds the near row 1:1, `←/→` and a tap go one further. A drag up or down, or `↑/↓`, looks at them
  from just over the floor to high above, and it stays so (before a card it comes back). With less motion there is no water.
- **What a work is comes up over it** (`About.tsx`): where the work plays, on its card, over the whole screen or first in the Lounge, only the layer
  comes up, clear at its top, and the work goes on under it, the same and heard; the other marks are away meanwhile. Elsewhere its picture stands there. Less motion: it is there at once.
- **A list pulled down from its top** (`pull.ts`, the Lounge and Mine): it goes down under the finger, heavier the further it goes, and holds at
  72 px, where the umbrella over it is open and the hand feels one light touch. Let go from there, it is asked for again: it lies back at once, its pictures
  under frosted glass until the works are in, then a light goes down over them, row after row, and takes the glass along. Let go before, nothing is asked.
  The same with a press or a key: the place one is on, pressed again (from further down, to its top first). Less motion: the glass fades.
- **Overscroll**: modals, drawers and sheets `overscroll-behavior: contain` (Vercel MUST).
- **While dragging**: no text selection, and `inert` on the dragged element (Vercel MUST; not on everything else).
- **Compositor only**: animate `transform` and `opacity`; never `transition: all` (Vercel). Every motion stops when a
  finger comes down (Vercel: interruptible), and `prefers-reduced-motion` shows the end state at once.
- **Off-stage pages rest**: a page not on stage has its `requestAnimationFrame` held and its CSS animations paused. A work
  the Lounge holds first runs unseen until it has drawn (`inplace.ts` `WARM_MS`), then waits under its picture, so the scroll that reaches it finds it standing.

## 4. Safe area, layout, access

- **Safe area**: the app's own marks honour `env(safe-area-inset-*)`. A page is not told to keep out of a box (owner 12-19):
  out of Focus it is a card below the header, looked at; in Focus it has the whole screen. `--tf-safe-*` is still told, for
  pages that read it: in Focus the device's insets, but for the edge the row of buttons stands at, which is the app's. The rail stands beside the work set back, so it takes
  no width of the page's: set back, a page is seen smaller, and is never laid out anew.
- **No stray scrollbars**: containers `overflow-x: hidden`, flex children `min-width: 0`, empty strings and lists draw.
- **Semantics**: actions are `<button>`, places are `<a>`, icon-only buttons have `aria-label`, focus shows with
  `:focus-visible` (never `outline: none` without a replacement), async changes speak through `aria-live="polite"`
  (Vercel).
- **Performance**: batch layout reads and writes, no reflow loops (Vercel); lists over 50 items are virtualized
  (Vercel); a page off stage asking `tiffin.action` is answered `OFF_STAGE` at once.

**Mine on a wide window (1200 px and more, lying).** One work lies on the bench and stays; the shelf goes by (`app-shell/web/src/bench.ts`). A mouse that rests 110 ms on a work of the shelf, or a key that reaches it, lays it on the bench; the same on a version in the strip shows it in the frame until it leaves. A press opens, as everywhere.

## 5. PR checklist (merge blocks on any box)

- [ ] A phone control under 44×44 px.
- [ ] `transition: all`, or a property other than `transform`/`opacity` animated.
- [ ] A missing `touch-action`, so a drag of the page and the turn fight (or a control waits for double-tap).
- [ ] The chrome hiding, or the screen jumping, on a first touch in State A.
- [ ] A modal or sheet without `overscroll-behavior: contain`, or text selectable mid-drag.
- [ ] `prefers-reduced-motion` not honoured.
- [ ] A swipe or drag with no button and no key.
- [ ] Something over the app that one Escape, or one system back, does not close alone (§1.1).
- [ ] A HUD under the notch, the home bar or the app's marks (`env(safe-area-inset-*)`, `--tf-safe-*`).

Tests that hold this: `tests/interaction.test.ts` (the CSS rules above), `tests/stealth.test.ts` (A keeps its chrome),
`tests/focus.e2e.mjs` (B), and the probe `docs/qa/2026-12-16-interaction-spec/probe.mjs`.
