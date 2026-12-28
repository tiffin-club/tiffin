---
name: tiffin-sound-gemjam
description: Make music inside a tiffin page on recorded instruments - a piece played from its score, an instrument for the fingers, a loop, a piano roll or a rhythm game. Use when a page should play music or be played, keep time with sound, show notes, or grade what someone played.
---

# Music in the page

After the GemJam skills of Google Creative Lab (Apache-2.0): its rules, with the code written again for one html file,
on recorded instruments the page carries as its own files. A concert grand is ready to use, in the public domain.
The code is on the tiffin MCP server and is newer than this file. Read `find_capabilities` with kind `frame` for what a
page must do, then ask `find_capabilities` with kind `craft` and about set to an id below.

| For | Recipe |
|---|---|
| a real instrument from a few of its notes, and the room it is in | `sound-instrument` |
| play, pause, tempo, a loop | `sound-transport` |
| a score played as a hand plays it: loud and soft, breath, a pedal | `sound-phrasing` |
| chords that lead into one another, keys, note names, checking a clip | `sound-theory` |
| seeing the notes, taking hold of time | `piano-roll` |
| fingers, computer keys, a MIDI keyboard | `piano-keys` |
| how near someone came | `take-grading` |
| hearing the harmony of a recording | `audio-chroma` |
| no audio file: a button, a landing, a move, a success, night, in Web Audio from the first tap | `sound-sfx` |
| written notation | `sheet-music` |

What makes them work together:

- **One clock.** The audio clock leads. Notes are placed a little ahead on it; the picture reads the beat from it on each
  frame. A timer never decides when a note sounds.
- **Beats, not seconds.** A clip is notes in beats, so the tempo can change while it plays.
- **The first sound comes from a tap,** in the handler itself. Before one, a phone is silent and says nothing.
- **One transport a page.** It stops when the page is held or hidden.
- **A game or an interaction with no audio file still sounds:** `sound-sfx` plays a Web Audio synth in code from the first tap
  (20 ms of filtered noise for a button; a 120→50 Hz tone in 150 ms plus a click for a landing). Sound is ON from the first
  tap; no sound-on button.
- **The music is the page.** `find_capabilities` with kind `sound` says where scores in the public domain are, with their
  notes as a file, and where instruments are recorded note by note. A piece of your own is as welcome: a line that goes
  somewhere, a left hand that moves, silence. Check it with `clipFaults`.
- **Render it and look before you send it.** An OfflineAudioContext plays the whole piece in a moment: its loudness from
  bar to bar, its peak and its spectrum show what a picture of the page cannot.
- **A finger is wide.** Fewer, larger keys play better than a whole keyboard, and a sliding finger plays each key it
  crosses.

The source's own samples and typeface have licences of their own and are not part of this.

Play it before it goes up (the see-it-play skill), then listen to it on a phone: a picture cannot tell you how it sounds.
