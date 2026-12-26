---
name: tiffin-vfx-motion
description: Give a tiffin page movement and effects that mean something - a touch that lands as a blast, a bolt or a hit, mist, a drawn 3D look with ink lines, website effects done by finger, springs and timing. Use when the person names an effect or a look, or when a working page should feel right.
---

# Effects and movement

The code and the names are on the tiffin MCP server, newer than this file. Read `find_capabilities` with kind `frame` for
what a page must do, then ask `find_capabilities` with kind `craft` and about set to an id below.

| For | Recipe |
|---|---|
| a blast, a bolt, a hit, mist | `vfx-layers` |
| an effect made for a mouse or a long scroll, by finger | `touch-effects` |
| a control of the page's own in glass that bends the picture under it | `liquid-glass` |
| a 3D scene that reads as drawn: two tones and an ink line | `cel-ink` |
| timing, curves, springs, moving a thing to its new place | `motion-steps` |
| what the name of a look means, and when it reads as generated | `looks` |
| one large 3D effect as the subject | `vfx-export` |

## Three steps

1. **Find.** List what changes on the screen. Keep a movement that answers a touch, shows where something came from or
   went, or says a state. Leave the rest still. What someone does over and over does not move.
2. **Build.** Move position, scale and opacity alone. Quick for a press, a little longer for something that enters. It can
   be interrupted at any moment.
3. **Compare.** Where there is a reference, take the times and the curve from its frames, and write the movement again
   with your own shapes.

## What it costs a phone

- Thirty frames a second is enough for weather, sparks and mist. The recipes hold that rate, stop when the page is hidden,
  and reuse a fixed number of pieces, so nothing piles up as someone keeps tapping.
- An effect is an event. If every touch sets one off, none of them lands.
- For a person who asks their phone for less movement, the same page stands still and stays whole.
- A page is one screen. What used to scroll is dragged, on an element of the page's own.

Then the `look-round` recipe: every size, every side, console and network, before it goes up.
