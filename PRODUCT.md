# Product

<!-- impeccable:product-schema 1 -->

What tiffin is and why. Where this file and other docs disagree, it wins for the definition; `CONTENT_BOUNDARY.md`
wins for what the app and a page each draw; `POLICY_CHANGELOG.md` records every change to the gate or to sharing;
`CONTEXT.md` holds the words. Lines marked **(owner sign-off)** are proposals: build nothing on them until the owner
confirms, and leave the code they would change as it is.

## Mission

**Make a user happy; make a community with such happy users.**

People do not use AI to store web apps. They use it to make an idea real, solve a problem, or give someone a new
experience. tiffin lets what a person made with AI live on in real life, reach other people, and build up as their
own. Keeping, checking, playing and sharing are the functions that serve this; they are not the point.

| Utility | What the user gets |
|---|---|
| Functional | Whatever AI made it, it is easy to keep and play. |
| Emotional | My idea became something that works, and it stays. |
| Social | What I made helps or delights someone else. |
| Transformative | I make, use and grow what I could not make before. |

| They want to | Today | With tiffin |
|---|---|---|
| Own it | Buried in an AI chat | A work of their own, in their Library |
| Express | Ideas passed as talk and code | Passed as an experience that works |
| Be recognised | Seen alone, then gone | Used by someone, and the response comes back |
| Contribute | It took a developer | Anyone makes a useful tool and hands it on |
| Grow | From scratch every time | Past work is the base of the next |
| Be free | Tied to one AI company | Their own AI, their own place to run it |

Value, in six words: Efficiency (less effort), Responsiveness (when they want), Autonomy (their AI, their device),
Creativity (more than before), Connection (to other people), Fulfillment (their own achievement).

### Three stories it is built for

- A travel plan app made for a spouse, used on the trip.
- A health tool made for parents. What a parent enters is theirs alone: a person's state on a page is read only by that
  person (`app-shell/src/page/bundle.ts`), and a page reaches no server. The maker sees that it was used, never what
  was entered.
- A work simulator made for a colleague, who uses it and says what to change.

Each is made **for someone**. That is the unit of happiness here: not an audience, a person.

### The cycle

Creation → Sharing → Consumption → Feedback → New creation. The recipient sees they could make one too, and makers and
recipients change places. **The community comes from sharing, feedback and permitted reuse, never from a
recommendation feed or tiffin's curation.**

## Hard choices

| Tension | We take | We give up |
|---|---|---|
| Neutrality vs community | Community around the work: who it was made for, what came back, who reused it. Reuse forms a family tree of works; that tree is the community. | A feed. Discovery stays where people already talk (Messages, Slack, X); tiffin is the destination, not the venue. Growth is slower. |
| Private by default vs network effect | Private stays the default; the stories above are private. The network effect we aim for is **local**: tiffin is worth more to me when the people I make things for already have it (they save, reply, reuse), as with messaging, not video. | A public catalog that grows on its own. |
| No agent of our own vs transformative utility | tiffin makes nothing. "Make your own" hands the shell to the recipient's own AI, with any provider offered on equal terms. | One-tap creation inside tiffin, and the recipients who have no AI set up. That loss is the biggest risk to the cycle. |
| Free recipients vs run cost | Plays are static files from R2 (no egress fee) and cost little; the cost is the C-Side check on each upload, which sits with makers, the paying side. No ads, ever. | Earning from popular pages' audiences. |
| Reuse vs ownership and impersonation | Reuse copies the shell, never the data or the maker's name. The credit to the source is permanent and shown. A maker can stop future reuse, not undo past reuse. The gate still refuses any page that imitates tiffin or anyone else. | The maker's control over what others make from a granted shell. |

## If this mission is wrong

1. **People do not want to keep what AI makes; it is disposable.** Mostly true. Most chat output is used once. tiffin
   does not need most of it: it needs the minority made for someone, and even a disposable piece gains from a link
   that plays. *Wrong if* fewer than 15% of uploads are opened again, by anyone, 7 days or more after upload. Then the
   Library is not the product; the link is, and the Library goes down the list.
2. **The AI companies ship it.** Partly already true: one provider can share its own artifacts by link, with less
   friction than tiffin. tiffin wins only where one provider cannot: more than one agent, checks per device, export and
   ownership, and a place the recipient keeps. *Wrong if* fewer than 15% of active makers upload from two or more
   agents within 90 days. Then cross-provider is not why people come, and the positioning must change.
3. **Recipients do not become makers.** Likely for most: making needs an AI with tiffin connected. The community does
   not need most to convert, but it needs some. *Wrong if* under 1% of recipients upload their own page within 30 days
   of first playing one, with the Make-your-own hand-off in place. Then tiffin is a tool for makers (Single-Side for
   good), and its price has to stand alone.

## Positions we did not take

