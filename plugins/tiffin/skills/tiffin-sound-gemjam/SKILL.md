---
name: tiffin-sound-gemjam
description: Make a playable instrument, a loop, a beat, a piano roll or a rhythm game inside one html page for tiffin, with sound synthesised in the page and nothing downloaded. Use when a page should be played, keep time with sound, show notes, or grade what someone played.
---

# Sound made in the page

After the GemJam skills of Google Creative Lab (Apache-2.0): its rules, with the code written again for one html file.
The code is on the tiffin MCP server and is newer than this file. Read `find_capabilities` with kind `frame` for what a
page must do, then ask `find_capabilities` with kind `craft` and about set to an id below.

| For | Recipe |
|---|---|
| play, pause, tempo, a loop, voices | `sound-transport` |
| chords, keys, note names, checking a clip | `sound-theory` |
| seeing the notes, taking hold of time | `piano-roll` |
| fingers, computer keys, a MIDI keyboard | `piano-keys` |
| how near someone came | `take-grading` |
| hearing the harmony of a recording | `audio-chroma` |
| written notation | `sheet-music` |

What makes them work together:

- **One clock.** The audio clock leads. Notes are placed a little ahead on it; the picture reads the beat from it on each
  frame. A timer never decides when a note sounds.
- **Beats, not seconds.** A clip is notes in beats, so the tempo can change while it plays.
- **The first sound comes from a tap,** in the handler itself. Before one, a phone is silent and says nothing.
- **One transport a page.** It stops when the page is held or hidden.
- **You write the notes.** Compose the clip yourself and check it with `clipFaults` before it goes in the page. No key and
  no other model is needed.
- **A finger is wide.** Fewer, larger keys play better than a whole keyboard, and a sliding finger plays each key it
  crosses.

Recorded sound is another matter: `find_capabilities` with kind `sound` says where it comes from and what credit it asks.
The source's own samples and typeface have licences of their own and are not part of this.

Play it before it goes up (the see-it-play skill), then listen to it on a phone: a picture cannot tell you how it sounds.
