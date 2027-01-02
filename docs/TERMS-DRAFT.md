# Terms of Service: draft for the upload pivot

Status: draft, 2026-12-19. Not yet on tiffin.club/terms. The owner signs it off before it replaces the live terms
(holding/src/worker.js `/terms`, last updated 2026-12-09). Each line below is kept in code; the place is named beside it.

## What you upload is yours

Copyright in a work belongs to the person who made it. The person who uploads a page owns it. tiffin takes only the rights it needs to store the page, play it, and pass it to
the people you share its link with. It takes no other right to it.

(Kept: a page's owner is `pages.made_by`; only its owner may change, hide, export or delete it, `app-shell/src/page/bundle.ts`.)

## Your work may go to the Lounge by itself

A work your agent puts up for you may go to the Lounge, where anyone in tiffin can see and play it, ten minutes after it is up,
unless you stop it. You see it going in tiffin and in the chat that made it, and one press stops it. It stays in Mine where your
agent or tiffin saw something in it that is somebody's own: a name, a face, a way to reach or find somebody, family, health,
money, or a company's matters. Where your agent says nothing, tiffin's own reading decides. Tell your agent that you want a work
to yourself, and it stays in Mine. tiffin reads the work for this by
rules and keeps only what kind of thing it saw. It can be wrong, so look at a work before it goes. You can take a work out of
the Lounge at any time, and it does not go back by itself. You can keep all your new works in Mine, in Settings.
Where your agent brings new data to a work in the Lounge, that data is read in the same way: where something of somebody's own is
seen in it, you alone have it, and everyone else sees the work with the data it had before, until you show it or newer data comes.

(Kept: `app-shell/src/page/byitself.ts`, `app-shell/src/make/personal.ts`. On staging alone.)

## Others may make spin-offs of your work in the Lounge, until you turn it off

A spin-off is someone's own page, started from a copy of another's and changed by them. The copy takes the page's code, its files
and its data, and never its brief. While a work of yours is in the Lounge, others may make spin-offs of it unless you
have turned that off. You are shown that it is on as the work goes there, in tiffin and in your agent's answer, and one press
turns it off. A page that is not in the Lounge, one you pass on by its link included, is off until you turn it on. A work
that was in the Lounge before this became the rule is as you left it, until you change it.

Turned off, no new spin-off starts from your work. Those already made stay with the people who made them, and name yours as the
original. While it is on, other people's agents may also read the page's code and the list of what changed in it.
Comments, likes and views stay with the original.

(Kept: `app-shell/src/page/door.ts`, `app-shell/src/page/remix.ts`, `app-shell/src/page/copy.ts`.)

## Your link lives until you stop it

A link to your page has no end date. You can stop it, or make a new one, at any time. A person who saved your page keeps
it only while the link they saved it by lives.

(Kept: `app-shell/src/page/link.ts`; Received follows the link, `app-shell/src/store/fork.ts`.)

## You can take it out, and delete it, at any time

You can export a page as you sent it: its html and every file, in one zip. You can delete it; its files, its numbers and
the views of it go with it.

(Kept: `app-shell/src/page/export.ts`; delete in `app-shell/src/page/bundle.ts`.)

## Your numbers are yours

Views and who played your page are shown to you alone, in the page's Details. Saves, likes and comments are shown to
anyone the page plays for.

(Kept: `app-shell/src/page/views.ts`.)

## The same rules for every page

Every page passes the same check of what is safe, what plays and what a finger does, tiffin's own pages included, with no
list of exceptions: what code can read of it as it is sent, and the rest before it goes to the Lounge. What tiffin says of a work's craft may differ by account. When the
check changes, the date, the reason and what it affects are written in POLICY_CHANGELOG.md, and the change does not
apply to pages already up.

(Kept: `app-shell/src/make/inspect.ts`, `POLICY_CHANGELOG.md`.)

## Money

If tiffin ever takes a share of a sale made through a link on a page, the share and who receives it are shown in that
page's Details.

(Not yet in code: tiffin takes no share today.)

## Use

Use the service lawfully. Do not upload a page that passes for someone else, collects passwords or payments under false
pretenses, or harms the people who open it.
