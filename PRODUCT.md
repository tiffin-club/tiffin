# Product

<!-- impeccable:product-schema 1 -->

The definition every change in this repository follows. Where it and other docs disagree, this file wins for *what
tiffin is and why*; `CONTENT_BOUNDARY.md` wins for what the app and a page each draw; `POLICY_CHANGELOG.md` records
every change to the gate or to sharing; `CONTEXT.md` holds the words.

Lines marked **(owner sign-off)** are proposals. Until the owner confirms one, build nothing that depends on it and
leave the code it would change as it is.

## Mission

**Make a user happy; make a community with such happy users.**

People do not use AI to store web apps. They use it to make an idea real, solve a problem, or give someone a new
experience. So tiffin's business is not file management: it is to let what a person made with AI live on in real life,
reach other people, and build up as their own over time. Keeping, checking, playing and sharing are the functions that
serve this mission.

### Four layers of utility

| Layer | What the user gets |
|---|---|
| Functional | Whatever AI made it, it is easy to keep and play. |
| Emotional | My idea became something that works, and it stays. |
| Social | What I made helps or delights someone else. |
| Transformative | I make, use and grow what I could not make before. |

### What people want, and what tiffin gives

| They want to | Today | tiffin |
|---|---|---|
| Own it | It is buried in an AI chat | A digital work of their own, in their Library |
| Express | Ideas passed as talk and code | Passed as an experience that works |
| Be recognised | Seen alone, then gone | Used by others, and their response comes back |
| Contribute | It took a developer | Anyone makes a useful tool and hands it on |
| Grow | Every time from scratch | Past work is the base of the next |
| Be free | Tied to one AI company | Their own choice of AI and of where it runs |

### Who it is for: three stories

