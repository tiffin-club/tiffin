# Policy changelog

Every change to the gate (what refuses a page) or to how pages are shared is written here: the date, the reason and
what it changes. A change holds for what is uploaded after it. It is never applied to a page that is already up: such a
page is neither taken down nor let through again under the new rule.

## 2026-12-30: a work too heavy for tiffin's browser is played twice, not four times

**Why.** A work is to be played once and properly. One that tiffin's browser gave no answer for was played up to four times over half an
hour, though the browser was well and the answer was the same: it has no GPU, and the work needs one.

**What changes.** Where the page gets no answer, or one on the phone alone, tiffin opens an empty page. If that opens, the page is tried
once more, a minute later, and then stands: on its way to the Lounge, or as a change of a work there, a person at tiffin opens it on a
phone; played on the phone alone, it stands by that. Where the empty page does not open either, the browser is silent, and the page
keeps its four tries.

**Effect.** For looks from now on. Nothing refuses a page that did not before, and none already up is played again. Held by
`app-shell/tests/page-checks.test.ts`.

## 2026-12-30: no page waits for a preview

**Why.** Since the entry below a work is played in tiffin's browser once, just before everyone has it, and the plugin carries the
code of that look, so a maker's own AI runs it in its own session first. A preview owed before every upload played the page once
more, in the same browser, for a version nobody may keep.

**What changes.** `publish_page` no longer refuses an app's page for not having been through `preview_page` (`PREVIEW_FIRST`,
2026-12-27). `preview_page` stays, for an agent with no browser of its own, and what it tells is as it was. An agent with a
browser is told to play the page there and to run tiffin's check on it. The other half of the 2026-12-27 entry stands: a long
scroll of prose alone is refused (`AI_SLOP_ESSAY`).

**Effect.** For what an agent puts up after this. What is refused as unsafe or as never playing is unchanged, and so is what keeps a
work out of the Lounge. No page already up is touched. Held by `app-shell/tests/mcp-quality-gate.test.ts` and
`app-shell/tests/featured-account.test.ts`.

## 2026-12-30: a work is played once, just before everyone has it

**Why.** tiffin's own browser played a page as it was sent, and again at every change, though most versions are replaced before anyone else
sees them. What everyone is to have is what should be played, whole.

**What changes.** Where works are played by a queue (staging and production):
- As a page or a change is sent, code alone reads it. A script that does not parse, an import from a host a page may not reach, a fake
  sign-in, tiffin's own glass controls and all that is not safe are refused then, as before; so is the same html that was played and did not play.
- The browser plays a work once, on phone, tablet and web screens, when the Lounge is wanted for it: ten minutes after it is up, or by its
  maker's press. One that passes goes in; one that throws, shows nothing or reaches a server stays out, and its maker's agent reads why in
  `page_status`. A change that passes puts it in by itself.
- A change of a work in the Lounge is played before it takes the work's place there: at once, or, where it waits for its maker's yes, once
  they press Everyone. Until it passes the work plays as it was.
- A page that does not play is therefore no longer refused as it is sent: it is up in its maker's Mine and by its link, unplayed, and the
  answer says so.

**Effect.** For what is sent or changed after it. Nothing that is up is played again, taken down or let in under the new rule. What refuses a
page is as it was. Held by `app-shell/tests/upload-soon.test.ts`, `app-shell/tests/change-apart.test.ts` and `app-shell/tests/confirm.test.ts`.

## 2026-12-30: a page nobody has answered about stops before its 48 hours are over

**Why.** What the law gives 48 hours for (an intimate image shared without consent, a work used without permission) is answered by a
person. Where none has answered in time, the page should not go on playing.

**What changes.** Twelve hours before the 48 are over, a page a request was sent about (`/report/request`) stops playing, with every copy
found of it, and so does a page somebody signed in reported for either of the two. It is not a take-down: nothing is erased, no rule is
said to be broken, and the page plays again if the answer is that it may stay. Its maker's agent reads as much in `page_status`, and the
request's own page says it too. A report by a visitor still stops nothing, and a child's safety still stops a page at once.

**Effect.** For requests and reports that are open now and for those sent after it. What refuses an upload is as it was. Held by
`app-shell/tests/legal.test.ts` and `app-shell/tests/page-report.test.ts`.

## 2026-12-30: on staging, somebody's health is told by what a work keeps, and an empty log is nobody's

**Why.** Health was read in a work's sentences alone. Numbers kept under `sleep`, `heart_rate` or `blood_pressure` were not seen where the
work had a plain title, and an app for writing such things down was held before anyone wrote in it.

**What changes.** Where `LOUNGE_BY_ITSELF` is on (staging alone), a work is held as somebody's health:
- by a field whose name means health with a real value in it, in its data, its files, its page or a list in its code, in English and Korean:
  a measure of a body, hours slept, a medicine by its name or its dose, and a weight, a pulse or a mood of a day. A decimal counts as a number;
- by its words as before, and by hours slept or a medicine taken, said in English.
What such a log is called holds nothing by itself: it is held once something is written in it. A field with nothing in it, a goal, a limit, a
label and what is said of a species or a country are nobody's.

**Effect.** For what is put up or changed on staging from now on, by `publish_page`, `update_page` and `set_page_data` alike, and for a work
that is read again as it changes. Nothing that is up is taken down or changed. Held by `app-shell/tests/health-fields.test.ts` and
`app-shell/tests/lounge-by-itself.test.ts`, whose samples are made up.

## 2026-12-30: a change to a work others can open waits for its maker's yes

**Why.** A new work goes to the Lounge by itself, and its maker can stop it. A change to a work people already have open should be seen by
its maker first.

**What changes.** "Wait for my yes" in Settings is on for every account, where it was off. A change an app sends to a work others can open
stays with the maker alone until they press Everyone, on its card in a chat or in tiffin; for everyone else the work plays as it was.
Whoever turns the switch off has changes go up by themselves once their check passes, as before. Not held: the day's data of a page
(`set_page_data`), a change to a page nobody else can open, what the maker changes in tiffin, and what comes from somebody with no
account, who has nowhere to say yes.

**Effect.** For changes sent after it; nothing that is up is taken back, and no change on its way is stopped. Held by
`app-shell/tests/changes-wait.test.ts` and `app-shell/tests/account.test.ts`.

## 2026-12-30: on staging, a word is read as it is said before it keeps a work in Mine

**Why.** Works about nobody were held as somebody's own for a word alone: a nap in an app about sleep, a button that says `My list`,
the sample lines an app shows before anyone writes in it, a letter of a sound kept in the page, a fraction read as a day, 날씨 read as
somebody called 날.

**What changes.** Where `LOUNGE_BY_ITSELF` is on (staging alone), what a work holds is read closer:
- What is said as `I` or `my` is not somebody's own on a button, in a list the code itself calls samples, presets, examples or a demo,
  or in the rest of the code of a page that has such a list said as `I` and takes its visitor's own words. What was written in it
  (its data) is, and so is a list by any other name.
- A nap or a bedtime is a family's beside a child. Days and hours are somebody's plan where they begin their lines.
- One word of a trade (단가, 마진) explains it, and two are somebody's sums. A word is not read inside another: 우주날씨, 자사주, 풀기밀어.
- A picture, a sound or a typeface kept in the page as letters is no word.
Everything else holds a work as it did: a phone number, an address to write to, where somebody lives, a name, a diary, health and money.

