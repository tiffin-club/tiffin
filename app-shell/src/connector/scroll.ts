/*
 * The movements a scroll can drive, by the names they go by, as find_capabilities tells them (kind motion, owner
 * 2026-12-23: asked for "a scroll effect" an agent gives a page that only slides up; asked by name it gives the movement
 * meant; all of them at once are too much, two or three are clean). Names and facts from a fixed list, no model, no fetch:
 * whether a page scrolls at all, and what it does then, stays the agent's (src/connector/frame.ts).
 *
 * All eight were played on 12-23 in one page under a page's own policy and bridge (src/play/serve.ts, bridge.ts), at 390
 * by 844, in Chromium and in WebKitGTK 2.52 (Safari's engine, not an iPhone), driven by a scroll listener; the zoom, the
 * bar and the image expand also by named CSS timelines alone (the short scroll() and view() moved none of the three, in
 * either engine). The gate (tools/smoke/gate.mjs) found no layout defect on the first screen of the page whose box
 * scrolls, and V_OVERFLOW on the same page where the document does; it told both that the front does not move.
 * ScrollTrigger and Motion were run in Chromium only.
 */
export interface ScrollMove { readonly name: string; readonly does: string; readonly on_tiffin?: string }

export const SCROLL_MOVES: readonly ScrollMove[] = [
  { name: 'zoom out', does: 'a scene opens close on one detail and draws back, as the finger moves, until the whole is seen' },
  { name: 'scroll snap', does: 'each flick comes to rest on one whole scene, not between two', on_tiffin: 'scroll-snap-type goes on the box that scrolls' },
  { name: 'stacking cards', does: 'each card slides up over the one before and leaves its edge showing', on_tiffin: 'position: sticky holds a card to the box that scrolls; a parent between them with overflow hidden stops it' },
  { name: 'text fill', does: 'a sentence stands dim and its words light one after another at the reader\'s own pace' },
  { name: 'reading progress bar', does: 'a thin line grows with how much has been read', on_tiffin: 'a line a few pixels high passes; a filled bar of 36 px or more with words or an icon in it is told as the app\'s header' },
  { name: 'background colour change', does: 'the ground turns to another colour as the story passes to its next part' },
  { name: 'video scrub', does: 'a film goes forward and back under the finger', on_tiffin: 'the film is the page\'s own .mp4 and the scroll sets its currentTime. A key frame every 5 frames made one seek take about 35 to 55 ms where the encoder\'s default took 285 to 500, for a file a fifth larger (8 s at 720x1280, timed on a computer in both engines, not on an iPhone)' },
  { name: 'image expand', does: 'a small picture grows until it fills the screen' },
];

export const SCROLL = {
  how: 'Movements a scroll can drive, by name: a person who asks for scroll effects often means one of these, and a name says which. Two or three on one page read clean; all of them together are restless. They are names to choose from, and any other movement, or none, is as welcome.',
  moves: SCROLL_MOVES,
  on_tiffin: {
    box: 'A page fills its card, so what scrolls is one box inside it (height 100dvh, overflow-y auto), not the document: a document that scrolls is told as overflow. A timeline, an observer or a library is given that box as its scroller.',
    first_screen: 'The first screen is seen before any scroll, and is what the check looks at: a movement that waits for the finger leaves it still, so something there is alive by itself.',
    css: 'CSS scroll timelines drove the zoom, the bar and the picture in Chromium and in Safari\'s engine as of 2026-12 when each was named: scroll-timeline on the box, view-timeline on a scene, and timeline-scope on a parent of both where what moves is outside the box. The short scroll() and view() take the nearest scroller, and an overflow: hidden holder is one, so there they stood still. An iPhone on an older iOS has no scroll timelines: @supports (animation-timeline: scroll()) tells, and a scroll listener with requestAnimationFrame does the same work.',
    libraries: 'GSAP ScrollTrigger (https://cdn.jsdelivr.net/npm/gsap@3.15.1/ScrollTrigger/+esm, registered with gsap.registerPlugin) takes the box as scroller; Motion\'s scroll() takes it as container.',
    reduced_motion: 'For a person who asks their phone for less motion (prefers-reduced-motion), the same words and pictures stand in place.',
  },
} as const;
/** The same in a line, where the whole answer was asked for: the names alone already say what can be asked for. */
export const SCROLL_LINE = `Movements a scroll can drive, by name: ${SCROLL_MOVES.map((m) => m.name).join(', ')}. Two or three on one page read clean; any other, or none, is as welcome. Ask again with kind motion, or with about opening "motion:", for what each does and what it needs on tiffin.`;
