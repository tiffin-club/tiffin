---
name: tiffin-upload
description: >-
  Uploads finished web apps (an html page, a built folder, zip bundles or an upload_manifest.json) to the person's
  tiffin and gives back their links. Works in a remote agent whose session lists no tiffin tools. Use when the person
  says "put this on tiffin", "upload to tiffin", or hands over a batch of bundles for it. Don't use to deploy a site.
---

# Upload to tiffin

The tiffin server says what holds today, in its tools' own descriptions and in `find_capabilities`. It is newer than this
file: where the two differ, the server is right.

`scripts/tiffin.py` beside this file speaks to that server over HTTPS. Run it with `python3`; `--help` lists its commands.
Bytes go from disk to tiffin through it. Never retype a file into a tool call.

## Which way

- **The session lists tiffin's tools** (`publish_page`, `start_page_upload`): use them. For a batch, run
  `batch FOLDER --calls`, make each `start_page_upload` call it prints, and `send FILE 'PUT_URL'` with the put_url each
  one answers. No pairing is needed.
- **It lists none** (a remote agent): the script is the way. Start with `status`.
  - `reached: no`: this machine's network does not let tiffin through. Tell the person, and stop. Do not look for a way
    round it.
  - `connected: no`: ask the person for a pairing line (tiffin, Profile, AI apps, Paste to any agent). It works once and
    for five minutes, so have the bundles ready and checked first. Then `pair CODE`. The connection is kept for later
    conversations where the machine keeps `~/.gemini`, which `kept from before` in `status` shows.
  - Then `tools` and `call` reach every tool this connection may use.

## Before a page is made

`call find_capabilities '{"about": "...", "kind": "frame"}'` says what a page is held to.

## The batch

One folder on disk holds the zips, each with index.html at its top, and `upload_manifest.json`. A batch kept in Drive is
downloaded into one folder first, each file as it is.

```json
{
  "target": "https://staging.tiffin.club",
  "provenance": { "model": "your model and version", "thinking": "medium", "disclosure": "optional" },
  "pages": [
    { "slug": "tide", "bundle": "tide.zip", "subject": "Busan tides", "title": "Tides at Busan", "subtitle": "optional", "tags": ["sea"] }
  ]
}
```

`model` and `thinking` are your own, read from your settings and never guessed. With no `subject`, a page goes into a tiffin
named by the start of its title. `tiffin` takes the id of one they keep.

1. `batch FOLDER` checks it and sends nothing.
2. `batch FOLDER --preview DIR` plays each on tiffin's phone and publishes nothing. Look at the frames, and fix what falls
   short.
3. `batch FOLDER --publish` puts each up, once the person asked for it to go up. A published page has a link that plays for
   whoever holds it; `--private` gives it none.
4. Give the person each link. One sent back comes with what the phone saw: change that, zip it again, and run the same
   command. The same files sent twice make no second page.

`still being checked` is not up yet: run the same command again. Each page can take two or three minutes to be played. If a command may not run that long, run it in the background with
its output in a file.

## Keep

- The Lounge is public. Send a page there only on the person's own yes to it.
- The connection's file, a pairing code and a put_url are keys: never in a page, a manifest, a repository, Drive or the chat.