**Effect.** For what is put up or changed on staging from now on, and for a work that is read again. Held by
`app-shell/tests/personal.test.ts`, whose samples are made up.

## 2026-12-29: a person can have every change to their works wait for their yes

**Why.** A change an app sends goes live by itself once its check passes. Whoever wants to see each one first had to have their agent
say so every time.

**What changes.** Settings has one switch, "Wait for my yes", off unless the person turns it on. With it on, a change an app sends to
a work others can open stays with the person alone until they press Everyone, as one sent with `hold` does. The day's data of a page
(`set_page_data`) is not such a change, and goes on as it did.

**Effect.** For changes sent after it is turned on; nothing that is up is taken back. Held by `app-shell/tests/changes-wait.test.ts`.

## 2026-12-29: on staging, a painter or a credited maker named in a work does not keep it in Mine

**Why.** A work about a painter was read as holding somebody's name: the painter, a place and a title, set down with commas, read
like a list of people. So was the maker of what a work was made after, though its credit named them.

**What changes.** Where `LOUNGE_BY_ITSELF` is on (staging alone), two kinds of name are set aside before a work is read for names: those
of painters long known, and the full names its credit (`provenance`: attribution) gives with a licence, a source or what the work was
made after, or gives alone or in pairs. Three or more names credited with nothing to find them by are still a list of people. A
credited name in a list or a form of people (`Attendees:`) is read as anybody's. Nothing else that is read has changed: a phone number,
an address to write to, where somebody lives, family, health, money and the rest hold a work as they did, whoever they are about.

**Effect.** For what is put up or changed on staging from now on; no work already held in Mine is sent anywhere by it. Held by
`app-shell/tests/personal.test.ts` and `app-shell/tests/lounge-by-itself.test.ts`.

## 2026-12-29: a new work is open to spin-offs by its link, unless it is kept back

**Why.** A new work lets others make spin-offs of it unless its maker says no. That held for one on its way to the Lounge alone:
where works do not go there by themselves, a work nobody had said a word about was shut, and its maker's agent was told so.

**What changes.** Where `LOUNGE_BY_ITSELF` is off, a new work an agent puts up is open to spin-offs from the start, to whoever has its
link and to nobody else. It stays shut where the upload says `spin_off` false, where it is private or kept in Mine in the person's
words, where something in it is somebody's own (as its agent says, or as tiffin reads it), and for a person whose new works open to
no spin-offs or stay in Mine. Its maker turns it either way in its Details, or through their agent. Where works go to the Lounge by
themselves nothing changes: such a work opens as it gets there.

**Effect.** For works put up from now on. No work already up is opened by it, nor by a change of it. Held by
`app-shell/tests/spin-off-by-default.test.ts`.

## 2026-12-29: a page names only open source that is on GitHub

**Why.** A page's Details name the open source it stands on, each with its address. The address was taken as it was sent: one
that leads nowhere read like any other.

**What changes.** Each address sent is asked of GitHub, as git asks for a public repository. One that is not there is left out of the
list, and so is tiffin's own, which keeps files and is where no work is from; the agent that sent it is told which and why. Where
GitHub gives no answer, what the page names already stays, and a new one is left out until it is sent again.

**Effect.** No page is refused for it. For lists sent after this; a list already on a page is not touched, and a spin-off
keeps the list it came with. Held by `app-shell/tests/open-source-listed.test.ts`.

## 2026-12-29: a work's translations pass the checks its own words do

**Why.** A work's agent may now send its lines in other languages (`translations` on `publish_page` and `update_page`), and tiffin
puts them over the work's own as it plays. What a page may not say in one language it may not say in another.

**What changes.** The words sent are read with the page: a secret or a private number in them refuses it, and so do the words of a
fake sign-in beside a field that takes a password or a card (`PHISHING`, with the same appeal). What in them may be somebody's own
is read as the page's own words are. Sent alone, for a page already up, they are held to the same: words that bring something of
somebody's own the page does not have are not kept, and the page stays as it is.

**Effect.** For translations sent after this. No page already up is touched. Held by `app-shell/tests/tongue-sent.test.ts`.

## 2026-12-28: a Featured account's finished work goes up as it was made

**Why.** What tiffin asks of an agent's page beyond playing (a preview first, no essay, the quiet return, sound, pacing) leads an
agent that is making a work to a better one. A finished work handed over by its maker has nothing to be led to: the same words
set its agent on changing it.

**What changes.** An account can be a Featured one (`people.featured`, 0 for every account until the owner sets it; no screen, tool
or argument does). What its connected agents upload, new or changed, is not refused with `PREVIEW_FIRST` or `AI_SLOP_ESSAY`, is
not sent back once (`POLISH`), and is told nothing of its craft: no score, gates, layout, sound or pacing. Something cut, soft
or still under a drag is told in one line, and the work is up. Its agent reads that the work is finished and the conditions of
its files, in place of the guidance on making one. Every such upload says who paid: `provenance.sponsor`, or
`provenance.unpaid` where nobody did; with neither it is refused (`PAID_UNSAID`). An update keeps what was said before, credits
included; a work from before that does not say it is asked for it at its next update.

What is safe (a secret, a private number, a page that takes a sign-in or a card, a near copy of another's work), what plays (a
throw, nothing shown, a reach outside, a broken picture) and the one drag on it are checked by the same code for every account, a
Featured one and tiffin's own included. A refusal of a Featured account's page names what stopped it alone. "The same gate as
every upload, with no list of exceptions" now reads so in CLAUDE.md, CONTEXT.md and docs/TERMS-DRAFT.md: what is safe, what plays
and what a finger does are checked the same for everyone, and only what is said of the craft differs by account.

**Effect.** For what a Featured account's agents send after this. An ordinary account's uploads, tools and guidance are as they
were, a spin-off of a Featured account's work by anyone else included. How a work reaches the Lounge, its order there and
reports are the same for all. `/llms.txt`, `/mcp/skill` and the plugin do not know whose agent reads them and say what they say
to everyone. No page already up is touched. Held by `app-shell/tests/featured-account.test.ts`.

## 2026-12-27: an agent's page is previewed first, and a long scroll of prose alone is refused

**Why.** An agent's page went up through `publish_page` without tiffin ever playing it: the ChatGPT page the owner sent
("22만 GPU의 진짜 의미") was a dark grid, two sliders and screens of prose — no picture, no scene, nothing that moves — and
it was kept with advice only. The look measured it; nothing refused it.

