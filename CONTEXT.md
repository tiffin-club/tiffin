# tiffin

tiffin is the concierge curator for what a person tracks. When, using their agents, someone keeps coming back to the
same thing, tiffin keeps it: the curator's board brings them pages on it, again and again. A brand's own store is an
add-on: it can become a tiffin, and joins what people track in its field.

## Language

### What people see

**Track**:
Something a person keeps coming back to, such as a team, a product line, a price or a story. Their agents see the
repeat and hand it to tiffin; asking for it again counts, and never makes a second track. It is tiffin's core.
_Avoid_: interest, topic, subscription, follow

**Cadence**:
How often a track's tiffin brings new pages: daily unless the person says weekly.
_Avoid_: frequency, schedule

**Curator**:
tiffin's agent: it keeps a person's tracks and brings them pages on each, in the app and through the AI apps they
connected. In the talk it makes tracking and travel tiffins itself (src/make/maker.ts): sources found and proven
first, the upkeep agreed, then a first page that passes the checks or is not made.
It also puts in what the person gives it: a page of their own goes in as it is, and their photos become the files of
a page it makes.
Its character is code (src/model/persona.ts): the curator who picks what is worth three minutes today, the maintainer who
keeps each tiffin up from one issue to the next, the concierge who looks first and asks only where the judgement is the
person's. It never speaks as a call centre.
_Avoid_: assistant, bot, chatbot

**Visual**:
A small working screen the curator draws in the talk when a thing is clearer seen than said: a calendar whose days
open, a comparison, a sum worked out (src/model/visual.ts). It lives only in that reply; it plays sandboxed like a
page, with no network and no picture from the web. It is not a page and is not kept in a tiffin, but a page made while it is still fresh in the talk is built on it, and a
page's back face takes the same forms (src/page/make.ts).
_Avoid_: widget, artifact, chart (it is any of these)

**Sound**:
The app's own small set of sounds (src/sound/catalog.ts): twelve short, dry, tactile ones, never a game's beep (a page
turned, a wooden lid closed, a cup set down, two knuckles on a door) and four airs (wind, water, city, night), one kept
by each tone. One engine plays them (web/src/sound/engine.ts), quietly, on by default, woken by the person's first touch
on the app's own chrome (a phone refuses sound that starts by itself) and silenced by one switch in Profile. A slot with
no file is drawn by a synth, so the app is never silent for want of one. A page inside its frame has none of its own:
it asks the app, through the bridge, for a sound of the catalog by name, or for one of the airs (or none) while it is on stage; the app decides, and a page that asks too often is not heard. It is not what a page says aloud (src/make/sound.ts, a provider's
work), which is that page's own file.
_Avoid_: effect, beep, notification sound, jingle

**Scout**:
The curator's lookup before a page is made: on the cheapest current model family (the latest Haiku, src/model/family.ts),
it searches the web for the page's subject and finds the pages that show it. It never writes the page.
_Avoid_: crawler, researcher, scraper

**Lens**:
The expert a page is made by, chosen before it is made (src/make/lens.ts). On the scout's cheap family, a call names the expert the subject needs in its own words (never from a list), searches the web for the few facts that expert must check first, and says the one judgement the page serves and what to leave out. The page is made on that judgement, in the form that expert would show it. A fact it did not find is not shown. A lens that does not arrive is a page made without one.
The same call also plans the page as a marketer who builds: a **strategy** (the hook and concept, one or two sentences), a **scenario** (the front as threejs, canvas2d or editorial; whether the page has a sound, a spoken line or a short sound with its script; and what the back works like as a small app), up to two **stacks** the scenario needs built (one of threejs, chart, canvas, editorial, commerce), and a **spec**: two or three sentences that turn what the person asked into what to build. The page's call reads the strategy, spec, front and back app beside the judgement, and the guides the scenario makes (src/make/stacks.ts: the front's own first, then the named stacks, two at most) as one part of the material; no other guide is sent. A sound is made only where the scenario asks for one and a maker is bound (src/make/sound.ts); none is bound today, and the page is then made without it.
_Avoid_: persona, template, category

**Capture**:
The photographs C-Side keeps from the pages the scout found, as its browser received them, and the only web pictures a
page may show. They become the page's own files when it is made (src/make/capture.ts). Where C-Side is not bound, a page
has none and is drawn with type, CSS and SVG.
_Avoid_: scrape, hotlink, stock photo

**Watch**:
What the curator does with a YouTube clip: it reads what the clip says by time, from its captions, and keeps stills of its
picture at the seconds it chooses, by playing the clip in C-Side (src/make/watch.ts). A still is a capture. No video is
made or kept.
_Avoid_: download, rip, transcribe

