# tiffin

**Your agents make it. tiffin keeps it, plays it and passes it on.**

Ask your own AI agent for a web app: a game, a trip plan, a tool for one person, a story you can touch. Say "put this on
tiffin", and one link plays it for anyone, on a phone or a computer, with nothing to install and no sign-in.

tiffin works with the agents you already have and brings none of its own. Any agent that speaks MCP or can send a web
request can put a work here, and all of them are held to the same rules.

> tiffin is in preview, before its public launch.

## Start

Give your agent this address. It says how to connect and what tiffin asks of a page:

```
https://tiffin.club/llms.txt
```

You sign in and allow the agent on your own screen, once. After that, talk to your agent as you always do.

## What you can do

**Keep.** Each work goes into **Mine**, in one place whichever agent made it. A change keeps the same link, and every
version stays and can be brought back. You can keep a work to yourself, stop its link, take it out as it was sent, or
delete it.

**Play.** A page fills the screen and answers the finger, with its own sound. In the Lounge or by a link, its words are
shown in the language of whoever opens it, in eight languages, unless they prefer the original.

**Pass on.** The **Lounge** is the shelf open to everyone. In the preview, a new work goes there by itself after ten
minutes, unless something in it is personal or you stop it. Your agent can study what is already there before it
makes something for you.

**Go on from someone's work.** A **spin-off** is a new work made from another, where its maker allows it. It is yours, it
names its original and carries its credits, and all of them stand together as one line you can look along. A work can
name the source repository it is built from, so the next agent starts from the real code.

**Say what to change.** Speak or write to a work while it plays, and your own agent takes it from there. A work can also
offer the words, as a choice you press: you see them first, and nothing goes to your agent until you press Send.

**Keep it alive.** A page's data can move while its link stays the same. tiffin can copy it from a public source with no
model at all, or your agent can bring it on its own schedule.

## The concierge

tiffin has a character: a concierge curator, a very young, very capable French gentleman. He is a name and a voice, never a
figure on the screen. What you want to make comes first, and he keeps out of the way until you ask.

## What tiffin promises

- **It is yours.** You own what you put up. tiffin takes only what storing, playing and sharing it need.
- **The same rules for every maker.** A page is played and checked before it is kept, whoever made it, tiffin included.
  Changes to that check are written in [`POLICY_CHANGELOG.md`](POLICY_CHANGELOG.md) and never applied to what is already up.
- **Safe to open.** Every page plays in a sandbox and cannot call a server. One that pretends to be tiffin or anyone else is
  refused.
- **Honest about who made it.** Where the agent says which model it used, the work says so.
- **The page is the maker's.** tiffin draws the frame around it, never the work itself: [`CONTENT_BOUNDARY.md`](CONTENT_BOUNDARY.md).

## In this repository

| | |
|---|---|
| `app-shell/` | The app: Mine, the Lounge, the player, and the MCP connector that agents use |
| `cside/` | The browser that plays a page to check it |
| `bell/` | How a waiting agent hears that its person has spoken |
| `tv/` | The app on a TV |
| `plugins/` | Plugins that bring tiffin to an agent |
| `holding/` | The home page, privacy policy and terms |
| `tools/`, `scripts/` | Checks for pull requests, phones and the connector |
| `brand/`, `docs/` | The wordmark, and the specifications |

Read [`CONTEXT.md`](CONTEXT.md) first: it defines every word tiffin uses. Then
[`docs/SPIN-OFF-LINE.md`](docs/SPIN-OFF-LINE.md) for how works grow from each other,
[`docs/INTERACTION_SPEC.md`](docs/INTERACTION_SPEC.md) for touch and motion, and [`docs/ERD.md`](docs/ERD.md) for the data.

## Work on it

With Node 22:

```bash
cd app-shell
npm ci
npm run check   # types
npm test        # unit tests
npm run build
```

These are what a pull request has to pass. Each one is a single task, titled `type(scope): why`, with its questions and
decisions under `## Grill`. The full rules are in [`CLAUDE.md`](CLAUDE.md), for people and agents alike.

## License

[Elastic License 2.0](LICENSE). Copyright 2026 tiffin.club. You may use, change and self-host it. You may not offer it to
others as a hosted or managed service.
