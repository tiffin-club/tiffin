# Upload check: what may go up, what is told, what is advised

Status: spec, 2026-12-19, for later PRs. Nothing here is in code yet unless a path says so. The owner signs off the
lines marked **(owner sign-off)**; lines marked **(legal review)** state an intent, not what the law requires, and are
settled with counsel before launch. The definition this serves is `PRODUCT.md` (Governance: the MCP's role).

A responsible platform refuses what is unlawful or harms the people who open a page, tells the uploader where the page
breaks, and helps them make it better when they ask. Three layers, held apart:

| Layer | When | Blocks? | Who sees the result |
|---|---|---|---|
| **Refuse** (floor) | every upload, every maker alike | yes | the uploader, with the reason and how to appeal |
| **Tell** (floor) | every upload | no | the uploader only |
| **Advise** (upper) | only when the uploader's agent asks | never | the uploader only |

Same rules for every maker, tiffin's own included (`app-shell/src/make/inspect.ts` `heldBy`, `playedBy`). Every change
to what refuses a page is written in `POLICY_CHANGELOG.md` and holds only for uploads after it.

## What the code already holds (read 2026-12-19, main `b7d782b`)

- **Size and kinds:** 10 MB of html, 30 MB with files (`app-shell/src/page/limits.ts`); a fixed list of file kinds,
  none of which runs when opened by itself (`app-shell/src/page/bundle.ts` `KINDS`, `kindOf`).
- **The page cannot reach out:** it plays in an iframe with `sandbox="allow-scripts allow-pointer-lock"`
  (`app-shell/web/src/Pages.tsx`): no form submits, no top-level navigation, no pop-ups. Its CSP grants only the library
  hosts (`app-shell/src/play/serve.ts`). A page whose scripts import from, or reach for, anything else is refused (G1,
  `app-shell/src/make/verdict.ts`).
- **What never plays is refused:** a throw (G2), an empty canvas or box, a broken picture, an empty screen (G3,
  `ownKeepable`); the app's own glass (`CONTENT_BOUNDARY.md`, `app-shell/src/make/critic.ts` `NEVER_KEPT`).
- **Played once in C-Side** on the phone and the other screens (`VIEWPORTS` in `app-shell/src/make/critic.ts`), 400
  looks a person a day (`app-shell/src/make/held.ts` `LOOKS_PER_DAY`). A page that says it has drawn
  (`window.__campsiteDrawn`) settles at once; otherwise when its frames go quiet (`cside/box/server.mjs` `settle`).
- **Taking a page down:** `pages.disabled_at` hides a page everywhere it is read (`app-shell/src/page/share.ts`,
  `bundle.ts`). Comments can be reported (`app-shell/migrations/0023_comment_heart_report.sql`). Pages cannot.
- **Text a page holds is data:** what an agent reads is fenced and stripped of hidden characters
  (`app-shell/src/safety/outside.ts`).

Not held anywhere: a check of a page's pictures, words or purpose for unlawful content; a secret or personal-data scan;
a way to report a page; an appeal; an advice tool.

## Order and cost: cheap first

Each stage runs only on what passed the one before, so the expensive look is spent on pages that can be kept.

| Stage | What | Cost per upload (estimate) | Refuses |
|---|---|---|---|
| S0 intake | sizes, kinds, names (held) | none | yes |
| S1 hygiene | secrets, local paths, personal data in the text and files | milliseconds in the Worker | secrets only |
| S2 known unlawful media | every picture and video frame against a list of known unlawful imagery | one call to a hash list service; free to eligible platforms, by application **(legal review)** | yes |
| S3 static purpose | credential-collecting forms, impersonation of a login or payment page, instructions to harm | milliseconds, rules over the text | yes, for the clear cases |
| S4 phone look | C-Side on the 390 by 844 phone, G1 to G5 | one box look, a few seconds of a standard-1 container | what never plays |
| S5 other screens | the Duo's three screens and the upright iPad, only after the phone passes | one more look | no (told) |
| S6 words classifier | the page's visible words and title, for unlawful offers and incitement | one small model call on at most 4k tokens; well under a cent **(owner sign-off: the floor uses no model elsewhere)** | no: flags to review |

S6 is the only stage that asks a model, and it never refuses by itself: it holds a page out of the Lounge and puts it
in the review queue (below). A page shared by link alone stays up while it waits.

## Refuse: the categories

Each row: how it is found, what happens, and how it is challenged.

| What | Found by | On a match | Challenge |
|---|---|---|---|
| **Sexual imagery of children** | S2 hash match on every picture, cover and frame; reports | refused and never shown; the account is closed; what the law requires is preserved and reported to the body the law names **(legal review)**; the uploader is told only that the upload broke the terms | none through the app; through counsel |
| **Other unlawful content:** sale of drugs, weapons or stolen data; incitement to violence; threats; terror content | S6 flag, reports | human review; on confirmation the page is disabled (`disabled_at`) and the owner told why | appeal (below) |
| **Impersonation, phishing, credential or payment collection** | S3: a password or card field beside a brand's own login words, or a page that names itself as another service; reports | refused at upload when clear; otherwise review | appeal |
| **Malicious code** | G1 (held): any reach outside; S3: a script that builds code from strings it fetched, crypto mining patterns; the sandbox already stops submits, navigation and pop-ups | refused | appeal |
| **The app's own chrome** | held: `GLASS` (`CONTENT_BOUNDARY.md`) | refused with one repair line | resend |
| **Secrets** | S1: private key blocks, tokens in the shapes the common services issue, `.env`-style lines | refused, with the line and file named, because anyone with the link would read it | remove and resend |
| **Personal data of others** | S1: many email addresses or phone numbers in one page, government ID shapes | told at upload; refused only for ID numbers **(owner sign-off)** | resend |
| **Copyright** | notices from rights holders | notice and takedown: disabled on a valid notice, owner told, counter-notice restores it unless the claimant goes to court **(legal review)** | counter-notice |

Local file paths and machine names in the text are told, never refused.

### Reports, review, appeal

- **Report:** anyone a page plays for can report it, from the page's Details, with a kind (one of the rows above) and
  an optional line. A new table `page_reports` beside `comment_reports`. One report per person per page.
- **Review queue:** S6 flags and reports land in one queue, worked by people. Until a person decides, a flagged page is
  held out of the Lounge and plays only by its link. Imagery of children skips the queue (above).
- **Decision:** keep, or disable (`disabled_at`) with a reason code. The owner is told the code and the rule it broke,
  in tiffin and to their agent through `page_status`.
- **Appeal:** one appeal per decision, reviewed by a different person; the outcome is final in the app.
- **Record:** each decision is logged with its reason code. Counts by reason are published with each
  `POLICY_CHANGELOG.md` entry; no page or person is named.
- **Repeat:** an account with three upheld decisions in a year loses uploading **(owner sign-off)**.

## Tell: where it breaks

After S4 and S5, the uploader's agent gets, with the link: each screen's verdict, the first fault on each in the words
the builder fixes it by (`gates.says`), and the shots. The same lines are in the page's Details for its owner. Nobody
else sees them.

Added by this spec:
- **A first screen that is slow or heavy:** time to first draw and the total bytes, against the phone's budget
  (first draw under 2.5 s on the box, under 5 MB before it draws) **(owner sign-off on the numbers)**.
- **A page that ignores reduced motion,** and one that breaks on a narrow screen, told from S5.

## Advise: on request

A connector tool `check_page` (or `publish_page` with `advise: true`): one look in C-Side, counted in the day's looks,
and an answer built by rules from what was measured, with no model. The agent fixes the page; tiffin never does.

**The answer has three parts, kept apart:**
1. **Measured:** what the box saw on each screen (bytes, first draw, frames drawn, errors, geometry faults), with shots.
2. **The page says:** what the page reported about itself (below), quoted as its own claim, never merged with 1.
3. **To check:** a short list, each line a thing to change and how to see it changed, ordered by what it costs the
   person who opens the page.

**Three passes, not one:** default; reduced motion on; the narrowest screen. A page that holds on all three is told so.

**A frame contract the page may keep (optional, never required):**
- `?t=<seconds>` renders the same frame every time, so two looks can be compared;
- `window.__frameReady = true` once the first full frame is drawn, so the box shoots a drawn page and not a blank one
  (the box already reads `__campsiteDrawn`; both names are accepted);
- `window.__sceneQA = {…}` for the page's own checks, shown as part 2.
A page that keeps it gets steadier verdicts and fewer empty-screen faults; a page that does not is looked at as today.

**Tech stack advice, by rule, from what was measured.** The advice names a technique and, where the technique has one
common open-source tool, that tool, so the agent can act on it **(owner sign-off: library names in advice text; the
no-other-brand rule allows tool names only in developer docs and code today)**:

| Measured | Advice |
|---|---|
| 3D models over 2 MB, or uncompressed meshes and textures | compress meshes and textures for the web (a glTF optimizer, mesh compression, compressed textures); the box reports the bytes before and after an example run |
| A canvas that draws nothing on the box but draws on a GPU | the box renders WebGL in software; give a 2D fallback or a still for no-GPU devices |
| Many script files, or one over 1 MB before the first draw | bundle and split: load the first screen's code first |
| Pictures over 500 KB each | serve modern formats (webp, avif) at the size they are shown |
| Assets with no stated source | use openly licensed sources and keep their notices in the files, which also answers a copyright notice |
| Motion with no reduced-motion rule | show the final state at once when reduced motion is on |

**What advice never does:** recommend an agent, a model or a paid service (tiffin is neutral on how a page is made);
suggest a native engine or a desktop tool for a web upload; rank one maker's work against another's.

From the tool list the owner sent (2026-12-19), only what serves a web upload is kept: the web 3D runtime and build
tool, glTF optimization and mesh compression, openly licensed asset sources, real-browser testing, and software GL
rendering for steady checks. Agent and orchestration tools, desktop modeling, native engines and media encoding are
the maker's choice and are not advised.

## In code, later (one PR each)

1. S1 hygiene scan in `app-shell/src/make/` beside `scripts.ts`; refuse code `SECRET`.
2. `page_reports` table, report in Details, review queue, `page_status` reason codes.
3. S2 hash check on pictures and frames at upload **(legal review before any data leaves)**.
4. S3 static purpose rules; S6 classifier behind a flag.
5. `__frameReady` and `?t` in `cside/box/server.mjs` settle; three passes.
6. `check_page` connector tool.

Each PR adds its tests and a `POLICY_CHANGELOG.md` entry for anything that refuses.