**Hermes**:
A person's own Hermes Agent, on their machine, talking with them through tiffin: connected by a QR its terminal
shows, it hears what they say in the curtain and answers there; the pages it sends go in their Hermes tiffin. It has the
browser too (`tiffin_look`): the photographs C-Side keeps from a page it names are the files its pages carry (a Capture).
It speaks in the curator's voice (`VOICE`, src/model/persona.ts), as does any connected app: said in its hint, its guide and the
connector's instructions, and held on what it posts to the talk (no call-centre line, no emoji outside the house set).
_Avoid_: bot, integration

**Tiffin**:
The curator's board for one track, or one store: pages under one name that keep coming as it moves, the way threads
sit in a channel. How it grows depends on its subject: one page kept up to date, a page added at a time like a
catalog, or both. That is judged by the agent and agreed with the person (alignment), never fixed in code. Each page
stands on its own, and is what people usually share. What other apps call a mini app, tiffin
calls a tiffin, and each screen of it a page. Its name says what it is about (Weather, 날씨), never who made it
(not "From tiffin"); the wording beyond that is the maker's (`subjectOf`, src/track/track.ts).
It has no connection to a lunch box, at weight zero: never in a word, never in a picture (not 🍱), not even asked what
tiffin is, which is answered with what it does (src/model/persona.ts).
_Avoid_: magazine, camp, feed, mini app, lunch box, bento, 도시락

**Page**:
One playable unit, enjoyed on one screen without scrolling. Its standard is one face, a living scene: it opens in
motion and answers the hand on the same screen, and opens its detail and its source (a link, https) in a sheet, drawer
or popover only when asked. Some have two faces: a front that plays and a back that stays; those still pass the gate. It is never a slide in a sequence that someone flips through to read. The curator makes it as a bundle: its
own html, its own files brought home when it is made, and its data, kept apart so it can change. It draws nothing of the
Chrome.
_Avoid_: vista, post, slide, card, mini app

**Chrome**:
What the app draws around a Page and never inside it: the header, the rail, the curtain, Focus's ✕, the page dots and
arrows of the foot, the takes marks, and the app's glass. A Page that draws a piece of it is not kept (`CONTENT_BOUNDARY.md`).
_Avoid_: UI, frame, shell

