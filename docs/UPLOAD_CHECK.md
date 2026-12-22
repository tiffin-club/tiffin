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
  `bundle.ts`). Comments can be reported (`app-shell/migrations/0023_comment_heart_report.sql`).
- **Text a page holds is data:** what an agent reads is fenced and stripped of hidden characters
  (`app-shell/src/safety/outside.ts`).

Landed since this spec was written (main, 2026-12-22): S1 hygiene (`app-shell/src/make/hygiene.ts`), S3 static
purpose (`app-shell/src/make/purpose.ts`, appeal `app-shell/src/page/appeal.ts`), never the same look twice
(`app-shell/src/make/looks.ts`, `looks` table), reports, review and appeal (`app-shell/src/page/report.ts`,
`page_reports`), and the frame contract in the box (`cside/box/server.mjs`).

Not held yet: S2 known unlawful media, S6 words classifier, the service-wide daily ceiling, the advice tool.

## Order and cost: cheap first

Each stage runs only on what passed the one before, so the expensive look is spent on pages that can be kept.

| Stage | What | Cost per upload (estimate) | Refuses |
|---|---|---|---|
| S0 intake | sizes, kinds, names (held) | none | yes |
| S1 hygiene | secrets, local paths, personal data in the text and files | milliseconds in the Worker | secrets only |
| S2 known unlawful media | every picture and video frame against a list of known unlawful imagery | one call to a hash list service; free to eligible platforms, by application **(legal review)** | yes |
| S3 static purpose | credential-collecting forms, impersonation of a login or payment page, instructions to harm | milliseconds, rules over the text | yes, for the clear cases |
| S4 phone look | C-Side on the 390 by 844 phone, G1 to G5; skipped when the same files were looked at before | one box look, about a tenth of a cent (below) | what never plays |
| S5 other screens | the Duo's three screens and the upright iPad, in the same box visit, only after the phone passes | seconds more in the same visit | no (told) |
| S6 words classifier | the visible words and title of a page going public (the Lounge, reuse allowed) or reported; never a private or link-only page | one small model call on at most 4k tokens; well under a cent **(owner sign-off: the floor uses no model elsewhere)** | no: flags to review |

S6 is the only stage that asks a model, and it never refuses by itself: it holds a page out of the Lounge and puts it
in the review queue (below). A page shared by link alone is not classified unless someone reports it.

### Least cost (owner, 2026-12-19)

- **Static before the browser:** S0 to S3 cost milliseconds and no box; a page they refuse is never played.
- **Never the same look twice:** the look's result is kept against a hash of the html and every file. An upload whose
  hash was looked at before (a take resent unchanged, a copy, a re-publish) reuses that result and spends no look. A new
  version is looked at once.
- **The phone first:** the other screens are measured in the same box visit only when the phone passed, so a page that
  never plays costs one screen.
- **What a look costs (estimate):** a look keeps a standard-1 box (half a vCPU, 4 GiB) busy about 20 s, and the box
  stays up 45 s after its last load (`cside/README.md`). At the list prices for containers that is about a tenth of a
  cent per look, less when uploads come close together and share a warm box. The C-Side wait session measures the real
  figure; this line takes its number when it reports.
- **A daily budget:** besides each person's 400 looks a day (`LOOKS_PER_DAY`), one ceiling for the whole service,
  proposed at 2,000 looks a day (about two dollars). Past it, a page goes up on the static stages alone and is marked
  unchecked, as a page is today when no box answers; it is looked at the next day in the order it came, before new
  uploads. Nothing is refused because the budget ran out **(owner sign-off on the numbers)**.
- **Advice is paid by the asker's own looks:** `check_page` spends one of the person's 400 and none of the ceiling's
  reserve for uploads.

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
open-source tool, that tool, as `docs/TECH_CATALOG.md` lists it, so the agent can act on it (owner, 2026-12-19:
open-source names are allowed here; commercial services and competing platforms are not):

| Measured | Advice |
|---|---|
| 3D models over 2 MB, or uncompressed meshes and textures | compress meshes and textures for the web (a glTF optimizer, mesh compression, compressed textures); the box reports the bytes before and after an example run |
| A canvas that draws nothing on the box but draws on a GPU | the box renders WebGL in software; give a 2D fallback or a still for no-GPU devices |
| Many script files, or one over 1 MB before the first draw | bundle and split: load the first screen's code first |
| Pictures over 500 KB each | serve modern formats (webp, avif) at the size they are shown |
| Assets with no stated source | use openly licensed sources and keep their notices in the files, which also answers a copyright notice |
| Motion with no reduced-motion rule | show the final state at once when reduced motion is on |

**What advice never does:** recommend an agent, a model or a paid service (tiffin is neutral on how a page is made);
suggest a native engine for a web upload; name anything the catalog does not hold; rank one maker's work against another's.

What advice may name lives in `docs/TECH_CATALOG.md`, which changes on its own schedule and by its own rules.

## In code, later (one PR each)

1. S1 hygiene scan in `app-shell/src/make/` beside `scripts.ts`; refuse code `SECRET`.
2. `page_reports` table, report in Details, review queue, `page_status` reason codes.
3. S2 hash check on pictures and frames at upload **(legal review before any data leaves)**.
4. S3 static purpose rules; S6 classifier behind a flag.
5. `__frameReady` and `?t` in `cside/box/server.mjs` settle; three passes.
6. `check_page` connector tool.

Each PR adds its tests and a `POLICY_CHANGELOG.md` entry for anything that refuses.
