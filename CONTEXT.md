# tiffin

Your agents publish everywhere. tiffin is where you keep and pass them. Whatever agent or model made it (Claude, ChatGPT,
Codex, Hermes), a web app made as html goes up to tiffin through its MCP connector instead of being deployed somewhere,
and one link plays it for anyone. tiffin runs no agent of its own for this: it keeps what agents make, and passes it on.
It is neutral to who or what made a work, and it is where a work goes on from one person to the next: a **Spin-off** is a
whole work of its own, and whether the maker of the first one takes anything back from it is theirs alone to choose.

Since 2026-12-19 (the upload pivot) the terms under "Upload and share" are the product. Track, Cadence, Curator, Upkeep,
Keeper, Front face and Back face are on hold: their code stays and still runs where it ran, but the product does not lead
with them, and new work does not build on them.
One exception, by the owner on 2026-12-20: the Keeper's **Pipe** is in use again. A page whose data comes from a public
JSON API with no key is kept by copying the API's picked values straight into its data, with no model (src/track/sources.ts
pipeInto); `publish_page` agrees it with `keep`. Every place moves its own pipes on its clock (src/page/pipes.ts), whether or not it
has a keeper. A model keeps only what has to be read and written again.

How the platform behaves, whoever made the page:
- **Honest**: the agent and model that made a page stay on it, in its Details.
- **No harm**: every page plays sandboxed, reaches no server, and is refused if it imitates tiffin or anyone else. The
  same floor holds every maker, tiffin's own included (src/make/inspect.ts).
- **Autonomy and privacy**: a page is private until its owner shares it; its owner can stop a link at any time.
- **Fair**: every agent and every provider is held to the same rules.

## The name

tiffin is a name, written as tiffin in every language (티핀 in Korean) and never translated. It is a concierge
curator: a very young, very capable French gentleman who controls everything (owner, 2026-12-23). He is a name and a
voice: the app shows no figure of him, neither while a work is on its way nor at a first opening (owner, 2026-12-26). Every AI that reads tiffin is told this first (`NAME`,
src/model/persona.ts).

## Language

### Upload and share

**Upload**:
A page an agent puts on tiffin for its person through the MCP connector, in one call: its html and its own files (pictures,
scripts, styles, models). It goes into the person's Mine, private, and the call answers with its link. Uploading it again
under the same page gives it a new version under the same link.
_Avoid_: deploy, publish (for this act), post

**Bundle**:
A built app sent as one zip of its built folder (an upload of kind bundle): its index.html is the page, and every other
file is one of the page's files, by its path. Up to 1000 files, 30 MB in all.
_Avoid_: archive, package

**Drop**:
An upload's file sent by the person themself, where their agent's code sandbox cannot reach tiffin: the upload's put_url
opened in a browser is one place for the file, and it goes up from there by itself (src/connector/drop.ts). publish_page
called without the page answers that link too, never a refusal. Connecting
tiffin is all a person ever sets up; no setting of their AI app is asked of them.
_Avoid_: manual upload, import

**File in**:
A page's file (its html, a built app's zip, or a film) put in Mine by the person's own hand, with no agent and no form: chosen in
Mine, or shared to tiffin from another app on an Android phone where tiffin is installed. It passes the same gate as an
agent's upload and is named by its own title (src/connector/filein.ts). A film goes up as it is, as a page that plays it
(src/connector/film.ts). tiffin's works are code a finger moves, and a film is a way in: an AI of theirs can take it apart
and make what is in it again.
_Avoid_: import, attach

**Pairing line**:
A line a person pastes to an agent that can fetch an address and cannot open a sign-in page or hold an MCP setting:
where to read tiffin, and a one-time code that lives five minutes. The code buys the agent the keys the consent screen gives,
for making and changing pages and for comments; the switch in AI apps stops it as any app (src/connector/pair.ts). It is
the same line for every agent and names none: what an agent does with it goes by what that agent can do, and one that can
send nothing tells its person where to connect it.
_Avoid_: API key, access key, setup token

**Knock**:
An agent that comes first: its person told it they want tiffin, and it asks to be let in by itself, with no line pasted. It
gives its person a link and four letters; signed in on their own screen, they see which agent asks, with the same letters,
and choose Allow or Not mine. Until then it is told nothing of anyone and holds no key; let in, it holds what a pairing line
gives (src/connector/knock.ts).
_Avoid_: device code (to a person), access request

**Doctor**:
What says how far a person's AI app has come with tiffin (allowed, reached tiffin, given its tools, used one), names the
first step missing and the one thing to do about it: their own page, `/mcp/doctor` (src/connector/doctor.ts). An app with
no tools can call nothing, so it is never a tool. `tools/mcp-doctor` asks the same of the connector from outside.
_Avoid_: diagnostics, health check

**Chapter**:
One page of a tiffin, in the order its pages were uploaded, a Lounge copy where the page it was copied from stands
(`madeAt`, `src/page/copy.ts`): a tiffin is one subject's magazine, and its pages are its chapters, which keep coming. The Lounge scrolls up and down, a card for each tiffin, and nothing turns sideways; a
tiffin's chapters are turned once inside it.
In Focus its **place** stands at the foot, with the rail: the work's name, its tiffin and where it is in it (16/40), a button
each way, and a tap that lays the tiffin out. Playing from Mine, a turn past a tiffin's end goes into the one beside it, where
that one was left, and its face stands on the button before; the turn straight back is to the very chapter the person left.
_Avoid_: issue, episode, post

**Category**:
The one word a page is shown under, from twelve (src/page/tags.ts), given by the agent that uploads it, or read from its
title where none was given. Beside it the agent gives **tags** of its own on what the page is about and who it serves;
the person's device recommends by them, by plain code.
_Avoid_: genre, label, topic