| Position | Why not |
|---|---|
| Content feed of mini apps (Tapit's lane) | A feed needs ranking, and ranking is curation; it rewards attention over the person a thing was made for; and it competes with those who own production. |
| App store | Approval power, ranking and a take rate: principles ② and ③ below, broken by design. |
| Hosting SaaS (Vercel, Netlify, Pages) | A commodity sold to developers on price, with no recipient experience and nothing coming back to the maker. |
| A copilot inside tiffin (the old curator) | It competes with the agents tiffin serves, and puts tiffin's judgement into the one place that promises to judge nothing. |

## What the mission changes in the product

| Mission | Screen | MCP | Data | Conflicts with |
|---|---|---|---|---|
| A happy maker learns their work was used | Mine opens on what changed since the last visit: received pages, and the maker's pages that someone played or answered, marked by shape, not by number | `page_status` returns plays, saves and notes to the maker's agent **(owner sign-off)** | none new (views, marks) | "Numbers live only in Details": kept, the mark is a shape |
| The response comes back from a person, not a crowd | On a page opened by link: a quiet reply to its maker, beside Save | Notes in `page_status` | `page_notes`: page, from, text, at; read by the owner alone **(owner sign-off)** | Comments are public and Lounge-only today; notes are private and for links |
| A recipient can become a maker | Make your own, shown only where the maker allowed reuse; opens the person's own AI with the shell and the manifest | Agent-readable manifest; reuse by grant **(owner sign-off)** | `pages.reuse_of`, a reuse grant per page **(owner sign-off)** | D9 (no agent): consistent, tiffin generates nothing |
| A community of happy users | A maker's page (opt-in) listing their reuse-allowed works and what grew from them | none | lineage from `reuse_of` | D7: the Lounge becomes, at most, the shelf of reuse-allowed works, newest first, a published rule **(owner sign-off)** |
| The work lives on | Versions under one link; the page tells its maker when it stopped playing | Device verdicts on upload and on recheck | last-checked date per page **(owner sign-off)** | none |

## Users

- **Makers:** people who make web apps, games, tools and interactive pieces with AI agents, often for someone in
  particular. Job: get it into that person's hands, working, without deploying anything.
- **Recipients:** whoever opens the link, on whatever device. Job: open it and have it work, with no account.

First market: makers who already use more than one agent. Recipients arrive through their links.

## Product Purpose

A neutral distribution layer for web apps that agents make: it keeps, plays and shares them, whichever agent made them
and whichever device opens them. Producing a web app became cheap; checking it, keeping it and getting it to people did
not. The bottleneck moved from production to verification and distribution, and tiffin works on that bottleneck.
Standard interfaces (MCP) and automatic play checks let it be efficient and responsive at once.

Success: the page plays for its recipient on the first try, on their device; the recipient uses it again; the maker
comes back to make the next one.

## Positioning

One provider can share its own agent's work. None has a reason to keep, check and play a competitor's on equal terms.
tiffin's claim, which a single provider cannot truthfully make: **the same rules and runtime for every agent's work,
and a record of facts about whether each piece plays, per device and per version, returned to its maker.** Neutrality
is the governance; the moat to build is that record, the protocol that returns it, and the family tree of reuse.

## Operating Context

The maker tells their own agent "put this on tiffin"; it uploads through the MCP connector
(`app-shell/src/connector/mcp.ts`) and the chat shows tiffin's card and link. The maker sends the link where they
already talk. The recipient opens it: it plays in Focus, with no sign-in; Save asks for one sign-in and keeps it under
Received. Later the maker's agent puts in new data (`set_page_data`) or a new version under the same link.

## Capabilities and Constraints

In code (main c374f46): whole built web apps upload (#700); one gate for every maker, refusing only what reaches a
server, throws, shows nothing or wears tiffin's glass, the rest advice (#697); a link lives until its owner stops it
(#701); Save keeps it under Received (#702); views once a day per person, owner only, in Details (#703); export as sent
(#704); delete takes files, numbers and views (#706); the connector offers upload and share alone (#707).

Holds: a page reaches no server when it plays; no camera, microphone or location for uploads; UI words are English.

## Brand Commitments

tiffin, lower case, no lunch box in any word or picture (`CONTEXT.md`). Pitch: **Hello people. Upload your things to
share with the others via MCP.** **(owner sign-off)** "tiffin has no agent. It works with yours." Clear glass on the
app's chrome only (`CONTENT_BOUNDARY.md`).

## Evidence on Hand

The owner's experience sheet "Tiffin_영상 레퍼런스 경험 목록_2026-12-19" (24 experiences, from 3D racing to PCB design):
uploads of this kind must play. Lounge pages kept as sources (#712, #714). No customers, prices or usage numbers yet;
write none.

## Product Principles

1. **Made for someone.** The first job is that one person uses it and the maker hears back.
2. **Community from people, not a feed.** Sharing, feedback and permitted reuse; tiffin ranks and recommends nothing.
3. **Neutral to every supplier, strict on safety.** One gate for everyone, tiffin included; it refuses only what is
   unsafe or does not play.
4. **Facts, not opinions.** tiffin reports what it measured; judgement and fixes stay with the maker's own agent.
5. **The maker owns it.** Export and delete at any time; links live until stopped; tiffin takes only what storing,
   playing and sharing need.

## Accessibility & Inclusion

The app's chrome meets WCAG 2.1 AA (text 4.5:1, visible focus, named icon buttons, 44 px targets, reduced motion). A
page's own accessibility is advice to its maker.

## Governance

| Principle | Held where | Open |
|---|---|---|
| ① Create value for consumers, continuously | Free play on any device (`app-shell/src/play/serve.ts`, `app-shell/src/page/link.ts`) | A page that stops playing after upload is not yet found and told |
| ② Never change the rules in your own favour | One gate, no exceptions (`app-shell/src/make/inspect.ts`); changes logged, never retroactive (`POLICY_CHANGELOG.md`) | Any order tiffin shows (the Lounge) must be a published rule, logged like the gate |
| ③ Take no more than a fair share | The maker owns it; tiffin takes the rights to store, play and share (`docs/TERMS-DRAFT.md`); no ads | The fair share has no price yet; write it before the first charge |

**The MCP's role.** Floor, for every upload: refuse only what is unsafe or does not play, naming each fault and its
fix; and tell the uploader, and no one else, where the page breaks on phone, tablet and desktop. Upper layer, only when
asked: advice that makes the work better. Advice never blocks.

**Agent-era principles.** *Readable:* each page has a manifest (what it is, its data shape, device verdicts, version,
owner, reuse grant, last good check) **(owner sign-off)**. *Composable:* an app is a shell plus data; with a grant,
another agent puts its own data in the shell, and the credit stays. *Actionable:* the owner's agent uploads, updates,
versions, stops or renews links and reads `page_status`; nothing it was not asked for happens without the owner.

**No agent of our own (owner sign-off).** Remove the "Ask me" curtain and the Hermes talk screen
(`app-shell/web/src/Header.tsx`, `app-shell/web/src/Curtain.tsx`). The in-app maker (`app-shell/src/page/make.ts`)
and Hermes (`app-shell/src/hermes/gateway.ts`) remain only as ordinary uploaders on their own account. Until then,
`CLAUDE.md`'s opening line and the curtain row in `CONTENT_BOUNDARY.md` describe code that still runs; they change in
the PR that removes the curtain.

**Who sees a page (owner sign-off):** private (default) → link → reuse allowed.

## Business

Recipients free. Makers and companies pay for their pages *staying* good: long-term keeping, version history, checks on
every device, notice when a page stops playing. Launch Single-Side (a maker gets value alone; recipients follow the
links). Not Big-Bang: growth before checks are reliable raises cost and lowers the quality that is the product.

## Hypotheses and kill criteria

Targets and kill lines are proposals for the owner to set; each is read at 90 days unless noted.

| Hypothesis | Measure | Holds at | Wrong below |
|---|---|---|---|
| Shared pages get used | Links that get a play of 2 s or more | 50% | 30% |
| Use repeats | Recipients who play the same page again within 14 days | 25% | 10% |
| People keep what AI makes | Uploads opened again 7 days or more after upload | 30% | 15% |
| Feedback leads to new creation | Pages with a note that get a new version within 7 days | 20% | 5% |
| Recipients become makers | Recipients who upload their own page within 30 days | 3% | 1% |
| Cross-provider is the reason | Active makers uploading from 2 or more agents | 30% | 15% |
| Makers pay | Makers with 5 or more kept pages who accept a stated monthly price | 25% | 10% |
| Free play is affordable | Cost per upload check, and per 1,000 plays, from `run_cost` and the C-Side meter | under a tenth of what a paying maker brings | over a third |

## Owner's decisions

| # | Question | Recommendation | Why |
|---|---|---|---|
| 1 | Remove tiffin's own agent from the product? | Yes | A copilot in a neutral place competes with the agents it serves |
| 2 | "Make your own" as a hand-off to the person's own AI, every provider on equal terms? | Yes; remember their last choice, else list alphabetically | Keeps the cycle without tiffin generating anything |
| 3 | Private notes from recipient to maker on link pages? | Yes, sign-in required | The stories are one-to-one; public comments do not fit a gift |
| 4 | Lounge? | Keep only as the shelf of reuse-allowed works, newest first, rule published | A feed would be curation; an empty Lounge loses the VC link demo |
| 5 | One reuse licence (credit kept, remix belongs to the remixer, grant stoppable for the future)? | Yes, one | Several licences make every reuse a legal question |
| 6 | No ads, ever? | Yes | Ads make tiffin favour attention, against ② and the health-tool story |
| 7 | When does a maker start paying? | Free for the first 90 days; set the free tier from the measured cost per check | No cost data exists yet |
| 8 | Adopt the kill lines above? | Yes, as a starting point, reviewed at 90 days | A mission with no way to be wrong cannot steer |

## Against the pivot spec of 2026-12-19

D3 (page's own chrome) and D6 (views owner-only) are done and unchanged. D2 is done and extended by per-device
feedback to the uploader alone. D7 (Lounge) and D9 (curtain and Hermes) change as above (decisions 1 and 4). New:
manifest, reuse grant and lineage, private notes, `page_status`.