- A travel plan app made for a spouse, which the spouse actually uses on the trip.
- A health tool made for parents. What a parent enters stays on their own use of the page and is never shown to the
  maker or to tiffin (a person's state on a page is read only by that person, `app-shell/src/page/bundle.ts`); a page
  reaches no server, so nothing leaves the device by the page itself. The maker sees only that it was opened.
- A work simulator made for a colleague, who uses it and tells the maker what to change.

In each, productivity becomes something more: a relationship and a sense of achievement.

### The cycle that makes a community

Creation (a person makes their idea real) → Sharing (they pass the experience on) → Consumption (the recipient gets
real use from it) → Feedback (the maker learns what it was worth and what to improve) → New creation (a better version,
and a new maker: the recipient sees they could make one too).

Makers and recipients change places. **The community comes from sharing, feedback and permitted reuse, never from a
recommendation feed or tiffin's curation.** That is how a community and neutrality hold together.

### Five elements that keep neutrality

- **Personal Library:** where what a person made builds up (Mine: Shared and Received).
- **Living Artifact:** a work kept and improved over time, not used once (versions under one link, `set_page_data`).
- **Meaningful Sharing:** a tool or an experience given to a particular person (the link).
- **Feedback:** whether it is really used, and what people say of their own accord (views for the owner, likes,
  comments, saves).
- **Remix:** another person grows a work for their own need, only where its maker allowed it (the reuse grant below).
  Private by default; the maker owns it.

### Six dimensions of value

| Dimension | Value |
|---|---|
| Efficiency | With less effort |
| Responsiveness | At the moment they want |
| Autonomy | With the AI and the place they choose |
| Creativity | Making more than before |
| Connection | Passing value to other people |
| Fulfillment | Feeling their own achievement |

What tiffin sells in the end is not storage or compute. It is the experience of a person's AI-widened possibility
lasting as value in real life, instead of vanishing with one chat.

## Platform

adaptive

Phone (390 by 844), tablet (1180 by 820 and 820 by 1180) and desktop (1440 by 900) are each a first-class place a page
plays. A page is judged on all three.

## Users

- **Makers:** people who make web apps, games, tools and interactive pieces with more than one AI agent (Claude,
  ChatGPT, Codex, Gemini, Hermes and others), often, and want to pass them on. Their job: get what an agent made into
  someone else's hands, working, without deploying anything.
- **Recipients:** whoever opens a maker's link, on whatever device they hold. Their job: open it and have it work,
  with no account and no install.

The first market is makers who already use several agents (a micromarket). Recipients come in through their links.

## Product Purpose

tiffin is a neutral distribution layer for web apps that agents make: it keeps, plays and shares them, whichever agent
made them and whichever device opens them.

Under the mission above, it starts from the customer's functional utility, and judges it three ways:

- **Efficiency:** less time and cost to put up, check and manage the same thing again and again.
- **Responsiveness:** any agent, any device, shared at once, played at once, and its errors sent back at once.
- **ESG:** reuse what was already made instead of making it again (less compute), and govern openly: no provider is
  favoured and the maker owns what they upload.

Why now: agents have made producing a web app cheap. Checking it, keeping it and getting it to people has not become
cheaper. The bottleneck of the value chain moves from production to verification and distribution. tiffin works on
that bottleneck. Standard interfaces (MCP) and automatic play checks let tiffin be efficient and responsive at once,
the trade-off a supply chain usually has to choose between.

Success: an upload plays for its recipient on the first try, on their device; and the maker comes back to upload again.

## Positioning

Every AI company can keep and share what its own agent makes. None has a reason to keep, check and play a competitor's
output on equal terms. tiffin's claim is the one a single provider cannot truthfully make: **the same rules and the
same runtime for every agent's work, and a record of facts about whether each piece plays**, per device, per version.

Neutrality is a governance principle, not a moat. The moat to build is the record of play facts (which pages play on
which devices, which errors recur, which versions held), the protocol that returns those facts to the maker's agent,
and the integrations that make tiffin the default place agents upload to.

## Operating Context

- A maker asks their own agent, in their own chat: "put this on tiffin". The agent uploads through tiffin's MCP
  connector (`app-shell/src/connector/mcp.ts`) and the chat shows tiffin's card with the link.
- The maker sends the link where they already talk (Messages, KakaoTalk, Slack, X). The preview is the page's cover.
- The recipient opens it and the page plays, in Focus, with no sign-in. Save asks for one sign-in and puts it in their
  Mine, under Received.
- The maker's agent changes the page later (new data with `set_page_data`, or a new version under the same link) when
  the maker asks it to.

## Capabilities and Constraints

Confirmed and in code (2026-12-19, main c374f46):

- Upload a whole built web app: html, script chunks, styles, SVG, pictures, models, fonts (#700).
- One gate for every maker, tiffin's own pages included: refused only when a page reaches a server, throws, shows
  nothing, or wears tiffin's own glass. Everything else is advice (#697, `POLICY_CHANGELOG.md`).
- A link lives until its owner stops it or makes a new one (#701). Save keeps the way back, under Received (#702).
- Views, counted once a day per person, never the owner's own plays, shown to the owner alone in Details (#703).
- Export a page as it was sent, in one zip (#704). Delete takes its files, numbers and views with it (#706).
- The connector offers upload and share alone; tracks, alignment and store tiffins are on hold (#707).
- Every page plays sandboxed, with no origin and no network beyond its own files and the libraries it may load
  (`app-shell/src/play/serve.ts`).

Constraints that hold:

- A page never reaches a server when it plays. Change happens through its agent (`set_page_data`, a new version), not
  through the page's own network.
- No camera, microphone or location for uploads until the owner decides otherwise.
- UI words are English. Documents may be Korean.

## Brand Commitments

- Name: tiffin, lower case. No lunch box or bento, in any word or picture (`CONTEXT.md`).
- Pitch: **Hello people. Upload your things to share with the others via MCP.**
- Line: "Your agents publish everywhere. tiffin is where you keep and pass them." (`CLAUDE.md`)
- **(owner sign-off)** "tiffin has no agent. It works with yours."
- The app's material is clear glass on chrome only; a page draws only its subject (`CONTENT_BOUNDARY.md`).

## Evidence on Hand

- The owner's experience reference: the sheet "Tiffin_영상 레퍼런스 경험 목록_2026-12-19" (24 experiences: 3D racing
  and RPGs, a building timelapse, dice physics, sound visualisation, PCB design). Uploads of this kind must play.
- Lounge pages kept as sources in the repo (#712, #714).
- No customers, prices, payment data or usage numbers yet. Do not write any.

## Product Principles

1. **Customer utility first.** A maker gets value with nobody else on tiffin: keep and play what their agents made, on
   every device. Sharing comes out of that use.
2. **Neutral to every supplier, strict on safety.** Every agent, provider and maker, tiffin included, passes the same
   gate. The gate refuses only what is unsafe or does not play.
3. **Facts, not opinions.** tiffin tells the maker what it measured (where a page breaks, on which device, which
   version) and keeps the judgement and the fix with the maker's own agent.
4. **The maker owns it.** Export and delete at any time. Links live until the maker stops them. tiffin takes only the
   rights to store, play and share.
5. **Community from people, not from a feed.** Users find each other through what they share, the feedback they give
   and the reuse they allow. tiffin ranks and recommends nothing.
6. **Rules change in the open.** Every change to the gate or to sharing is written in `POLICY_CHANGELOG.md`, with its
   date and reason, and never applied to what is already up.

## Accessibility & Inclusion

The app's own chrome meets WCAG 2.1 AA: text 4.5:1, focus visible, every icon button named, touch targets 44 by 44 px,
reduced motion respected. A page's own accessibility is advice to its maker, given in the feedback below.

---

## Governance: the three principles

| Principle | What it means for tiffin | Held where | Open |
|---|---|---|---|
| ① Create value for consumers, continuously | Recipients play for free, on any device; makers get a runtime and the facts about it | `app-shell/src/play/serve.ts`, `app-shell/src/page/link.ts` | A page that stops playing (a library moves, a browser changes) is not yet found and told to its maker. |
| ② Never change the rules in your own favour | No list of exceptions: tiffin's own pages pass the same gate; gate changes logged and not retroactive | `app-shell/src/make/inspect.ts`, `POLICY_CHANGELOG.md` | **(owner sign-off)** The Lounge's order is a published rule, the same for every page, logged like the gate. tiffin's own pages get no place in it. |
| ③ Take no more than a fair share | The maker owns the page; tiffin takes the rights to store, play and share; makers pay for keeping, not recipients for opening | `docs/TERMS-DRAFT.md`, `app-shell/src/page/export.ts` | No price yet. The fair share has to be written down before the first charge. |

## The MCP's role

The connector is the governance in practice: the minimum standard, and help to make the work better. It never decides
what a page should be.

**Floor (always, for every upload):**

1. **Refuse only what is unsafe or does not play.** It reaches a server, it throws, it shows nothing, or it wears
   tiffin's glass. The refusal names each fault and how to fix it.
2. **Tell the uploader where it breaks, per device.** Phone, tablet, desktop: what is cut off, under the app, off the
   side, unreadable or dead to touch, each with the screen size and the place. This answer goes to the uploader and
   their agent alone, in the chat they uploaded from. Nobody else sees it.

**Upper layer (only when asked):** advice that makes the work better (motion, layout, accessibility, sound), drawn from
the same quality bar the app holds itself to. Advice never blocks an upload.

**(owner sign-off)** `page_status`: one MCP tool that returns the facts tiffin holds about a page, for its owner's agent:
the device verdicts of the last check, errors met in recipients' plays (counted, never who), the versions and when
each went up, the link's state, and how many people opened and saved it. The agent decides what to do with them.

## Agent-era principles

A platform for this era is built for agents as well as people.

1. **Agent-readable.** **(owner sign-off)** Every page has a manifest a machine reads: what it is, the shape of its data,
   its device verdicts, its version, its owner, whether others may reuse it, and the last time it was checked and
   played. Served beside the page, for agents the owner's link or reuse grant lets in.
2. **Agent-composable.** **(owner sign-off)** An app is a shell plus its data (`set_page_data` already splits them).
   With the owner's reuse grant, another person's agent may take the shell and put its own data in it. Every reuse
   names its source and counts on the original.
3. **Agent-actionable.** The owner's agent can act through the MCP: upload, put in new data, make a new version, stop
   or renew a link, read `page_status`. Every act the owner did not ask for in their chat waits for them.

## tiffin has no agent of its own **(owner sign-off)**

A built-in assistant in a neutral place is a copilot bolted onto SaaS. It competes with the agents tiffin serves, and
it puts tiffin's own judgement into a space whose promise is that tiffin judges nothing.

- Remove the "Ask me" curtain and the Hermes talk screen from the app (`app-shell/web/src/Header.tsx` "Talk to your
  tiffin agent", `app-shell/web/src/Curtain.tsx`).
- The in-app maker (`app-shell/src/page/make.ts`) and Hermes (`app-shell/src/hermes/gateway.ts`) stay only as ordinary
  uploaders on their own tiffin account, held to the same gate, with no place of their own in Mine or the Lounge.
- Division of work: the person's own agent schedules, judges and fixes, in their chat. tiffin provides the facts: the
  play verdicts, the errors met in the field, the versions and link, and who received it, through `page_status`.
- Lounge curation by tiffin's agent ends. The Lounge, if kept, follows a published, uniform rule (principle ②).

## Who sees a page: three levels **(owner sign-off)**

1. **Private:** in the maker's Mine only (the default after an upload).
2. **Link:** anyone with the link plays it; Save keeps it in their Received while the link lives (today's behaviour).
3. **Reuse allowed:** the maker lets others' agents take the shell (Agent-composable). Each reuse records its source and
   the count of reuses. These reuses are the interaction between users that adds value for other users, the start of a
   real network effect.

## Business model

- **Recipients: free (subsidy side).** Play with no sign-in, on any device, by link.
- **Makers and companies: paid (money side).** Long-term keeping, version history, automatic play checks across
  devices, and monitoring that a page keeps working. They pay for the page *staying* good, not for space alone.
- **Launch: Single-Side.** A maker gets value alone (keep and play every agent's output in one place); recipients
  follow their links (producer evangelism, piggybacking on the agents they already use).
- **Not Big-Bang.** Mass growth before compatibility and play checks are reliable would raise running cost and lower
  quality, the two things the product sells.

## Unverified hypotheses and how to test them

| Hypothesis | Why it is open | Test | Signal that it holds |
|---|---|---|---|
| Makers will pay to keep pages working | No price has been asked yet | Offer monitoring and version history to 20 multi-agent makers; ask for a price after two weeks of use | 5 or more say yes at a stated price |
| Sharing leads to real use, and use to new creation | The cycle in the Mission is a hypothesis | Follow each shared page: opened, played two seconds or more, saved, played again by the same recipient, and a recipient who later uploads their own | Share-to-play rate; repeat plays per recipient; recipient-to-maker conversion within 30 days; maker re-uploads after feedback |
| Use adds value for other users (network effect) | Sharing alone is a tool, not a network | Ship reuse allowed; count reuses per page and makers who first came as recipients | Recipients who later upload; reuses per kept page rising week on week |
| Play facts become a moat | Learning from more plays is a learning effect until it changes what others get | Show device verdicts drawn from all plays to every maker; see if agents fix before re-upload | Fewer refused re-uploads per page over time |
| A provider will not cover this itself | Envelopment risk | Track whether ChatGPT, Claude or Gemini ship cross-provider hosting with device checks | None does within the test period |
| Free plays are affordable | Each upload costs one C-Side check; plays cost storage reads | Measure cost per upload and per thousand plays from `run_cost` and the C-Side meter | Cost per thousand plays under the price a maker accepts |

## Where this differs from the pivot spec of 2026-12-19

The spec ("tiffin 피봇: MCP 업로드·공유 유틸리티 명세") set decisions D1 to D10. This definition changes these:

| Decision | Spec said | This file says | Status |
|---|---|---|---|
| D3 page's own chrome | Refuse only tiffin's glass; the rest advice; uploads open in Focus | Same | Done (#697, #705, `CONTENT_BOUNDARY.md`) |
| D7 Lounge | Opt-in "Post to Lounge", default private | Three levels (private, link, reuse allowed); the Lounge, if kept, ordered by a published uniform rule, no tiffin curation | (owner sign-off); Share no longer posts to the Lounge (#701) |
| D9 curtain and Hermes | Hide behind an admin setting; Hermes kept as an upload client | Remove the in-app agent; page/make and Hermes only as ordinary uploaders on a tiffin account | (owner sign-off) |
| D2 house floor | Advice beyond what never plays | Same, plus per-device feedback to the uploader alone as the MCP's floor | Gate done (#697); per-device feedback (owner sign-off) |
| D6 views | Owner only | Same; facts also returned to the owner's agent by `page_status` | Views done (#703); `page_status` (owner sign-off) |
| New | — | Agent-readable manifest, composable shell plus data, reuse grant | (owner sign-off) |

Until signed off, `CLAUDE.md`'s opening line ("At its center is a friend who talks first") and the curtain in
`CONTENT_BOUNDARY.md`'s table describe code that still runs. They change in the same PR that removes the curtain.