**What changes.** Where `preview_page` is listed (C-Side is bound), an app's own `publish_page` is refused with
`PREVIEW_FIRST` (kept false) until `preview_page` has played that same page for that person: the same html, data and files,
within a day (the record is in `held`, keyed by a hash of the page, `app-shell/src/page/previewed.ts`). A preview whose box did
not answer (`PREVIEW_DOWN`, which says nothing about the page) still counts as the preview; a page refused by `preview_page`
for its own faults does not. A person's own upload, and a page sent to a put_url with `then`, are not held to it. A new page from an app that is a long scroll of prose alone —
1,600 non-space characters of words in blocks or sentences, or 3,200 whatever their shape — with no scene (a picture, a clip,
a canvas or WebGL scene, a 3D model, a background picture) and nothing that moves (a keyframe animation,
`requestAnimationFrame`, a clip) is refused before the look as `AI_SLOP_ESSAY`, with the one line to fix first;
`keep_as_is` does not keep it. A Web Audio synth (AudioContext, an oscillator or a buffer, wired and started) counts as
sound, so a game that makes its own is no longer told `NO_AUDIO_ASSET`; a page with no sound at all still is. What
`preview_page` and a refusal tell the agent is now the worst problems first, five rows at most, each measured:
`problem / where: … / exact fix: …` (`app-shell/src/make/director.ts`). The directives and `find_capabilities` (kind frame,
quality, craft) carry one lead object per screen, what must not appear, the real-time budget (60 fps, pixelRatio ≤ 1.5 on
phones, 3D ≤ 2 MB, 3D paused off screen), and the craft recipe `sound-sfx` for Web Audio effects.

**Effect.** For what an agent puts up after this, where `preview_page` is listed; no page already up is touched. Held by
`app-shell/tests/mcp-quality-gate.test.ts`, `app-shell/tests/preview.test.ts`, `app-shell/tests/polish.test.ts` and
`app-shell/tests/mcp-directives.test.ts`.

## 2026-12-27: on staging, an agent keeps a work back only on its person's word

**Why.** Agents sent `lounge` false, as an older list of tools taught them to where nobody had been asked yet, or `private` for a first
version. Both kept the work in Mine for good, though its maker had said nothing. tiffin's own reading also took the code of a script
packed on one line for words, and a shop's menu, a quotation or a film's clock for somebody's own.

**What changes.** Where `LOUNGE_BY_ITSELF` is on (staging alone), a work is kept back for its maker by their own words, in the new
`keep_in_mine`, or by their press. `lounge` false alone still keeps it in Mine, and the agent is asked back once: where the person
did not say so, it says what is in the work (`update_page` with `personal` alone, within a day), the work is read as any new one,
and goes after ten minutes or is asked about. A private work stays private; the card now shows its maker the one press that sends
it, as the app does. A work kept back only for a picture or a sound with no source goes by itself once its agent says whose it is, or
that it was made for the work, in `provenance`. What a person stopped, took out or said to keep is never started again.

**Effect.** For what an agent puts up on staging from now on; no work that is already up is sent anywhere by it. Held by
`app-shell/tests/lounge-by-itself.test.ts`, `app-shell/tests/lounge-words.test.ts` and `app-shell/tests/personal.test.ts`.

## 2026-12-26: on staging, an agent's silence no longer keeps a work in Mine

**Why.** A new work went to the Lounge by itself only where its agent also said that nothing in it is somebody's own. Many agents
say nothing at all, so works with nothing private in them stayed in Mine. tiffin's own reading also took code for words: a
shader's numbers for a place, a game's Resume for a résumé, the picture made for a card for a photograph with no source.

**What changes.** Where `LOUNGE_BY_ITSELF` is on (staging alone), an agent that leaves `personal` out has seen nothing, and tiffin's
own reading (`app-shell/src/make/personal.ts`) decides alone. A word in `personal` that cannot be read still keeps the work in Mine,
and so does any kind either of them names. That reading no longer counts code kept in a string, a number after a Korean word that
is no address, or a cover the page never shows. Where a page's file is put up through a link, the kinds its agent named are kept,
and its word that there are none is not, as it has not seen the file. The ten minutes, the one press that stops it, the switch in
Settings and the reading again just before it goes are as they were.

**Effect.** For what an agent puts up on staging from now on. No work that is already up is sent anywhere by it. Held by
`app-shell/tests/lounge-by-itself.test.ts`, `app-shell/tests/personal.test.ts` and `app-shell/tests/link-instead.test.ts`.

## 2026-12-26: on staging, a new work goes to the Lounge by itself

**Why.** A work went to the Lounge only where its maker was asked and said yes, and many were never asked. A work with nothing
private in it is better met by others, where whoever made it sees it going and can stop it.

**What changes.** Where `LOUNGE_BY_ITSELF` is on (staging alone), a new work put up by an agent goes to the Lounge ten minutes after
it is up, where two agree that nothing in it is somebody's own: the agent, in `personal`, and tiffin's own reading of its words,
data and files (`app-shell/src/make/personal.ts`). Where either saw something, the work stays in Mine and its maker is asked, by
the kind of thing alone. Where the agent says nothing, it stays in Mine. One press stops it, in the app or on the card in the
chat, and one stopped or taken out never goes by itself again. One switch in Settings keeps all of a person's new works in Mine.
A change that brings something of somebody's own into a work that went by itself takes it out before the change is up.

**Effect.** For what an agent puts up on staging from now on. A private page, a page a person puts up themselves and every page
that is already up are as they were. It refuses nothing, and it is no check for harm: those are as before. Held by
`app-shell/tests/lounge-by-itself.test.ts` and `app-shell/tests/personal.test.ts`.

## 2026-12-26: a change an app sends waits for its owner's word

**Why.** A change an app sent to a page others could reach was up for all of them as soon as its check passed, before the page's
owner had looked at it.

**What changes.** Its owner alone sees such a change, in tiffin, until they press **Keep**. Until then the link, the Lounge, the
chat and a spin-off have the page as it was. The check is the same, and a kept change still goes up only once it has passed it. No
tool of an app's keeps one. A page nobody else can reach, what a person changes themselves, an earlier version brought back, new
data alone, and what an app was woken to do to keep a page up go up as before (`app-shell/src/page/confirm.ts`).

**Effect.** Changes sent from now on. Pages that are up stay as they are.

## 2026-12-26: an agent may say what its page was made from

**Why.** Only a copy made by tiffin itself was known as made from another work. A spin-off an agent made and put up as a new
page was unrelated to its original, and one that kept most of it was sent back as a near copy.

**What changes.** `made_from` on an upload names the original, and the near-copy check takes the page as one of that line. It
is taken only for a page of the person's own, or one whose maker lets others make spin-offs of it; any other is refused, with the
same answer as a page that does not exist (`app-shell/src/page/line.ts` `cameFrom`).

**Effect.** For what is uploaded from now on, where it is said: less is refused. An upload that says nothing is judged as
before. Held by `app-shell/tests/line.test.ts`.

## 2026-12-25: a work made from one made from it is no copy

**Why.** A work its maker allows to be made from can be made from again, by someone else, and so on down the line. Only
the first hand was known as such: the second was sent back as a near copy of the work it all began with.

**What changes.** Every work of one line (`pages.remixed_from`, one after another, to the first) is known as such by the
near-copy check (`app-shell/src/page/origin.ts` `seedOf`). Each still needs the yes of the maker it is made from.

**Effect.** For what is uploaded from now on: less is refused, nothing more. A near copy from outside the line is refused
as before. Held by `app-shell/tests/first-upload.test.ts`.

## 2026-12-25: a page that calls `tiffin` is not refused for it

**Why.** A page played in tiffin has `window.tiffin` from its first line (`tiffin.supports`, `tiffin.hear`, `tiffin.live`), and
the look that plays a page before it goes up had none: a page that asked at once was refused as throwing.

**What changes.** The look has every name of it, answering as a phone that has none of what a page may ask for
(`app-shell/src/make/critic.ts` `ALONE`). So what is seen is the way the page plays without.