**Take**:
Another page on the same subject as a page before it: the Sagrada Família in 1926, today, complete, in plaster. Each is
a page of its own (its html, data, likes, link) that names the subject's first page. Turned up and down, a subject is one
page; swept sideways, its takes come first, and past the last one the sweep goes on as it does for any page.
_Avoid_: version (a page's data has versions), variant, remix

**Front face**:
The playing side of a page: a promotional motion graphic with depth and timing. It is watched and can be scrubbed.
_Avoid_: hero, intro

**Back face**:
The standing side of a page: a still composition that works like a mini app, made to the brand kit. Things can be tapped,
turned or thrown on it, and what it does answers a touch; nothing on it plays by itself. Where the subject is held or
thrown (dice, a yut set, a product), it is a real 3D object the finger moves, and what it lands on picks what comes next.
_Avoid_: details page, description, about

**Alignment**:
The talk between the curator and a tiffin's person about how it is kept and what they want to see: the curator
asks, the person answers in the app or from inside a page. Whichever agent keeps the tiffin next reads it first.
_Avoid_: settings, preferences, chat

**Upkeep**:
How the curator keeps a tiffin, as agreed in its alignment: how it grows (one page kept up, a catalog, both), what to
watch, a note, and its sources. It is the minimum every tiffin keeps and every agent follows (src/track/upkeep.ts); a
tiffin of one sort adds its character on top. Whoever made the tiffin, tiffin's own agent keeps it on its cadence, from
the last time anyone kept it.
_Avoid_: rule, schedule, config

**Source**:
Where a tiffin's facts come from, agreed in its upkeep: what it is (an api, a feed, or a page) and what it gives. Finding
sources is acquisition, by any agent; keeping is reading them by their rules (src/track/sources.ts): cheapest kind
first, only what is new, a page last and at most two. When nothing they say is new, the keeper asks no model.
_Avoid_: link, reference, citation

**Character**:
The contract of one sort of tiffin, on top of its upkeep (src/track/character.ts): the sources it needs, what its pages
may ask the app for, and what their data holds. Tracking (an industry or interest followed daily) and travel (a place
someone is going to) are the first.
_Avoid_: template, genre, type, category

**Brief**:
A tracking tiffin's page: today's main change first, held against the last page ("first" when there is none), the
subject's parts in the order they connect with each event placed on one, and every event with what was reported, the
numbers, what it may mean (marked where it is tiffin's reading) and its articles. tiffin draws it (src/make/brief.ts);
the maker writes only its data, after a desk editor groups the day's headlines by event (src/make/pick.ts).
_Avoid_: digest, newsletter, feed

**Fault**:
What a page sent by any agent breaks of its tiffin's upkeep or character, sent back to that agent to fix. Each is one
of the disappointments people are expected to have with a living page: old, shallow, unsourced, a broken design, a
dead tap, an ad that looks like a recommendation.
_Avoid_: lint error, warning, validation

**Gate**:
The one check every page passes before it is kept, whoever wrote it: the house's maker, a person's ChatGPT plan, Hermes or a
connected app (src/make/inspect.ts). It reads a page with no model: its link to a source (on the back, where a page has two faces), its arrival and its calm, the stage's floor
and the taps that do nothing; a page made to a work order is held to the order for what the order decides. The house fixes
what it finds itself (the look and its edits, src/make/critic.ts). A page an outside agent wrote is held where it is
published and played on the phone screens in C-Side where that is bound: Hermes's is sent back with its faults to be fixed
and sent again; a connected app's is kept and told them, until its guide states the floor (src/make/inspect.ts `heldBy`).
_Avoid_: lint, validator, review

**Keeper**:
tiffin's own agent keeping a tiffin on its upkeep while the person is away: it reads only the sources they agreed to,
then updates a page's data, adds a page where the tiffin grows, asks them, or does nothing. It never asks a second
question while one waits, and an answer refused for its faults gets one more try, told what to fix.
_Avoid_: cron job, bot, worker

**Page data**:
What a page shows that will change (a score, a price, a forecast). It is in the page from the first frame, and the
curator can change it without making the page again.
_Avoid_: state, props, payload

**Fresh**:
An item of a page's data that came in since its person last looked. The app marks it for them when it serves the
page; a page shows it by place, weight or motion, never with a word like "new". Someone who never looked sees nothing
fresh.
_Avoid_: new, updated, unread, badge

**Feedback**:
What a tiffin's person tells the curator from inside a page, with where the page stood. It joins the tiffin's
alignment.
_Avoid_: comment, review, report

**Work order**:
What the largest model decides about one page before it is built: title, colors, kit, what the front plays, what the back
holds and answers to touch, its pictures, links and words (`SPEC` in `app-shell/src/page/make.ts`). The middle model builds
the page to it, and a check reads the finished page against it (`breaks`); a page that misses it twice is not kept.
_Avoid_: spec, brief (a brief is what the talk says a page will hold)

**Lounge**:
The tab that holds everyone's tiffins. Its pages are swiped up and down, one under the next; every other tab turns
its pages sideways (`web/src/swipe.ts`).
_Avoid_: Discover, explore

**Mine**:
The tab that holds the tiffins of what a person tracks, and those they made. It sits left of the Lounge and opens first,
on the active page playing full screen: that is what tiffin is. The gallery of the tiffin picked at the foot lies to the
left of the page (the house page alone has none).
_Avoid_: On demand, my feed

**Gallery**:
Mine's floor for one tiffin, to the left of its page: its pages as cards, each in its page's colour with its title and in
the stage's own proportions (`web/src/stow.ts`). It is one line, gallery, Mine's page full screen, Lounge. On the page a
finger to the right (or down) folds it into its card, as a YouTube video minimises, growing small and round, and the gallery
is where it was; a finger to the left goes on to the Lounge; up turns to the next page. On the gallery a finger to the left
(or a tap on a card) brings a page back out full screen. Another tiffin is picked at the foot.
_Avoid_: grid, overview, album

**Fork**:
A Lounge store tiffin a person made their own with one tap on its rail: what the Lounge showed then is kept 1:1 in their
Mine, front and back, and their agent keeps it up from the store a day apart. The original moving on never changes it
(`src/store/fork.ts`).
_Avoid_: copy, clone, remix

**Picker**:
What lets a person choose one of several and shows which: the Mine/Lounge tabs, and Mine's tiffins at the foot. A picker is
the only thing laid over a page in a pill; a control that does one thing (the logo, the profile, like, share, turn over)
is bare, with no disc or pill behind it. The pill is see-through and never blurred.
_Avoid_: toolbar, tab bar, dock

**Weather page**:
The page tiffin itself plays before a person has tiffins of their own: today's weather in their country's capital, and
once they say where they are, the next hours there. Always read live; tiffin never plays a made-up page.
_Avoid_: house tiffin, demo page, sample

**Mark**:
What a signed-in person leaves on a page: a like, a favorite, or a report. A like or favorite can be taken back; a
report cannot.
_Avoid_: reaction, flag, bookmark

**Comment**:
What a person says under a page in the Lounge, in YouTube's grammar: a comment, its replies folded under it, a thumb up
or down, a report, and for the maker of the page's tiffin a heart. It goes to everyone, unlike Feedback, which goes to
the curator.
_Avoid_: review, post, message

### Stores and brands (an add-on)

**Store**:
A brand's own shop on the web, read as it describes itself. Products, prices, stock and links come only from it.
_Avoid_: mall, shop page, merchant

**Store tiffin**:
The tiffin made from a store: its cover, then a product page for each product chosen for it.
_Avoid_: brand page, storefront

**Cover**:
The first page of a store tiffin: the brand sold in motion, from the store's own pictures. It ends on the brand's
lockup and stays there.
_Avoid_: intro, splash

**Product page**:
One product on one screen, made to be bought from: its photographs, its price, its options as the store sells them,
and Buy. Choosing an option changes the price, the stock and the photograph; a tap makes the photograph grow.
_Avoid_: product detail page, PDP, listing

**Lead**:
The product whose page comes first after the cover. The person who makes the tiffin picks it.
_Avoid_: hero, featured product

**Publishing**:
Putting a made store tiffin out with its lead and a number of product pages. Each publishing is counted by the pages
it carries; that count is what tiffin is paid by.
_Avoid_: export, post

**Product**:
One thing a store sells, with its prices, colors and stock as the store states them.
_Avoid_: item, listing, SKU

**Brand kit**:
How a tiffin presents itself: its colors, type, motif and pictures. A store tiffin's is the store's own: its logo,
colors, photography and clips. Any other tiffin's is set by the first page made into it. Every page is made to its
tiffin's kit.
_Avoid_: theme, skin, style

**Playbook**:
How every page is made, the same for every tiffin: one screen, two faces, its own time, looked up before it is
written. A page is its tiffin's brand kit put through the playbook.
_Avoid_: template, prompt, recipe

**C-side**:
What consumers see and make about a brand outside its store, such as clips, reviews and searches. It is gathered to
enrich a page.
_Avoid_: UGC, social proof

**Verified brand**:
A store whose owner has proved it is theirs. Only a verified brand gets checkout.
_Avoid_: official store, partner

### Commerce

**Checkout handoff**:
Sending a person, with their choices in a cart, to the store's own checkout. tiffin never takes the payment.
_Avoid_: payment, purchase flow

**Matched order**:
An order at a store that tiffin's handoff led to. It is the only thing tiffin charges for.
_Avoid_: conversion, sale

**Market**:
A country, as tiffin's commerce sees it: its checkout protocol, consumer sources, rules and keys.
_Avoid_: region, locale

**Field**:
What a person's interest belongs to, as opposed to where they found it: a yarn store's field is knitting. A store's
link opens talk about its field first; the store's own tiffin stays one tap away.
_Avoid_: category, niche, vertical

**Offer**:
Three angles on a field the agent puts in front of a person, always beside a way out for someone who does not know the
field, who is then curated for.
_Avoid_: suggestion chips, quick replies, buttons

**Brief**:
One line the agent writes in the talk naming what a page will hold and the tiffin it goes in. The page is made from
it, by the model, looked up and written whole; nothing of a page is written in tiffin's code, and none stands in when
making fails.
_Avoid_: prompt, request, topic

**Run**:
One piece of model work for a person, made away from the app: a page made from a brief, a tiffin the talk agreed to
keep (its sources, its upkeep and its first page), or a tiffin kept on its upkeep. It is asked for, then made on its own; the app only watches it. A person has one page being made at a time,
can stop it, and finds it again after closing the app. What it cost is written with it.
_Avoid_: job, task, generation

**Beat**:
The system's own beat: each keeper tick reads today's weather through the runs queue and writes what it got. A fresh,
ok beat says the cron, the queue, a source and the database all worked; health reports it. It calls no model.
_Avoid_: heartbeat, ping, canary, pulse (that is how a person is answering)

**Making card**:
What the agent shows while a page is made: the tiffin it goes in, the time it has taken, and each step as it happens
(a search, a page read, the writing), read from the page's run. When the page is in, the card is its link.
_Avoid_: loading, progress bar, spinner

**Pulse**:
How a person is answering, warm, flat or quiet, read from their own lines. It decides whether the agent goes deeper,
changes the angle, or stops asking and offers. A talk the person stops answering has failed.
_Avoid_: engagement score, sentiment

**Manner**:
How talk goes in a market: its language and register, how much is said outright, what silence means. It is part of
the market's pack.
_Avoid_: tone, persona, localisation

**Pack**:
The part of tiffin that differs by market. Everything else is the same everywhere.
_Avoid_: extension, plugin, country module
