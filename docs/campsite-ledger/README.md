# Campsite → tiffin ledger

Every Campsite PR (#1–#609, 561 merged, 25 open, 23 abandoned) was read newest first and checked against Campsite's final `origin/main` (c3958cb).
Each range file holds the arc, one row per PR (decision, why, still alive or not, PORT / ADAPT / LESSON / SKIP), the PRs to replay first, and the reversals.

| Range | File |
|---|---|
| #534–609 | [534-609.md](534-609.md) |
| #458–533 | [458-533.md](458-533.md) |
| #382–457 | [382-457.md](382-457.md) |
| #306–381 | [306-381.md](306-381.md) |
| #230–305 | [230-305.md](230-305.md) |
| #154–229 | [154-229.md](154-229.md) |
| #78–153 | [078-153.md](078-153.md) |
| #1–77 (+ the 11-12 reboot spec) | [001-077.md](001-077.md) |

## The story, read forwards

1. **A feed of HTML works (#4).** One Worker, works played in a sandboxed second origin, controls never over the work, state by shape and motion, no loading screens. That spec held to the end.
2. **Library on demand (#67–#77).** The agent turns the person's own sources into works. It started as JSON report cards in one renderer.
3. **Each subject its own site (#94–#98, #153).** The skinned "kit" was judged a skin. Each camp got its own site and a browser render check. Then came "two faces": front moves, back stays. That is tiffin's page.
4. **Design first, then the long infra middle (#160–#229).** Runs moved into Durable Objects, then into cron for cost. Works moved to R2 by content hash. KV's one write per second per key cost a dozen fixes.
5. **The platform (#242–#305).** Trends, stores, ref attribution, ops split from production, a prompt-injection policy, a steerable camp (#304).
6. **Channels (#306–#381).** Hermes by QR, a chat curtain that pushes the app down, C-Side Chromium per run (staging only), real material and a legal review (#355). #381 removed the report template: the model writes the whole page.
7. **Episode quality (#382–#457).** AI apps' own works beat the in-app agent's. The playbook was rewritten, then the house learned that rules in a prompt lose, so screen rules are measured in a browser and sent back as edits (#388, #416, #448–#456). Cost got a cap (#421).
8. **Rails and social (#458–#609).** Sign in with ChatGPT as the model plan, the like/follow/share rail, one-step publish after the sticker was killed, the two-way agent, seats with one face. The last open PR (#599) asks for one curtain talk surface from onboarding to publish.

**Why the in-app agent stayed weak.** It wrote JSON into a shared renderer for most of the history (#261: one template plus one reference page gave every camp the same house look). It ran single completions with no tools, a 24k token cap and a 13-minute deadline. External AI apps over MCP had the playbook, search, media and a save → render → fix loop. tiffin's maker gets exactly what they had.

## Reversals tiffin must not repeat

| Made | Undone | Why |
|---|---|---|
| Sticker as the door to a work (#4, #12, #484) | #8, then for good #502/#504 | "The sticker spoiled it": a tap is the way in, publish is one step |
| Moments (#30) | #36 | Cut (see 001-077.md) |
| Autoplay timers (#20) | #42/#52 | Dropped (see 001-077.md) |
| Kit: one renderer, reskinned (#94) | #95 | A skin is not a subject's own page |
| "Copy no real brand" | #132 | Follow the subject's real brand, read from its site |
| Any link opens in one tap (#110) | #146 | Only declared actions: injection risk |
| Site built in the background (#95) | #148, #160 | Design first, then episodes |
| Up/down between camps (#155) | #157 | Up/down moves between pages of one subject |
| App grid for AI apps (#166) | #177 | A dial |
| Hermes by pasted copy (#174) | #309/#339 | QR pairing in a camera curtain |
| HITL films and decision loop (#115–#139, #163–#178) | #395 | "Took a lot of effort for little" |
| Photos copied from pages and logos (#333–#335) | #355 | Legal: only open-licence photos, clips as links |
| Reference research in every call (#356–#359) | #360 | Keep the playbook light (12 KB) |
| Earth-horizon opening (#369) | #379 | Speed kept, picture cut |
| Judge over several runs (#416) | #421 | Cost first: one run, a daily cap |
| Look prescriptions in code beside the playbook | #423/#425 | One voice: the more specific text always won |
| Restricted Gmail scopes (#62) | #70 | Forwarding: no restricted-scope review |
| D1 feed (#46) | #47 | Moved to SQLite in a Durable Object (tiffin keeps D1 per the twin plan; watch write rates) |
| Wipe (#392) | #472 | Reverted (see 382-457.md) |
| Birth year field (#436) | #472 | Birth date on wheels |
| Opaque status bar (#37) | #606 | iPhone home-screen height took 7 tries; measure on a real phone |

## Lessons with no code to carry

- A prompt rule the model can ignore will be ignored: enforce it in code or measure it on screen (#366, #416).
- A retry loop on a failing model made about 20k calls (#378): every model call is capped and counted.
- KV allows one write per second per key: counters live in SQL or a Durable Object (#203–#228).
- Durable Object duration is billed: scheduled runs belong in cron (#263).
- A shared template plus one reference page makes one house look (#261).
- An AI app may only *request* publish; the person publishes (#135).
- Bot-block pages still pass as page text (#397, never merged): the maker checks for them.
- #447 shipped a GPL-3.0 engine inside the Worker without the legal check: tiffin ships no GPL code in Workers.

## Replay order for tiffin

Each step is one PR on `tiffin-club/tiffin`, run on `staging.tiffin.club` first.

| Step | Slice | Campsite PRs replayed |
|---|---|---|
| 0 | Staging twin behind a phrase | (tiffin #5) |
| 1 | Shell: page player in a sandboxed origin, bridge and pager, feed feel, the rail, Island arrivals, the umbrella curtain that pushes the app down and grows with the talk, a way back on every step, side margins | #4, #56, #25/#27/#39/#44, #460, #265–#274, #295, #259, #339, #599, #255, #481/#482/#487/#490 |
| 2 | Sign-in and welcome on D1: Google, birth date wheels, agree, about, model | #6, #62, #472, #396, #517, #602 |
| 3 | Model rails: ChatGPT plan first, house Anthropic key rate-limited, honest failures | #487, #491–#494, #557–#584, #530–#532, #61, #118–#122, #165–#175, #421 |
| 4 | MCP server with OAuth, connect dial (Claude deep link + prompt), Hermes QR | #31–#33, #60, #101, #117, #133, #151, #156, #172–#185, #177, #135, #507, #508, #391, #309/#339 |
| 5 | Maker: one playbook, whole pages with two faces, tools (search, media, save), render check, fixes as edits, screen rules | #153, #381, #400, #405, #406, #420, #423, #425, #444, #446, #412, #422, #132, #98, #388, #416, #448–#456, #355, #292, #575 |
| 6 | Rules: cron refills marked parts, no empty page, first page without the app open | #263, #304, #144, #147, #419 |
| 7 | Commerce: UCP offers, /go click log, sourced money figures | #428, #429, #435, #418, #535+ |
| 8 | Publish and share: one step, sender named, four sharing levels, R2 by content hash | #502, #504, #536–#539, #57, #205/#206 |
| 9 | Google Workspace: YouTube, Calendar, Gmail by forwarding, Drive, captions | #134, #149, #70, #512 |