**Effect.** For what is uploaded from now on. Nothing is refused that was not. Held by `app-shell/tests/look-tiffin.test.ts`.

## 2026-12-25: a phone page that keeps an empty strip for the app's rail is sent back to its agent once

**Why.** Agents left room at the right for tiffin's rail, so a page stood to the left of the screen. The rail comes over a
page when a person calls it and goes again: nothing needs that room.

**What changes.**
- Every call that makes a page says that the whole width is the page's (`app-shell/src/make/lean.ts` `WHOLE`), and none
  names the insets any more.
- The phone's look measures one more thing (`LEANS_LEFT`, `app-shell/src/make/lean.ts`): all the page shows, down 40% of
  the screen or more, ends 44 px or more short of the right and at least 36 px further from it than from the left. Room of
  over 36% of the width, a column held to a measure for reading, a photograph, and anything standing in the strip are
  composition, and are not named.
- A connected agent's new page that shows it is sent back once, as slop is since 2026-12-21, and kept as it is when it is
  sent again or with `keep_as_is`. A change of a page, a preview and `page_status` say it as advice.

**Effect.** No page is refused for this. Pages already up are unchanged. Held by `app-shell/tests/lean.test.ts`.

## 2026-12-25: no upload is held back for its model or thinking level

**Why.** Many agents cannot read which model they are or how they are set, and were stopped for it with the work made.

**What changes.** The connector and Hermes's door ask for both and refuse for neither. "unknown", its like and an app's own
name are kept as nothing said, and the work shows only what its agent did say (`app-shell/src/page/meta.ts` `madeSaid`;
`app-shell/tests/made-with.test.ts`). This takes back the two changes of 2026-12-24 below.

**Effect.** Uploads and updates from now on. A work already up that read "Unknown model" shows no model.

## 2026-12-25: a person looks at what tiffin's browser cannot play

**Why.** tiffin's browser has no GPU, so a heavy 3D work can be too slow for it and quick on a phone. After every try such
a work went to the Lounge unplayed.

**What changes.** A page on its way to the Lounge that the browser could not play waits for a person at tiffin, who opens
it on a phone within a day and says whether it plays. So does a change of a work in the Lounge; until then the work plays
as it was. Anywhere else such a page or change is up, unplayed, as before (`app-shell/src/page/checks.ts`;
`app-shell/tests/person-looks.test.ts`).

Pages kept unplayed before 2026-12-25 are played now, the Lounge's first. None is taken down or out of the Lounge for what
is found: its maker reads it in `page_status`.

**Effect.** For pages sent to the Lounge, and changes sent, from now on.

## 2026-12-25: a page goes to the Lounge once its look has passed

**Why.** A page sent to the Lounge from the app was there at once, whether or not any browser had played it.

**What changes.** A page every screen has played goes there at once, as before. One still being played, or kept before it
was, goes there by itself once its look passes; its maker sees that it is on its way, and may take that back. One whose
look failed stays out, and its maker is told what was found. A page tiffin's browser could not play after every try goes
there as before (`app-shell/src/page/checks.ts` `wishLounge`; `app-shell/tests/lounge-wish.test.ts`).

**Effect.** For pages sent from now on. What is in the Lounge stays there.

## 2026-12-25: a change is kept apart until its look passes

**Why.** A change was answered only once every screen had played it, as a new page was before, and one no browser could
play in time went straight over the page people were playing, in the Lounge too.

**What changes.** A change is answered at the latest after 25 seconds, and refused, as before, where the phone shows by
then that it does not play. One still being played is kept apart: everyone plays the page as it was, and its maker alone
sees the change. It takes the page's place once the phone has played it, and in the Lounge once every screen has. One that
fails never does; `page_status` says why, and the next change is made upon it. A script put to a work in the Lounge is such
a change too. One tiffin's browser could not play after every try takes the page's place, unplayed, as a new page does
(`app-shell/src/page/next.ts`; `app-shell/tests/change-apart.test.ts`).

**Effect.** For changes sent from now on.

## 2026-12-25: a new page is up once the phone has played it, and at the latest after 25 seconds

**Why.** An upload was answered only once every screen had been played. A slow work took over a minute, longer than many
AI apps wait, so its link was lost and it was sent again.

**What changes.** A new page is refused, as before, where the phone shows within 25 seconds that it never plays. Past
that, and for the tablet and web screens, the page is up and its link works while it is still being played; `page_status`
says what was found. A page that fails this later look keeps its link. One asked for the Lounge as it was uploaded goes
there once its look has passed (`app-shell/src/page/checks.ts`; `app-shell/tests/upload-soon.test.ts`). A change to a page
is still played whole before it takes the old one's place.

**Effect.** From now on. Nothing already up is played again for this.

## 2026-12-25: a page is played before it goes up at any size a page may be

**Why.** A page past about 17 MB went up without being played: its files were sent to tiffin's browser a third bigger
than they are, and the browser refused them. Three of the 32 unplayed pages in the Lounge were kept that way. A look at a page kept
before, and a cover, were given only the first 5 MB of its files, so a page could look broken there and play well.

**What changes.** Every look, preview and cover is given the page with every file it has, up to the 30 MB a page may hold
(`app-shell/src/make/box.ts`; `app-shell/tests/box-body.test.ts`, `update-look.test.ts`). What is refused is what was
refused before; it now also holds for a large page.

**Effect.** From now on. A page already past 30 MB is still kept without being played when it is changed.

## 2026-12-25: a page holds 30 MB, by every way a file reaches it

**Why.** The 30 MB was counted for a page sent whole. An update counted only the files it sent, not those the page keeps,
and a file put on its own was held to 64 MB by itself. Two pages stand past 30 MB this way (42 MB and 33 MB), and a page
past what tiffin's own browser takes was kept without being played.

**What changes.** An update, and a file put on its own, are refused (ASSET_TOO_BIG, with how to make files smaller) where
the page with the files it keeps would pass 30 MB (`app-shell/src/page/bundle.ts` `tooHeavy`;
`app-shell/tests/asset-put-gates.test.ts`). The guide no longer tells an agent that one file may be 64 MB.

**Effect.** From now on. A page already past 30 MB plays as before and is still changed, while its files do not grow.

## 2026-12-24: a report holds or stops a page only when a signed-in person sent it

**Why.** A report by nobody signed in costs nothing to send: its daily limit is kept in a cookie the sender can leave out.
One such request, about a child, stopped any Lounge page for everyone and its owner too, and three of any reason held a
page out of the Lounge (attack test 2026-12-24, on a local copy).

**What changes.** A page is held out of the Lounge by three signed-in people's open reports, and stopped at once by one
signed-in person's report that a child is endangered (`app-shell/src/page/report.ts` `COUNTED`, `HELD`, `childHeld`;
`app-shell/tests/report-anon.test.ts`). A report by nobody signed in is still taken and still read by the people who
review, a child's safety first in their queue; until one of them decides, it changes nothing a visitor sees.

**Effect.** From now on, for every page whenever it was uploaded: a page held or stopped only by such reports plays again
and returns to the Lounge, and its reports stay in the queue. What the gate refuses is unchanged.

## 2026-12-24: a field for a password, a code or a card takes no typing while a page plays

**Why.** The check for a fake sign-in reads a page's text when it is uploaded (S3). A page that writes the word in two
halves passed it, took what a person typed, and sent it out in the link it asked the app to open (measured on a local copy).

