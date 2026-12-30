---
name: make-page
description: Put a web app the person made with you on tiffin with the tiffin MCP server's publish_page tool, keep it current with set_page_data, and change it in place with update_page. Use when the person says "put this on tiffin", asks to upload or share something you built as html (a game, a tool, a story, a 3D scene), or when a page of theirs should show something new.
---

# Put a page on tiffin

The tiffin MCP server says what holds today, in its tools' own descriptions and in `find_capabilities`. It is newer than
this file: where the two differ, the server is right. This file is only the way through.

The page is yours to make. Ask what the best work you can do today would be, and make that, with whatever you judge best
now. tiffin holds the frame around it, and `find_capabilities` with kind `frame` says that frame: what a page must do to
play, its shape in the card, how people read it, what it can ask of the app, and what is safe.

1. Call `find_capabilities` with what the page is about, once with kind `frame` and once without a kind: where the
   subject can be read, live data, real pictures, and what a page can load.
2. Gather the real material, then make the page. Nothing made up: what cannot be read now is left out. For how it looks,
   ask `find_capabilities` with kind `glossary` and about `art direction`: what leads and what stays quiet, and how light
   and shape show a hand where to go with no arrow or label.
3. See it play before it goes up (the see-it-play skill), and make it again until it is what you meant.
4. Send it with `publish_page`; its description says how files, a built app and a large upload go. A subject the person
   already keeps goes into its own tiffin: `my_tiffins` finds it, and `tiffin_pages` shows where it left off.
5. Give the person the link it returns, in one line. A page that comes back instead comes with what a phone saw: look at
   it, decide what it needs, and send it again.
6. Later, `set_page_data` changes what a page shows, and `update_page` changes the page itself. Where others
   can reach it, the person alone sees the change until they press Keep, on its card
   or in tiffin: tell them it is there to look at.
   A page of theirs you do not have the html of is read first with `get_page_source`.

No key, token or password goes into a page, its data or an address.