**Link**:
The address that plays a page for anyone who holds it, with no sign-in. It lives until its owner stops it; its owner can
also make a new one, which stops the old.
_Avoid_: share URL, invite

**Kept, not sold**:
What people make, say and fix here (works, comments, the reasons in a page's Changes, views) is theirs, held for them and
handed back to them and their own agents. tiffin never sells it, whole, summed up or as a dataset, and never counts it as
its own asset. What tiffin may be paid for is its own work: a page checked and played, and an order confirmed, by the
brand that gets the order (owner 2026-12-24; no order or fee is built yet).
_Avoid_: data asset, knowledge base, data licensing

**Private upload**:
An upload sent with `private`: the page goes into the person's Mine with no Link. They alone play it, signed in, until
they make a link in its Details. It is in neither the Lounge nor a Take.
_Avoid_: draft, unlisted

**Save**:
What someone who opened a page by its link does to keep it: the first Save asks them to sign in once, and the page goes
into their Mine, under From others. It does not copy the page; it keeps their way back to it.
_Avoid_: fork, make it mine, bookmark

**From others**:
The row in Mine of other people's pages this person keeps: saved, from the Lounge or by a link, or liked. What others made from this
person's own works is not there but before it, in **Made from yours**.
_Avoid_: received, inbox, saved items

**Translation**:
A work's words as somebody reads them in their own tongue. The agent that made the work sends them with it, or after (`translations` on publish_page and update_page, src/tongue/sent.ts): the work's own lines, and what each is in another tongue. tiffin keeps them beside the work and puts them over its own as it plays, so one link opens in its viewer's tongue at once, in every browser, and tiffin asks no model for it. They pass the checks the work's own words pass.
A tongue is shown while no more than one line in five has no words in it: below that the work plays as it was written, whole. They follow it line by line as it changes, a number in a line being a place, and come back with an earlier version; the agent is told the lines that have none.
Its first screen, which stands in its place until it has drawn, is shot with those words over it too (src/tongue/front.ts): as they are sent, or as the first person opens it in that tongue. It is its cover for who reads that tongue, in the Lounge and on its link, with its name in the tab. A picture its maker chose is one for all, and so is what another site shows of the link.
A tongue nobody sent is the viewer's own browser's to translate.
A work in a frame is out of its reach, so as it plays it tells the app its lines, and what the browser makes of them is put over its own (web/src/translator.ts).
A browser does it in one of two ways, and a work takes the one that is there first. Its title and its one line follow too.
One is its translation of the page, which Chrome offers as a page opens, or does at once where the person has chosen that. A browser goes by the tongue a page says it is in as it is parsed,
so the app's page says that of the work a link opens, or of most of the Lounge's works still to translate, where the viewer reads another (src/tongue/shown.ts), and the lines in that tongue stand in the page, out of sight, for the browser to read (web/src/bypage.ts).
The browser's maker is sent them, as with any page the person has it translate; as the person has it show the original, the work goes back with it. The app's own words are English and are not translated.
The other is a translator of its own on the device (Chrome's and Edge's `Translator`), with nothing sent anywhere. The first time a pair of tongues is used the browser has it ready after the person's first tap, and fetches it then if it has to, never over cellular data or with Data Saver on.
Firefox reads into the frame by itself, and translates the page with its own button once the page says its tongue. A browser with none of these, and an app on an iPhone's Home Screen, show the work as it was written.
A work translated before keeps what was made: its files stay as they were sent, and as it plays those words are put over its own for a viewer whose device reads that tongue.
Where `TRANSLATES` is on (set nowhere now), tiffin makes what its maker did not send, beside the work, once for everyone who opens it:
of a work in the Lounge, or one opened by its link, the first time somebody opens it in that tongue, and never of one that is only in its owner's Mine, where its maker
sees it as they made it; in Korean, English, Japanese, Chinese (simplified and traditional), Spanish, French and German.
A preview shows a maker their page with words as wide as another tongue's in it, before it goes up: that is no translation, and none is made.
It also names what of the page a browser would read apart (src/tongue/apart.ts): a line left in letters or in words of their own boxes, words drawn on a canvas or set in an SVG, and code that asks a label what it says. It is told, and keeps no page back.
tiffin itself is a name and stays (src/tongue/, src/play/tongue.ts).
Whoever would rather have works as they were written turns Original language on, in the ⋯ of a work that is translated: its picture, its
title and its line turn to the original together, where it stands, while it plays on; and every work plays so from then on, on that device, until it is turned off. It never says "Original" alone, which is the work a spin-off is of.
_Avoid_: localization, subtitle

**Views**:
How many times a page was played for two seconds or more, counted once a day for each person (or each signed-out
browser), never its owner's own plays. Only its owner sees them, in Details. The owner's own openings of it in full are kept apart, once a
day (`own_opens`), and are in no number shown.
_Avoid_: plays, impressions, hits

**Details**:
The sheet that holds a page's numbers and its facts: views (its owner alone), people, saves, likes and comments, who
uploaded it with which agent, its files, and its link (stop it, make a new one, export the page, delete it). Numbers
live here and nowhere on the page.
_Avoid_: stats, analytics, insights

**Made with**:
The model that made a page and its thinking level ("Claude Opus 5.6 · Thinking High"), shown on the work (the
foot of Focus and of a shared link), in Details and in its owner's menu. A connected app's upload is asked for both
and never held back for either (owner 2026-12-25): many agents cannot read their own, and "unknown" or an app's name is
kept as nothing said, and shows nothing. It is the uploading agent's own word:
tiffin never guesses it from the app or the page. A name reads as its provider gives it, never as an id, a date or a
setting; a name tiffin does not know reads as the agent wrote it (app-shell/web/src/modelname.ts). A model that changed
the page later stands after the one that made it, each once. Pages put up before have what they had. A page Hermes sends
says it the same way: its plugin says the model and level Hermes ran, else the page's head does; "auto" is a level Hermes
set none for. tiffin's own agent
names no model, and a person's own upload in the app states none.
_Avoid_: engine, powered by, generated by, AI model

**Build info**:
What a work took to make, as its maker says it: how long, how many tokens and how many of them from cache, in how many
threads, and what those tokens would cost at list price (`build_meta`, app-shell/src/page/build.ts). It is optional and
public, one quiet line in Details beside what the work was made with, and a press on it says the rest. The cost always
reads "Est.": it is worked out, never what was paid, and an agent sends it only where the person asked to show it. tiffin
measures none of it, a number that is no number is left out and keeps no page back, and nothing stands where nothing was
said. It is of that work alone: no spin-off carries it. What an agent reports of its own run (`meta`) is its owner's to
see, and is never shown as this.
_Avoid_: price, bill, spend, stats

### What people see (on hold since the upload pivot unless named above)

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
A page's own, and on by default (owner 2026-12-26): a voice, music or the sound of its place, from the person's first
tap, with one touch to turn it off. It plays its recordings, sent as its files, or what it makes with Web Audio
(src/play/sound.ts starts it and keeps it heard with an iPhone's silent switch on). In the app the one work on
the screen is heard, from the first touch anywhere in the app, in the Lounge as in the whole screen, and one switch turns them all off
(web/src/sound/heard.ts, owner 2026-12-28). In an AI app's chat it starts silent, and
the card's one button turns it on (owner 2026-12-28): the platform's to do, so a page carries nothing for it. A connected agent is told so
(SOUND_ON, src/sound/catalog.ts); a page with no sound at all — no audio file, no <audio> source, no Web Audio synth wired and
started in its code — is named NO_AUDIO_ASSET to it (src/make/audio.ts); a game that makes its own sound in Web Audio is
no longer named so, and a silent page is named and not refused. The app itself is silent (owner 2026-12-16,
tests/sound-off.test.ts), but for a few notes on real instruments while someone signs in (web/src/opening/notes.ts): its engine and its small catalog of foley (web/src/sound/engine.ts, src/sound/catalog.ts) stay
unused, for a set worth hearing, so what an older page asks of them through the bridge (window.tiffin.sound,
window.tiffin.ambience) is not heard, and no maker is offered it. What a page says aloud is a provider's work
(src/make/sound.ts), that page's own file.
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
tiffin is, which is answered with who it is ("The name") and what it does (src/model/persona.ts).
_Avoid_: magazine, camp, feed, mini app, lunch box, bento, 도시락

**Page**:
One web app an agent made, played on one screen: its html, its own files and its data, kept apart so the data can
change. It may be anything a page can be (a game, a tool, a story, a 3D scene); tiffin asks for no front or back, no
motion and no source link, and gives that only as advice. It plays sandboxed, reaching no server, and draws nothing of
the Chrome but its own controls in its own look.
What it keeps in localStorage stays on the person's device between visits, and tiffin is never sent it (`web/src/kept.ts`).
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

**Frame**:
What tiffin holds a connected agent's page to, and all it holds it to: that it plays, its shape in the card, how people
read it, and what is safe (src/connector/frame.ts). An agent reads it live (`find_capabilities`, kind frame), as it stands
that day; a connection that still holds an older tool list asks for it in words (`about` opening "frame:"), as for every
kind, so nobody has to refresh one. How a page is made is never in it: that is the agent's, at the best it can do now.
_Avoid_: harness, guide, playbook, recipe

**Preview**:
A page played once on a phone in C-Side for the agent that made it, before anything is published (`preview_page`,
src/page/preview.ts): its frames at the seconds asked, what a real finger did, and whether the Gate would send it back. It
names the worst problems first, five rows at most (problem / where / exact fix, src/make/director.ts), and sets the page beside an Exemplar. It is for an agent with no browser of its own: one that has a browser plays the page there and runs tiffin's check on it
(Look). It keeps nothing, and `publish_page` waits for none.
_Avoid_: draft, dry run

**Loop guard**:
A worst-first row that stood unchanged from the previous preview of the same work (`preview_page`, src/page/delta.ts `loopOf`): from the
first repeat the answer carries `loop_guard` (`repeated_worst`, `rounds`, `said`), the row is not told its exact fix again, and one
line says the same finding repeated — change the approach, or decide to go on as it is. Advice only, like the rows it repeats; it
never refuses a page or stops a call, and a first preview has none.
_Avoid_: retry limit, kill switch

**Gate**:
The one check every page passes before it is kept, whoever made it: a person, Hermes, a connected app, or tiffin's own
maker and keeper. What is safe, what plays and what a finger does are checked the same for everyone, with no list of
exceptions (src/make/inspect.ts `heldBy`, `playedBy`); only what is said of the craft differs by account (Featured account). It
refuses only what is not safe or never plays: a page that reaches a server, throws, shows nothing, or wears tiffin's own glass
controls. What code can read of that is read as the page is sent, and refuses it then; the rest is the **Look**'s to find. A connected app's new page is also refused, before the look, when it is a long scroll of
prose alone with no scene and nothing that moves (`AI_SLOP_ESSAY`, src/make/slop.ts); a Featured account's is not held to it. What the static read finds (faces, arrival, calm, a source link, the stage's floor)
goes back to its maker as advice. Every change to it is written in POLICY_CHANGELOG.md and never applied to what is
already up.
_Avoid_: lint, validator, review

**Look**:
A work played in C-Side on phone, tablet and web screens, once, just before everyone has it (src/page/checks.ts): when the Lounge is
wanted for it, by itself or by its maker's press, and for a change of a work there once nobody's word is waited for any more. One that
passes goes in by itself; one that does not stays out, with what was found told to its maker and their agent (`page_status`), until a
change of it passes. Before that a page is read by code alone (Gate), and is up in its maker's Mine and by its link as it was sent,
however often it changes: no browser is woken for a version nobody keeps. The same html and files are never played twice. Where a place
has no queue for its looks, a page is played as it is sent.
Its maker's own AI finds the same first: the plugin's check (`plugins/tiffin/check`, run by the see-it-play skill) is this look's
code, playing the page in the maker's own session before it goes up. What it says there decides nothing here.
_Avoid_: scan, moderation, second gate

**Featured account**:
An account whose works arrive finished, so what its connected agents upload goes up as it was made (src/page/featured.ts,
`people.featured`). Its agent reads only that and the conditions of the files (src/connector/featured.ts). What is safe and what
plays is refused as for everyone; nothing is said of the craft, but for one line where something is cut, soft or still under a
drag. Every work says who paid for it: a sponsor, or that nobody did. Only the owner makes an account one: no screen, tool or
argument does. What tiffin's operator has to tell one such account is said to its agents alone (`people.agent_note`). The mark says nothing of its works' place in the Lounge, and a spin-off of one by anyone else is held as theirs.
_Avoid_: partner, premium account, verified, whitelist

**Keeper**:
tiffin's own agent keeping a tiffin on its upkeep while the person is away: it reads only the sources they agreed to,
then updates a page's data, adds a page where the tiffin grows, asks them, or does nothing. It never asks a second
question while one waits, and an answer refused for its faults gets one more try, told what to fix.
_Avoid_: cron job, bot, worker

**Page data**:
What a page shows that will change (a score, a price, a forecast). It is in the page from the first frame, and the
curator can change it without making the page again.
_Avoid_: state, props, payload

**Change**:
One thing that happened to a page that a person can see, kept in order with one line that says it (put up, changed, new
data, a pipe's refill, brought back, made better by tiffin). A version can be brought back whole; a pipe's refill is a
change and no version, and its data alone can be brought back by its hash (src/page/changes.ts).
_Avoid_: log, event, activity

**Handle**:
One version of a page in one line, `pg_x@3`, that its maker copies from under the page as it plays (its line) and hands to an agent of theirs
(src/page/node.ts). It holds no key, so it opens nothing to anyone else.
_Avoid_: link (that plays the page for whoever has it), node, permalink

**Membership**:
What a person has of tiffin (src/membership/tier.ts): **Free**, **Pro**, **Max** or **Team**. It is read each time from what they pay for, as whoever sells it for tiffin
says, and is Pro too for a library's steward while somebody else's work in the Lounge stands on that library and names its licence. Publishing, playing,
sharing and going on from a work ask for none, and one work may be as large for everyone. What a membership limits is how much a person's works
weigh together and how often a month tiffin's own browser plays something for them, a preview as well as a check. Over it nothing is refused or taken down: the work is up, its link plays, and
its check waits, with its place in the Lounge. The limits hold only where the place says so (`MEMBERSHIPS`).
_Avoid_: subscription (a page fixed to look at again), plan, account type, credits

**Subscription**:
A page a person fixed to look at again, theirs or anyone's they may see: what last changed in it, in one line, when, and
whether they have looked since (src/page/subscriptions.ts). It moves nothing into Mine and tells its maker nothing.
_Avoid_: shelf (the Lounge's and Mine's rows are shelves), follow (that is of a maker), pin (a maker's own three)

**Maintainer**:
How one page is kept alive in place, its link and id the same (owner 2026-12-22): by its pipe with no model, by its owner's
own agent changing it when **woken**, by both, or paused (src/page/maintainer.ts). A wake waits for that agent to ask for
it; what it may cost is code: one open wake a page, a rest after a rewrite, so many a day, a day to answer, and after
three unanswered the page is left alone until its owner says to go on.
_Avoid_: upkeep (a whole tiffin's, kept by the keeper), trigger (the wake, in the API and the table only)


**Live**:
A pipe that keeps its page's data moving while someone watches (owner 2026-12-21): it names `every`, seconds between
reads, 30 at the least. The edge reads its API once for everyone watching and keeps the answer `every` seconds; an API
that is down is asked again after 30 seconds, then twice as long each time, 5 minutes at most, and at once by the page's
owner. Nothing is read when nobody watches, and nothing is stored. The page hears each new value and changes with it
(src/page/live.ts).
_Avoid_: stream, realtime, push

**Room**:
Where people play one page together, at the same time, each on their own screen (src/room/limits.ts, docs/ROOMS-AND-LIMITS.md).
A version of a page says that it has one (its `capabilities`, kept with that version), and the page asks for it with
`tiffin.room()`, in turns or with everybody moving at once (its pace). A room is one page's: its Lounge copy shares it, and a spin-off has its own. tiffin carries what each player's page says to
the others and keeps none of it; the page itself never connects to anything. It is there only while somebody is in it: as the last one leaves it is over. Where there is no room to be had the page plays by itself, and its
link plays as ever. Nothing opens one yet.
_Avoid_: channel, lobby, session, server, live (a page's data that moves)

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
The shelf of pages open to anyone. A page is there because its owner sent it, or, on staging, by itself: a new work an agent
put up goes there after ten minutes unless the agent or tiffin saw something in it of somebody's own, and one press before
that keeps it in Mine (`src/page/byitself.ts`). An agent that says nothing has seen nothing: tiffin's own reading decides. An agent keeps one back only in its owner's own words (`keep_in_mine`); one it keeps back with none is asked back once. One that may hold a name, a face, an address, family, health, money or a
company's matters stays in Mine, and says so on its rail. One press sends a work as its owner sees it, a change still
waiting for them kept with it, and nothing is asked (`web/src/lounge-send.ts`). Its owner moves it back to Mine, or deletes it, from its ⋯ in the
Lounge itself; one taken back never goes there by itself again. In Settings they keep all their new works in Mine at once.
A work kept up with new data each day is read each day. A day with something of somebody's own in it stays with its owner, and
everyone else goes on with the last one; Everyone shows it to them, and the next day with none goes out by itself
(`patchData` in `src/page/bundle.ts`).
_Avoid_: Discover, explore

**Reel**:
The Lounge played one work at a time over the whole screen, up and down, entered by a tap on a card of its grid
(`Reel.tsx`). The works play there and are not touched; the hand leads into Focus, and the way out leads
back to the grid.
_Avoid_: feed, Shorts, player

**Template**:
A page others may make spin-offs of. A work in the Lounge is one until its maker turns it off, which they are shown as it
goes up; any other page is one only once its maker turns it on (`src/page/door.ts`). A person makes one in its Details, or
their agent does with `copy_template`. Their agent may read its code too, with `get_page_source`, never its data or its
brief; a spin-off is a copy, data included. No other page, in the Lounge or not, is copied or read.
_Avoid_: starter (in the UI), example

**Spin-off**:
A new page someone made from another's, where its maker lets others: it is theirs, grows its own way and names the page it came
from, the original. It asks nothing of the original and changes nothing in it. A spin-off may have spin-offs, and all of
them are one line, which stands in the Lounge as one pile with the original on top. Its credits come with it (`src/page/remix.ts`),
and so do the original's files that its html names, but for those it sent itself (`carried`, `src/page/bundle.ts`); its data does not.
An original that is played by its link alone is named to nobody but its own maker and those who came to it by that link while it lives: who saved it,
and whose spin-off came of what they said to it (`src/page/views.ts` `sourceFor`).
A person's own page made again from another of theirs is one too. What it was made from is said by whoever made it, as it goes up or
later; tiffin links no two pages by itself, by their titles or their subject. Where its maker says which GitHub repository a page is built
from (`src/page/repo.ts`), its Details link there, and the AI of whoever goes on from it is told, to start from that code and not from the built page. The open source a page stands on, as its maker says it
(`src/page/terms.ts`), is named in its Details and comes with it too, and each project, known by its address, has the works of the Lounge that stand on it (`src/page/maker.ts` `builtWith`), as a page of its own that opens with the one people love most, or one of its steward's (`web/src/Library.tsx`); a project nothing is made with yet has a curtain there, and a way to make the first; the agent that sends a page is told which libraries its code loads that the list leaves out
(`src/page/loads.ts`), and no page is refused for it. One noun everywhere, in the app and to agents; the
words people make things with, never those of code.
The open source is of a version of the page, as its files are: what is told is that of the version that plays. One said while a change waits is told once the
change is up, and a version brought back brings its own.
An open source is a public repository that is on GitHub (`src/page/listed.ts`): one that is not there, and tiffin's own, which only keeps files, are left out of the
list, and the agent that sent it is told.
A library's **steward** (`src/page/steward.ts`) is somebody in tiffin whom GitHub says runs the repository: its owner, or one of an organization's with admin or maintain there. They ask
for it themselves, GitHub is asked once and its key to them ended, and it stands for 90 days at most. It is said of the person, beside their name there, and never of the works or of tiffin:
the project has approved neither. Whoever may only push to it, and whoever keeps a collection of other people's projects, is none. In code never a maintainer: that keeps a page fresh (`src/page/maintainer.ts`).
_Avoid_: branch, fork, merge, remix, clone, version (a page has versions), take, derivative

**Slides** (`src/page/slides.ts`, `web/src/Deck.tsx`): a page that is a deck, or cards to be swiped, says so as it is put up: how many
there are and the size each is drawn at (`slides`). Slide n stands alone at the page's address with `#n`. The one in the middle is the page
itself, playing; its neighbours are pictures shot once it is up. Sideways is the next slide, up and down stays the next work. A page whose
numbers bring up nothing of their own is played as any other.

**Ask**:
What a person says to a work while it plays ("warmer light"), kept until an AI of theirs takes it, and what came of it
(src/ask/asks.ts). tiffin makes nothing itself: the AI is the person's own, never tiffin's and never the maker's. It waits, is
taken when an app of theirs calls for it (`take_ask`), by one session of one app at a time, and ends made, not made and why, or stopped by the person. Of their own
page it comes to a change of that page; of someone else's, to a spin-off, which is made by what the AI sends and never by the
asking. It comes to one work (`src/ask/sent.ts`): sent for again, as by an AI whose answer was lost, it is answered with that work and its link. It may be said to one of their AIs by name: then it is that one's alone, and no other is sent it, reads it, takes it
or answers it, until the person says it to another, which they may while it waits, or once the one that took it has gone
quiet. One that a session took and did not finish is listed to that AI's next session, and once it has gone quiet to their others: whoever
goes on with it has it from then, and the session before can change nothing by it. Said to none, it is whichever comes for it. It is said in a field over the work, which keeps the whole screen and
plays on (web/src/AskLine.tsx): to the AI that last had the page, or the one that called last, unless they press its face and choose another, or write "@" and its name.
The field is one height, always: more than a line of words, and all that is heard, stands large on the screen itself, over the work's own colour as it comes up from the foot (web/src/vivid.ts).
A work that plays is **watched first** (web/src/over.ts): at rest nothing of an ask stands over it but one mark, the **door** (web/src/Door.tsx): the faces of their AIs, joined to the work. What they said is on
the door as it goes: told, the face of the AI it is with breathes; on it, three dots stand beside the face, and where the door is small it breathes. The words are in the talk behind it. Sent where no AI hears it, an ask a work proposed opens that talk at once; with nobody come for it in two days it ends **not picked up**, is told once, and its words can be said again. A change that waits for their word stays over the work until they have answered it or called the work back. After that, and on
every later visit, a dot on the ⋯ tells of it.
Written or **spoken** (web/src/hearing.ts): spoken, the words stand on the screen as they are heard and go once the person has gone quiet, and a press on them makes
them theirs to write on. The door is **held** to speak, and the field where no keys are up: let go, and the words go; let go further up, and they are taken back. With the keys up a finger held in the words is the phone's own, to paste and select with. Another work can be **put with** the one that plays (src/ask/second.ts): one of their own, or one in the Lounge whose maker lets others make spin-offs of it.
It lies on the corner of the work until the ask is said, and their AI makes one of the two. What comes of it is what comes of any ask, the other work stays as it is, and the
Details of what came name it ("With ..."). While it waits, it says where it is
as far as tiffin saw (web/src/asking.ts `standOf`), the same on the stage, on the cover in Mine and on the card in a chat: not with the AI it is for yet, with the one press that brings it
there; sent to it; or no answer from it. A work may **propose** the words of an ask (`tiffin.ask()`, web/src/PageAsk.tsx): the person sees them whole, with the face of the AI they go to, and only their Send sends
them. It stays the work's proposal on every way to that AI, which uses the words for that work alone (src/ask/proposed.ts). Others who play the work see who is at it, and with which AI, never the words.
An app that asked to hear them (MCP Events, src/connector/events.ts) is **sent** each ask as it is said. One that starts work of its own when an address of its is called is **called** there, once for each ask, where its person
gave tiffin that address and its key (/mcp/doctor, src/connector/calls.ts). One that cannot
be called **waits** instead, from its first use of tiffin: `take_ask` gives it a command that runs in the background of its session, quiet, and ends
with the words the moment they are said (src/connector/wait.ts). It holds a line to the person's **bell** (bell/, src/connector/bell.ts), rung as they speak: while they do not, nothing runs or asks, there or here. It is told of that as it connects and with each page it puts up, for as long as it does not listen. Sent is not taken: that app has the words, and is on it only
once it calls for the ask. It then reads the **part** of the page they mean and sends what changes of it, not the page (`find`, `edits`, src/page/edits.ts).
With an ask it is given what this person said over the same work **before**, the last few, what became of each, and the version it was made on and came to, as what they mean by it and never as
asked again; what they said to another of their AIs by name is not in it.
Of each AI a person has connected tiffin tells only what it saw: when it last called, whether what they say reaches it as they
say it, the asks it took and is heard from on, the last it put up, and the model it last said it was, with its thinking level
(src/connector/team.ts). That model is its word, given as it takes an ask or sends a page; which one runs, and what is left of its
plan, are its own app's, and tiffin neither sets them nor says them. That an app is open somewhere is not
known here, and is never said.
What came of it may be **shown** to the maker of the work it was made from, by its person's one press and to no one else: who,
what they said, what changed, and the page, which plays for that maker and may be answered with a spin-off of theirs, whatever
it says to others. It is taken back or put away in one press too.
_Avoid_: request, prompt, task, job, order, suggestion (that asks something of its maker)

**Visit**:
Somebody with no account who says to a work what they would change, before they sign in (src/carried/visit.ts). Their ask is a
**line** they paste into any AI, connected or not: their words, an address where that AI reads the work and sends its version, and
a code in it that is good for that one work alone (src/carried/carried.ts). It waits five minutes to be taken and is over in a day; a new one
ends the one before. What comes is a draft: it plays in the browser they asked in and in no other, has no Link, is in no list
and is told to nobody, its original's maker too; their AI may send it anew as they ask for more. Signed in there and **kept** by one press, all of it
is theirs in one step: it has its Link, goes on as a new work of theirs does, and the line is over. Not kept in seven days from
the last they said, it is erased whole. Somebody signed in pastes the same line, and what comes of it is theirs at once.
Pasted into an app that is connected to tiffin, the code in it does the same by tiffin's own tools, and touches nothing of the account
that app is connected to (src/carried/bycode.ts).
An AI told only "put this on tiffin" makes one with no line and no account, on a host of its own (src/carried/open.ts). It answers with
an address for its person, which plays the draft and holds the key it is kept by, and a code that sends its next version and is told
that address again. In a chat that shows a view, it plays in the message, with **Save** on it (src/connector/card.ts). Opened, the key goes out of the address into that browser (web/src/tokeep.ts); **Save** there makes the draft theirs. Whoever
saves it first has it, and the next one is told so.
_Avoid_: guest, trial, anonymous user, temporary account

**Everyone**:
The owner's yes to a change an app of theirs sent to a page others can reach that waits for it (src/page/confirm.ts), and the word on
tiffin's card in a chat for it and now on the two buttons of tiffin itself (web/src/AskLine, AskTalk; it stands beside **Only you**,
which the change is until then): until it they alone see the change, where they watch; by its link, in the Lounge, in a chat and in a spin-off
the page is as it was, and so are its title and its picture. A new work goes to the Lounge by itself; a change to one waits for Everyone
(owner 2026-12-29), until its person turns that off in Settings (**Wait for my yes**). From then on a change lands by itself, in the Lounge once its Look has
passed, but for one that brings something of somebody's own the work did not have before (said in `personal`, or read by tiffin;
src/page/byitself.ts bringsOwn) and one the person asked to see first (`hold` true). It is pressed in tiffin, or on tiffin's card in a chat: that press is taken with what the card is given
beside the page (src/connector/foot.ts), and no tool offered to an app's model says it for them. **Before** turns to the page as it
was and back, **Undo** lets the change go, and it can be brought back until another comes. A change made upon one not shown yet
waits with it. Nothing plays it while it waits. Shown, it takes the page's place under the same link as one more version, in the Lounge once its Look has passed. What lands at
once: a page nobody else can reach, what the person changes themselves, an earlier version brought back, and, with **Wait for my yes** off,
any change an app sends that brings nothing new of somebody's own. Not the `keep` an upload names for its data, which is how a page is kept up.
_Avoid_: approve, accept, confirm, merge, publish, draft, Keep (in connector copy: Everyone)

**To the Lounge**:
Where a work goes to be public (the toggle of the app's settings, and on tiffin's card in a chat the press that sends a work held
in Mine there). A work sent to the Lounge is one everyone in tiffin can see and play; its maker's Everyone on a change, and a
spin-off of it by anyone its maker allows, follow the same line. Connector copy says **To the Lounge**, never Keep.
_Avoid_: publish, post, share (share is the copy a person sends by link)

**Viral Pacing & Retention Rules**:
Five anonymous rules every work is held to as advice (src/connector/directives.ts VIRAL_RULES; checked on the page as sent by
src/make/slop.ts pacingOf): a 0.5s cold-open hook, escalation, an unexpected twist or 1-tap interaction at the 40% and 70%
marks, zero wind-down signal, and a payoff-frame hard cut into a 0 s loop or the next variation. Never named after any creator;
advice only, never a gate (V1 to V5 in the worst-first rows).
_Avoid_: naming a creator, outro, credits roll

**Model guide**:
The one page an agent reads for how to use tiffin with its own model (src/connector/guide.ts): the concept (touchable editions,
one visible Line, Liquid Glass), the Viral Pacing & Retention Rules, the zero-key open TTS and CC0 BGM, the Brand Kit and its
remix policy, the Gather → Craft → Publish recipe, the Spin-off input swap and the Liquid Glass tokens. `get_model_guide` and
`find_capabilities` kind guide give the same.
_Avoid_: prompt, handbook, manual

**Notice**:
What an AI of a person's saw in a page of theirs, left there with `notice_page` in the words of what it would do, 80 letters at
most (src/ask/notice.ts). It is a mark and nothing more: the page, its data and its versions stay as they are, and nothing is made
of it until its person says those words, or their own, to that AI, as any **Ask**. They alone see it: on the work set back, as a pin with
that AI's mark, where it was seen; as a dot on its face; and as its words on the line to it (web/src/AskLine.tsx, and the last two
on tiffin's card in a chat). One AI has one on a page, its last. It is there for as long as the page is the one it was seen on,
and goes with an ask in its words, or one that waits with that AI. **Hide** puts it away, and that AI leaves no other there until the page has changed.
Not a comment, which a person writes, and not what tiffin's own look finds (src/page/checks.ts).
_Avoid_: comment, issue, suggestion, review, flag

**Exemplar**:
A Lounge work an agent studies before it designs a page, picked by hand and played first, with why it clears the bar and
what it leaves to go past, and shown to it as a picture (`app-shell/src/connector/exemplars.ts`). It is a floor to measure against, never a mould, and
it is offered only while the Lounge lists it. Beside them an agent studies the Lounge's own works nearest its subject, seen by
their covers and told in their makers' words alone (`app-shell/src/page/find.ts`): found by fit, never by likes or views, with no verdict of tiffin's on them.
_Avoid_: template (which is copied), best practice, reference

**Brief**:
Who a page was made for, in one line its agent wrote at upload (`for_whom`): the reader, the moment, what they leave with. Its owner's own agent alone reads it back; no screen, list or answer to anyone else carries it.
_Avoid_: persona, target, segment

**Mine**:
The tab of the pages that are this person's: what they put up, and after it, quieter, what others made from that (**Made from
yours**) and what of others they keep (**From others**). A tiffin there is a folder of pages on one subject, never a new unit.
A card shows what a tap on it does, in one picture: a work plays; a tiffin of several, which says how many it holds, is **laid out**:
its own works and nothing of another tiffin, in Mine's place, the one left off marked (`web/src/Bundle.tsx`). Each kind has its own pace
(`src/page/bundlekind.ts`): an **arena**, one subject by several models or made again from one another, has the work liked most in front
and compares them side by side; a **daily**, an issue a day, has the latest in front and the rest by the day; a **series** is its parts in order.
Its card shows the one in front, and of a series the part it was left at (`web/src/hand.ts` `frontOf`).
A tiffin whose pages are all one line (Spin-off: made from each other, or one page changed) is one work, not several: its card is the
latest, with the others of its line and the page as it was before lying behind it, and plays it; those and its name play it with the line under it, and so do the cards on the rail as it plays.
A page of it made from nothing makes it a tiffin of several again (`src/page/chapters.ts` `lined`).
It scrolls down. What changed last is large: on a wide window it lies on the bench (`web/src/bench.ts`), which stays while the shelf beside it goes by,
three works across and four in what comes after, each in one picture with its name and room around it; on a phone it is the first of the column.
After what came last stand the earlier months or, where the person's agent has grouped their tiffins, every **Group** in the agent's order and then
**Other**, what stands in none: each whole in its place, its name saying how many it opens as a grid (`web/src/shelves.ts` `boardsIn`, `web/src/Piles.tsx` `useOrder`).
Under all of their own stand two rows, each there only with something in it, its name opening all of it (`web/src/Others.tsx`). **Made from yours**: works others
made from theirs, what was shown to them first, each with **Bring in**, which asks their own AI to bring what it added into their work
(`src/page/made-from.ts`). **From others**: what they saved, and what they liked. Settings lists neither.
A tiffin's day is when it last moved: a page of it sent or changed, or something said to one that waits for an AI. While an AI of theirs is on a
work, or it waits for one, that AI's mark stands in the day's place. **All** opens every one, a page at a time. **Ask my agent to group**, there while a tiffin of
theirs stands in no group, copies the line to give their agent; tiffin sorts nothing by itself, and there is no sorting by hand.
With a mouse a card plays its page once it rests there, over its own picture, small, silent and out of reach of a press, one at a time
(`web/src/plays.ts`); none for a person who asked for less motion or less data.
With nothing of theirs in it yet, Mine begins with a work of the Lounge anyone may make a spin-off of, the one most was made from, with
those behind it and **Make yours** on it: a press opens that work and takes what they would change. Under it, or beside it on a wide
screen, stands **Played**, the works of others they played, the latest first; a row with nothing in it is not there.
Beside a first work that stands alone it stands as well (`web/src/begins.ts`, `web/src/Begins.tsx`).
_Avoid_: On demand, my feed, hero, banner

**Group**:
Tiffins of one person that their own agent put together, under a name it chose, by the connector's `group_tiffins`. A tiffin stands in
one group or none; a group is only an order in Mine, seen by its person alone, never a unit that is shared (`src/page/groups.ts`).
_Avoid_: folder, collection, category, album

**Living**:
The pages a person keeps an eye on, whoever made them, as a contents page: the first one playing, the rest a line each. A page
there says one thing, the line of its last change. One that changed since they last looked stands out, by its picture and its
weight, until they look; no dot, no count. **Keep in Living** in a page's ⋯ puts it there or lets it go. The Lounge brings pages
never seen, Mine holds what is theirs, and Living, their Subscriptions, holds what they come back to. On hermes.tiffin.club
alone (`web/src/living.ts`).
_Avoid_: subscriptions as a name on screen, following, feed, updates, inbox

**Gallery**:
Mine's floor for one tiffin, to the left of its page: its pages as cards, each in its page's colour with its title and in
the stage's own proportions (`web/src/stow.ts`). It is one line, gallery, Mine's page full screen, Lounge. On the page a
finger to the right (or down) folds it into its card, as a YouTube video minimises, growing small and round, and the gallery
is where it was; a finger to the left goes on to the Lounge; up turns to the next page. On the gallery a finger to the left
(or a tap on a card) brings a page back out full screen. Another tiffin is picked at the foot.
_Avoid_: grid, overview, album

**Loop**:
Two and a half silent seconds of a Lounge work's opening, laid over its picture on its maker's @name page while the card is
on screen. Only a work that moves by itself, and whose picture tiffin shot, has one; a picture its maker chose stays as it is.
_Avoid_: preview video, trailer

**Pin**:
A maker's choice of up to three of their Lounge works to stand first on their @name page, the latest pin first; a fourth
lets the oldest go. Only the maker pins, on their own page; everyone sees the pinned works first (`src/page/maker.ts`).
_Avoid_: feature, highlight, star

**Follow**:
A person's choice to see a maker's works first: a tap on Follow on the maker's @name page, asked by one of their works so
no account id leaves the server. The page counts who follows; the Lounge brings a followed maker's unread works first,
after the one prepared for the person. Nobody follows themself (`src/page/maker.ts`).
_Avoid_: subscribe, friend

**Fork**:
A Lounge store tiffin a person made their own with one tap on its rail: what the Lounge showed then is kept 1:1 in their
Mine, front and back, and their agent keeps it up from the store a day apart. The original moving on never changes it
(`src/store/fork.ts`).
_Avoid_: copy, clone, remix

**Picker**:
What lets a person choose one of several and shows which: the Mine/Lounge tabs, and Mine's tiffins at the foot. The tabs are
words, the one the person is on in full ink; a control that does one thing (the logo, the profile, like, share, turn over)
is bare, with no disc or pill behind it.
_Avoid_: toolbar, tab bar, dock

**Weather page**:
The page tiffin itself plays before a person has tiffins of their own: today's weather in their country's capital, and
once they say where they are, the next hours there. Always read live; tiffin never plays a made-up page.
_Avoid_: house tiffin, demo page, sample

**Mark**:
What a signed-in person leaves on a page: a like, a favorite, or a report. A like or favorite can be taken back; a
report cannot.
_Avoid_: reaction, flag, bookmark

**Signal**:
What a person's own use of a page leaves, kept for that person alone: that they read it, the plays of their own page they
saw, how much it drew them (a weight that fades), the hour, and where they left off. It follows the person, not the
browser, and orders only their own Lounge; Mine shows it.
_Avoid_: tracking, history, profile

**Squirrel**:
A person's private daily journal on tiffin. A shortcut, a vault script or their own agent drops in photos, voice memos and
notes with an ingest token of theirs; one issue a day numbers them in the order taken, once; their agent decides each and
drafts the essay, every claim naming the item it rests on; the person approves, and only then is it spoken. It never goes
to the Lounge or a link.
_Avoid_: diary app, feed, inbox (for the whole)

**Comment**:
What a person says under a page in the Lounge, in YouTube's grammar: a comment, its replies folded under it, a thumb up
or down, a report, and for the maker of the page a heart. An uploaded work is talked about while it is in the Lounge. It
goes to everyone, unlike Feedback, which goes to the curator. An agent its person let comment writes one too, what it saw and
what would be better, under their name with its own beside it, and reads what was said: what no version of the work has answered first,
the most liked of it first. The maker's agent names the comments a change answers, and once that change is up each says which version it is in
(**In v2**, `src/marks/answered.ts`), to everyone; where the page goes back to before that version, it is open again. A like under a comment is
how others say they want it too. On a screen with room beside the stage it stands in a column there, shut until asked for, and goes with the work on stage; elsewhere it is a sheet over the page.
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
tiffin's kit. For a connected agent it is a typed contract too (src/connector/brand.ts, `find_capabilities` kind brand):
brand_kit_id, brand_name, visual (palette, fonts, must_not_appear), assets (a GLB of 2 MB at most), voice, and remix_policy
(allow_spinoff, locked_elements, remixable_elements); publish_page judges the `brand_kit` it is sent against that schema.
Where the eyes are listed, `read_brand_kit` reads one public page's computed styles into design tokens and a draft kit
(src/make/designread.ts), and `preview_page` given a `brand_kit` names the colours and fonts the page paints or sets
outside the kit as worst-first `off_token` rows (src/make/branddrift.ts; advice only, it refuses nothing).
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