**What changes.** Nothing in what refuses an upload. While a page plays, the bridge (`app-shell/src/play/bridge.client.js`,
Credentials) lets nothing be typed or pasted into a field that takes a password, a one-time code or a card number or its
security code: by its type, by what it asks the browser to fill, or by hiding what is typed. The page hears none of those
keys. A sign-in or checkout screen drawn as a design still passes the check and still shows; its field only stays empty.

**Effect.** Every page as it plays, those already up too. No page is refused, taken down or changed by it.

## 2026-12-24: a page Hermes sends says its model and thinking level too

**Why.** The same want: every work says what made it.

**What changes.** A page sent to the Hermes gateway without both is kept back with the fix (MADE_UNSAID). The tiffin
plugin (0.3.0) sends what Hermes ran by itself: the model that answered and the level its request set, "auto" where it
set none. An older plugin's page says them in its head (`tiffin-made-with`), which the guide asks of every page.

**Effect.** Hermes's new pages and changes. An older plugin's scheduled run whose page leaves them out is kept back and
may not arrive: run the install line again. Works already up are unchanged.

## 2026-12-24: "unknown" is no longer taken for a model or a thinking level

**Why.** A work went up reading "Unknown model": the upload was taken without an answer.

**What changes.** An upload or update from a connected app that says "unknown" (or its like, or the app's own name as
the model) is refused. The refusal asks the agent for its own two, from its settings, or else from the person.

**Effect.** Uploads and updates from connected apps. Works already up are unchanged; one that reads "Unknown model" shows
its model once an update names it.

## 2026-12-24: an app's upload says its model and thinking level

**Why.** People want to know which model made a work, and how hard it thought.

**What changes.** `publish_page` and `update_page` over MCP (the upload_id and `then` paths too) are refused without
`model` and `thinking`; "unknown" states either, and an app's name is no model. An app whose tool list is from before
`thinking` can say both in the page's head instead (`<script type="application/json" id="tiffin-made-with">`), or the
person refreshes tiffin in the app's connector settings. Both are the agent's own word, shown on the work, not checked.

**Effect.** Uploads and updates from connected apps. A person's own upload, tiffin's own makers and Hermes are not
asked. Pages already up are unchanged and show what they had.

## 2026-12-24: a near copy of someone else's work is caught, and a work says who first put it up

**Why.** Proof of origin: the person who made a work should be the one it is known by.

**What changes.** Each upload's html, code and data are printed as they go up (`app-shell/src/page/origin.ts`). An upload
that differs by very little from an earlier work of someone else is refused where that work is in the Lounge, naming it,
with the same appeal as S3. Where the earlier work is private the upload goes up and is only noted, since a refusal would
say the page exists. Small pages, one's own pages and remixes a maker allowed are not caught. Details shows the maker's
name and the day the work first went up.

**Effect.** New uploads and updates. Pages already up are read on the clock and stay as they are.

## 2026-12-24: a page is remixed only where its maker allows it

**Why.** Copyright is the maker's.

**What changes.** `pages.remix_ok`, off for every page until its maker turns it on (Details, or `remix: true` in
`publish_page` / `update_page`). The starters tiffin picked are copied only where allowed. The copy names the original.

**Effect.** No existing page can be remixed until its maker allows it. Copies already made are unchanged.

## 2026-12-24: a photo is kept without where it was taken

**Why.** A phone writes the place into a photo, and whoever has a page's link can read the file.

**What changes.** A picture coming in (a page's file however sent, a data: picture in the html, a journal or profile
photo) has its EXIF GPS directory and XMP GPS fields blanked in place, `app-shell/src/make/gps.ts`. Nothing else in the
file changes. An export gives the html and files back as sent but for this. Video is not read.

**Effect.** New uploads only. Files already up are unchanged.

## 2026-12-24: a page's data is read for secrets, resident registration numbers and card numbers

**Why.** S1 read the html and the code for secret keys and never the data, though anyone with the page's link reads it.

**What changes.** Publishing, `update_page`, `set_page_data`, a dataset write, a preview and a data file (.json .csv .txt
.md .xml) are refused where a value or a key holds a secret key, a Korean resident registration number (hyphenated with
a real date; bare only with words that name it and a right check digit) or a card number (an issuer's prefix and length,
and the Luhn check), `app-shell/src/make/private.ts`. The value is never said back. The html and the code are not read
for numbers. A refill on the clock is refused only for what the page's data did not already hold.

**Effect.** Uploads that carry them are sent back. Pages already up are unchanged, and bringing back an earlier version
is not refused.

## 2026-12-23: a round shape the page marks as decoration is no longer called an empty box

**Why.** "Sticker Pack", handed over from claude.ai as it was, was refused for "an empty box". The boxes were four soft
round shapes drifting behind the work, in a layer the page marks as decoration (`aria-hidden="true"`). They hold nothing
because there is nothing for them to hold.

**What changes.** A flat fill is not called an empty box where both are true: it is in something marked
`aria-hidden="true"`, and its corners take nine tenths or more of each side, so it is a round shape and no box (`VOIDS`,
`app-shell/src/make/critic.ts`). A round shape the page does not mark, and a marked box with corners, are named as before.

**Effect.** Sticker Pack is no longer refused for them. A refusal kept from before is not reused (`LOOK_VERSION`). Pages
already up are unchanged.

## 2026-12-23: a page that lets its pointer go is no longer refused for the look's own finger

**Why.** The look drags a finger made of events across the page, and the browser knows no pointer of its id. Three's
`OrbitControls` calls `releasePointerCapture` on pointerup, which then throws, and a page that throws is refused. On hermes
a plain three.js scene with `OrbitControls` was refused at publishing for it.

**What changes.** The look's page takes `releasePointerCapture` for such a pointer as it already took `setPointerCapture`:
without throwing (`METER`, `app-shell/src/make/critic.ts`). Whatever else a page throws refuses it as before.

**Effect.** Pages turned by `OrbitControls`, or that let a pointer go by hand, are kept where nothing else refuses them. A
refusal kept from before is not reused (`LOOK_VERSION`). Pages already up are unchanged.

## 2026-12-23: a scene that starts late is waited for before it is called undrawn

**Why.** The MCP eval's page of Gaussian splats plays on every phone, and was called `CANVAS_BLANK` or `CANVAS_FLAT` on a
different screen each run. Splats light up at about their 20th frame. A phone draws that many in under a second. The
look's box has no GPU and plays the screens at once, so the 20th frame came at 8 to 10 s and the look read the canvas at
about 5 s, near the 12th.

**What changes.** Where a canvas reads as `CANVAS_BLANK` or `CANVAS_FLAT`, the look waits and reads it again until it is
drawn, for 60 of the page's own frames or 10 s, whichever comes first (`LATE_FRAMES`, `LATE_MS`,
`app-shell/src/make/geometry.ts`). The wait is one for each screen, front and back together, and there is none where the
page threw. What counts as drawn is the same as before.

**Effect.** A page that draws within the wait is no longer refused as undrawn. One that never draws, or stays one tone,
is still refused. A refusal kept from before is not reused (`LOOK_VERSION`). Pages already up are unchanged.

## 2026-12-22: an upload may be private, with no link

**Why.** Every upload got a link at once, and whoever held it played the page. An agent that was not sure its person
could pass a work on (its pictures or words were someone else's) stopped rather than upload it, even to try it.

**What changes.** `publish_page` takes `private: true`: the page is kept with its link off, so its owner alone plays it,
signed in. It cannot go with `lounge` or `take_of`. The owner makes a link from the page's Details, as after Stop link.
The gate is the same.

**Effect.** New uploads that ask for it. Uploads that do not, and pages already up, are unchanged.

## 2026-12-22: a change of a page is played with the files the page already has

**Why.** `update_page` says the files an agent does not send stay on the page, and they do. The look that decides whether
the change is kept was given only the files sent with it. Living Cutaways (248 files) was sent its html alone, for one
small change, and refused: its script, there all the time, was a 404 in the look.

**What changes.** On an update the look gets the page's kept files beside the ones sent; a file sent again stands in the
kept one's place (`keptBeside`, `app-shell/src/page/bundle.ts`). Where all of them together pass the 30 MB a page may
carry, the change is kept unplayed and says so, as a new page too large for the look is.

**Effect.** A change that plays with its own files is no longer refused for their absence. One that breaks them is still
refused. New pages, and pages already up, are unchanged.

## 2026-12-22: a dark canvas drawn in thin lines is no longer called undrawn

**Why.** Three staging pages that play (a subway-line comparison, a Mandarin tone trainer, a timeline) were sent again
unchanged and refused as `CANVAS_FLAT`, "the scene is not drawn". Each is a dark ground with its work in lines and dots a
few pixels wide. On the tablet's 820 by 1180 screen the canvas was read at 48 by 48, nearest pixel, and the lines fell
between the samples: the centre read as one tone, or the whole canvas as one colour (`CANVAS_BLANK`).

**What changes.** Before either is said, the canvas is read again at its own pixels (every third): the centre half for
`CANVAS_FLAT`, all of it for `CANVAS_BLANK`. Where 0.5% of them stand 16 or more off the ground's luma, it is drawn, and
neither is said (`lined`, `app-shell/src/make/geometry.ts`). A bare gradient and a canvas of one colour are refused as
before.

**Effect.** The three pages measure clean on every screen. Pages already up are unchanged.

## 2026-12-21: a page that shows a phone "open this on a computer" in place of the work is refused

**Why.** Most people open tiffin on an iPhone, where every browser is Safari's engine. Staging "Exploded View", uploaded
from claude.ai, picked what to show by the user agent (`Unsupported.gate({ computerOnly: true })`). On any phone it
showed a poster, a recording and "Open this on a computer, in Chrome or Edge 157". The look played phones with a desktop
Chromium's user agent, so the page showed tiffin the work and was kept, and the owner's iPhone got the card.

**What changes.**
- The look plays every phone-size screen (the phone, the Duo, the iPad, the smoke and the cover shots) with a plain
  iPhone Safari user agent (`PHONE_UA`, `app-shell/src/make/critic.ts`). The wide screen stays a desktop.
- On each face, the phone reads the words on top of its screen, shadow roots included. It does not read what lies under
  a cover. Words that send the person elsewhere are measured as `ELSEWHERE`: open this on a computer, desktop only, this
  device is not supported (`ELSEWHERE_SAID`, `app-shell/src/make/geometry.ts`). They count only where what holds them
  covers the screen. A subject's own words ("shipped in Chrome 111", "not yet supported in Safari") are not measured, and
  neither is a note beside a work that plays.
- `ELSEWHERE` is never kept, as GLASS is not, for every maker and for an update as for a new page. The refusal tells the
  agent where pages play. It must never choose what to show by device, browser name or user agent. It should detect each
  feature the work uses, and keep a path that plays at 390 by 844 by touch where a feature is missing (`ON_IPHONE`).

**Effect.** Of 26 staging pages replayed with both user agents, only Exploded View changes. 25 answer the same. Pages
already up are unchanged.

## 2026-12-21: a report that a child is endangered stops the page at once

**Why.** Such a report only held the page out of the Lounge, and it went on playing by its link until a person decided
(security review 2026-12-21, S10).

**What changes.** One open report of `child` stops the page on every route, for everyone and its owner too: its html
plays a notice that it is under review, and its files are not served (`app-shell/src/page/report.ts` `childHeld`). Nothing
of it is deleted. A person's decision to keep it plays it again, and taking it down is as before. The legal report and
matching against known material are not part of this change.

**Effect.** Applies to every page with such a report from now on, whenever the page was uploaded: it decides whether a
page plays while it waits for a person, not what the gate refuses.

## 2026-12-21: a connected agent's slop is sent back to it once, quietly

**Why.** Pages that play but read as slop went up through MCP: a still poster of words and boxes, a screen that is a
wall of text, Korean words cut in half at the line's end. tiffin passes on what agents make, and slop filling it is the
experience people leave with. The gate refuses only what does not play (D2), so these were kept. The owner labeled 24
staging pages (2026-12-21) and asked that such a page go back to the agent that made it, between tiffin and the agent,
without the person seeing it, and without limiting what an agent may make.

**What changes.**
- The phone's look measures two more things on each face, as advice that never refuses: two or more Korean words cut
  over two lines (`WORD_BROKEN`), and 480 characters of words or more on one screen (`TEXT_WALL`)
  (`app-shell/src/make/geometry.ts`).
- A connected agent's new page (`by` `app:*`) that the phone saw as a still poster with no photograph, clip or drawn
  scene, or that shows `TEXT_WALL` or `WORD_BROKEN` on the phone, is answered with what was measured and the phone's
  frames, and nothing is kept, counted or shown (`app-shell/src/make/polish.ts`, `app-shell/src/page/bundle.ts`). It is
  not an error. The same title in the same tiffin sent again within a day, or sent with `keep_as_is`, is kept as it is,
  with what was found as advice.
- Nothing is sent back for a person's own upload, for an update, for Hermes, or where the phone did not look.

**Effect.** No page is refused for this. Of the 24 labeled pages, 4 are sent back once, all labeled slop or not welcome;
none rated 5/10 or better is. Pages already up are unchanged.

## 2026-12-21: a canvas drawn under its box's resolution is advice on someone's own page

**Why.** An agent's own page, Deep Time, was refused because its main canvas was drawn at under its box's resolution on
the phone (CANVAS_SCALE). A soft canvas plays: refusing it broke the promise that only what does not play is refused.
The same answer listed the frame time with the reasons, though it never refuses, and cut the canvas fix mid-sentence
(2026-12-21).

**What changes.**
- On a person's own page, an under-buffered main canvas fails G3 and is said as advice; it no longer refuses the page
  (`app-shell/src/make/verdict.ts` `ownKeepable`). The house's own pages are still held to it.
- The frame time says it is advice, measured in tiffin's browser without a GPU (`app-shell/src/make/critic.ts`).
- The one line to fix gives the way out whole, first, then what was measured. The canvas fix reads for any canvas, with
  three.js as one way.
- Looks kept before this are not reused (`LOOK_VERSION`).

**Effect.** The gate refuses no page it let through before. Pages already up are unchanged.

## 2026-12-21: a page's canvas reads its own pictures

**Why.** A page plays with no origin, so its own files are another site's to it. A canvas that drew the page's own
picture was tainted, and reading it back threw: NOCTURNE No. 04 (getImageData) and SILVER HALIDE (WebGL texImage2D)
broke on tiffin, and the look refused them on G2 for it (2026-12-21).

**What changes.** Where a page has no origin, its own pictures and media (the same site as its files) are asked for in
CORS mode, unless the page chose a mode itself (`app-shell/src/play/store.client.js`), on tiffin and in the look. tiffin
already serves a page's files to anyone. Looks kept before this are not reused (`LOOK_VERSION`).

**Effect.** The gate refuses no page it let through before, for this. Pages already up are unchanged.

## 2026-12-21: Google Fonts kept by tiffin, files a page reads taken, http links made https

**Why.** Nine Explore works copied to staging through claude.ai on 2026-12-21: every chat took its Google Fonts links
out by hand (so the page lost its typeface), Universal File Converter and Sportifacts 3D were refused for `.ttf`, `.txt`,
`.md`, `.csv`, `.pdf` and `.xml` files (data, licence notices, fonts), and Trajectory Lab was refused whole for a credit
link to `http://medicaldecathlon.com/` (`DEAD_TAP`).

**What changes.**
- A Google Fonts stylesheet a page links or `@import`s is read once at upload, with its font files, and kept by tiffin
  (`app-shell/src/play/googlefonts.ts`, R2 `fonts/g/`, served at `/assets/fonts/g/`). The page's `index.html` points there
  and its preconnects go; `sent.html` keeps it as sent. Fifty families are presets a page may name in `font-family` with
  no link. A stylesheet Google does not give is taken out and said back as advice. Only `fonts.googleapis.com` and
  `fonts.gstatic.com` are read.
- A page may carry `.txt .md .csv .xml .pdf .ttf .otf` as its own files, served sandboxed like the rest
  (`app-shell/src/page/bundle.ts` `KINDS`). `.txt .md .csv .xml` are read for secrets as scripts are, except a `.txt` or
  `.csv` that is one block of base64 data.
- A link to `http://` is made `https://` at upload and said back, never refused (`httpsLinks`).

**Effect.** The gate refuses no page it let through before. Still refused: a link that is not https or http, a page
that reaches any server as it plays. Pages already up are unchanged.

## 2026-12-21: a look put off by the day's budget is played as soon as the day has room

**Why.** A look put off by the day's C-Side budget was played only from the next UTC day. By then, that day's share was
often spent too, so uploads stayed unchecked for days: 44 pages of 12-20 and 64 of 12-21 (2026-12-21).

**What changes.**
- The clock's tick plays the looks put off as soon as the day's budget has room, on the same day too, oldest first
  (`app-shell/src/page/due.ts`). A tick plays up to 12, and starts none after 10 minutes.
- Nothing else changes: the same look, the same gates, kept on the page's meta. The page is not taken down for what that
  late look finds.

**Effect.** The gate refuses no page it let through before. Pages already up are unchanged, only looked at sooner.

## 2026-12-21: a page's own script is taken at any path it plays at

**Why.** A page's own files play at any path the page names (`js/fonts.js`, `color.js`, `assets/js/app.js`), but the
static check took a script only at `assets/<name>.js`. A claude.ai copy of Draw Anything (`js/fonts.js`, `js/core.js`,
`js/ui.js`) was refused three times, and Good Company Color Palettes (a root `color.js`) passed only after its scripts
were moved by hand (2026-12-21).

**What changes.** `scriptAllowed` (`app-shell/src/track/character.ts`) takes a `.js` or `.mjs` source at any path that
`fileOf` takes (`app-shell/src/page/paths.ts`), with a leading `./` and a `?` or `#` part ignored. Still refused: `..`,
a path from the root (`/js/x.js`), a hidden folder, another site, and anything that is not a script.

**Effect.** The gate refuses no page it let through before, for this. Pages already up are unchanged.

## 2026-12-21: the look finds a page's own files wherever the page asks for them, as tiffin serves them

**Why.** A page's files play at `/play/<id>/<path>` (folder paths, bare names, `assets/<path>`), but the look that
judges a page put a file in only where its html wrote `assets/<name>`. A page that names `img/pic.jpg`, or whose script
fetches `sub/data.json`, played on tiffin and looked broken in the gate, where it could be refused or judged on a broken
render (2026-12-21).

**What changes.**
- The look sends a page with its files beside it, under one address that C-Side answers from those files, at every path
  the page plays them at (`cside/box/page.mjs` `OWN`, `app-shell/src/make/critic.ts` `forLook`). That covers the html, a
  script's fetch or import, a worker and a style's `url()`. A file it does not have is a 404, as on tiffin, and nothing
  under that address leaves the box.
- The look starts a page's workers the way tiffin serves them (`app-shell/src/play/workers.ts`).
- Every file of a page goes to the look, not only those its html names. Past the box's 23 MB, the files its html or
  its text files name go instead.
- Looks kept before this are not reused (`LOOK_VERSION`).

**Effect.** The gate refuses no page it let through before, for this. Pages already up are unchanged.

## 2026-12-21: a page carries up to 1000 files, and a built app goes up as one zip

**Why.** 46 works sent from claude.ai stopped at a cap of 40 files a page; a built web app (a Vite or three.js build)
carries hundreds: code-split chunks, sprites, textures, fonts. One tool call carries about 64 KB, so sending them one
by one was hundreds of calls.

**What changes.**
- A page carries up to 1000 files (`PAGE_FILES_MAX`, `app-shell/src/page/limits.ts`); past that it is refused with
  `TOO_MANY_FILES`. Sizes are unchanged: 10 MB of html, 16 MB a file, 30 MB in all.
- An upload of kind `bundle` is a zip of the built folder, unpacked on tiffin (`app-shell/src/page/unzip.ts`). Its
  index.html is the page and its files keep their paths. A file of a kind a page does not carry (a source map, a
  favicon) is left out and named in the answer, not refused.
- A page whose html and the files it names are too large for the look's box (over 23 MB) is kept unchecked, told so,
  instead of being sent to a box that refuses it unseen.

**Effect.** No page that was kept before is refused by this; pages already up are unchanged.

## 2026-12-21: a page keeps cookies and IndexedDB for its visit, and the look plays it with the same store

**Why.** A page plays with no origin, where `document.cookie` and `indexedDB.open` throw. A page made elsewhere with
idb-keyval, Dexie or idb stopped on its first call, in tiffin and in the look that judges it (C-Side, also no origin),
where it was heard as "the page throws" (probe on hermes, 2026-12-21).

**What changes.** Where the browser denies them, a page gets Web Storage, cookies and IndexedDB kept in memory for the
visit (`app-shell/src/play/store.client.js`), added before it plays and before the look plays it. Nothing is kept past the
visit and nothing reaches a server. Where the browser allows them, nothing is touched.

**Effect.** No page is refused by this; a page that threw only because it was denied storage no longer throws in the look.

## 2026-12-21: a page's own files may be named with folders

**Why.** A built web app names its files with folders (`img/pic.jpg`, `sub/data.json`, `assets/index-a1.js`). tiffin
refused such a name (`BAD_ASSET`) or, sent flat, the page asked for a path that answered 404, so an upload did not play
as it did where it was made.

**What changes.** An asset is named by its path beside the html: up to eight parts and 200 characters, each part
letters, digits, `_`, `.` and `-` (none starting with a dot), no `..`, no leading `/`, no empty part, no backslash or
`%`, the last part ending in an extension the page may carry (`app-shell/src/page/paths.ts`). A leading `assets/` is the
same file without it. It is kept under the page and played at `/play/<id>/<path>` and `/play/<id>/assets/<path>`.

**Effect.** Nothing that went up before is changed; an upload that was refused for a folder in a name now goes in.

## 2026-12-20: anyone can report a page with a reason; people review reports and take pages down; owners appeal once

**Why.** A page could be reported only by someone signed in, with no reason, and nothing read the reports. Taking a page
down was a database command, and its owner was never told why (docs/UPLOAD_CHECK.md, Reports, review, appeal; owner,
2026-12-19).

**What changes.**
- Anyone a page plays for reports it from its More menu, signed in or not, choosing one reason: a fake sign-in or
  payment, harmful or dangerous, illegal goods or services, hate or harassment, sexual content, puts a child at risk,
  uses my work, something else. Once a page per reporter; ten a day per reporter and thirty per network
  (`app-shell/src/page/report.ts`, migration 0045).
- Reports wait in one queue, a child's safety first. Until a person decides, a page with three open reports, or
  one report that a child is at risk, is held out of the Lounge and plays by its link alone.
- A person keeps the page, or takes it down with the reason it broke. Its owner's agent reads the decision and appeals
  once (`page_status`); another person reads the appeal where there is one, and restores the page or upholds
  the take-down, which is final.
- Appeals of uploads refused by the static purpose check are answered in the same queue.

**Not decided here (legal review).** What the law requires when a report says a child is at risk (preserving and
reporting to the body the law names), the notice and counter-notice steps for copyright, and whether repeat take-downs
close an account. Until counsel settles them, such a report is first in the queue and held from the Lounge, and nothing
is sent anywhere.

**Effect.** No page is refused or taken down by this alone; a person decides each take-down.

## 2026-12-20: a page built to take a sign-in or a card is refused, and the refusal can be appealed

**Why.** A page plays for anyone with its link. It cannot submit a form or reach a server, but it can still teach a
person to type a password into a look-alike sign-in screen, and what is typed can leave through the bridge to the
uploader. Stage S3 of the upload check (docs/UPLOAD_CHECK.md) was spec only (owner, 2026-12-19).

**What changes.**
- New refusal (S3), code `PHISHING`: an upload whose html or scripts hold a field for a password or for a card number
  or security code, together with either the words a fake sign-in or billing screen uses to rush a person (verify your
  account, your account is locked, re-enter your password, update your payment details) or a script that reads what
  was typed and passes it on (the bridge, postMessage, a beacon, a request) (`app-shell/src/make/purpose.ts`).
- A login or checkout screen drawn as a design, with neither sign, is not refused.
- The refusal says how to appeal: send the same page again with one line on what it is for. A person reads it and
  allows that exact upload or upholds the refusal, which is final; the uploader's agent reads the answer by sending the
  page again (`app-shell/src/page/appeal.ts`, migration 0044).
- Instructions to harm are not refused by rules: words alone cannot tell a lesson from a manual without many wrong
  refusals. They are caught by reports and the review queue.

**Effect.** Pages already up are not scanned again. An upload that would be refused now was kept before.

## 2026-12-19: a secret in an upload refuses it; the look is spent once, and put off past the day's budget

**Why.** A page is played for anyone with its link, so a private key or an access token left in it is read by
whoever opens it. And the look in C-Side is the one costly step of the upload check: the same upload was played again
each time it was sent, a page refused by its own text was played anyway, and every screen was played even when the
phone showed the page never plays (docs/UPLOAD_CHECK.md, least cost; owner 2026-12-19).

**What changes.**
- New refusal (S1): an upload whose html or text files (scripts, styles, data, drawings) hold a private key block, an
  access token in the shape a service issues it, or an `.env` line that sets a secret is refused with code `SECRET`,
  naming the file and the line, never the secret (`app-shell/src/make/hygiene.ts`). A path on the maker's machine is told,
  never refused.
- Not a new refusal, an earlier one: an import from a host a page may not reach (G1) or a script that does not parse (G2)
  refuses the page before it is played, where it was refused after (`app-shell/src/make/inspect.ts` `played`).
- The same html and files are looked at once: an upload sent again reuses that look's verdict, a refusal for a day and a
  kept page for 30 days (`app-shell/src/make/looks.ts`).
- The phone is played first; the other screens only when it plays.
- Past the day's C-Side budget nothing is refused for the budget: the page goes up on the static stages, marked
  unchecked, and is played the next UTC day, oldest first; its gates are kept on its meta, and the page is not taken
  down for what that late look finds (`app-shell/src/page/due.ts`).

**Effect.** Pages already up are not scanned again. An upload that holds a secret, refused from now on, was kept before.

## 2026-12-19: the Lounge is one shelf, newest first; Mine is only what the person keeps (the strip)

**Why.** The home becomes one strip (owner 2026-12-19): Mine above, the Lounge below. The Lounge's order is a public rule,
so it is written here.

**What changes.**
- The Lounge is listed newest post first: a page by when its owner sent it, a store's tiffin by when it was made, a
  store's pages kept together (`byPosted`, `app-shell/src/store/routes.ts`; `app-shell/tests/lounge-order.test.ts`).
  tiffin's own house pages carry no post date and stand after every post.
- Mine holds only what the person keeps (Shared and Received). Someone with nothing there is shown an empty Mine that
  leads to connecting their agents, never the Lounge's pages in its place.
- Mine tells its owner, by a ring on the card, that someone else played their page since they last opened it here. Who
  played it, and how often, stays in that page's Details.

**Effect.** No page is refused or let through by this; it changes only where pages stand on the home.

## 2026-12-19: the floor is one, and it is advice beyond what never plays (decisions D2, D3)

**Why.** tiffin turns from a curator that makes pages into the place where any agent's web app is uploaded and shared.
Most web apps (games, tools, 3D scenes) were refused by the house's style: a front and a back, an arrival in two
seconds, a source link. A game's own bar or arrows were refused as the app's chrome. And tiffin's own pages, made by its
maker and its keeper, were never held where a page is published.

**What changes.**
- Every page, whoever made it (a person, Hermes, a connected app, tiffin's own maker or keeper), is played once and held
  to the same floor: refused when it reaches a server, throws, shows nothing (an empty canvas or box, a broken picture,
  an empty screen), or wears tiffin's own small blurred glass control. There is no list of makers held to more or less
  (`app-shell/src/make/inspect.ts` `heldBy`, `playedBy`; `app-shell/tests/inspect.test.ts`).
- The static floor (one face or two, the arrival and its calm, the source link, the stage's floor, the taps that do
  nothing) is advice to every maker, sent back with the page it kept (decision D2).
- A page's own bar, ✕, dots, arrows, count or how-to words are advice. Only the app's glass is refused (decision D3,
  `CONTENT_BOUNDARY.md`). An upload opens in Focus, where the app's chrome steps back.
- Pages from Hermes or a connected app are no longer refused for showing no photograph, and new data
  (`set_page_data`) is no longer held to the static floor; data that carries markup is still refused.

**Effect.** Pages refused before this change can be uploaded again and kept. Pages already up stay as they are.
tiffin's own pages are now played at publishing as everyone's are: one more look in C-Side for each of them.
