import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { LET_GO, lift, meet, snapFor } from '../web/src/keyboard.js';

const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');

describe('the curtain meets the keyboard', () => {
  it('with a keyboard up while typing, the curtain ends exactly where the keys begin: no lip, no gap', () => {
    // iPhone 16 Pro: 874 pt tall, keyboard and its bar take 336.
    expect(meet({ calm: 874, vvHeight: 538, vvTop: 0, typing: true })).toEqual({ top: 0, height: 538 });
  });
  it('when iOS scrolls the page under the keyboard, the curtain follows the visible top and still ends on the keys', () => {
    // Top 64 and a body of 539 end at 603, the first whole pixel under the visible bottom (602.4): never a sliver of page.
    expect(meet({ calm: 874, vvHeight: 538, vvTop: 64.4, typing: true })).toEqual({ top: 64, height: 539 });
  });
  it('a visible height that is not a whole number is rounded up, so the curtain never stops short of the keys', () => {
    expect(meet({ calm: 844, vvHeight: 499.67, vvTop: 0, typing: true })).toEqual({ top: 0, height: 500 });
  });
  it('no keyboard, no pull: not typing, or only a bar’s worth of difference', () => {
    expect(meet({ calm: 874, vvHeight: 538, vvTop: 0, typing: false })).toBeNull();
    expect(meet({ calm: 874, vvHeight: 800, vvTop: 0, typing: true })).toBeNull();
  });
  it('when the window itself shrinks to the keys (a home-screen app: window and visible area are one), the curtain still reaches them', () => {
    // Measured on a phone 12-10: the page ends at the keyboard bar, innerHeight equals the visual height, so the window's
    // own height can tell nothing; what it was before the keyboard can.
    expect(meet({ calm: 874, vvHeight: 478, vvTop: 0, typing: true })).toEqual({ top: 0, height: 478 });
  });
});

// Owner 12-11: on iOS the page showed between the grip bar and the keyboard's bar. The arc of the canopy stood short of the keys at the
// corners, so with the keys up it lies flat and the body is drawn past the keys' edge, under them.
describe('the curtain leaves no gap above the keys', () => {
  it('lies its canopy flat while the keys are up, over the open state\'s own rule', () => {
    expect(css).toMatch(/\.curtain\[data-state='open'\]\[data-meet\] \.canopy \{ transform: scaleY\(0\); \}/);
  });
  it('draws the body past the keys\' edge in the curtain\'s own colour', () => {
    expect(css).toMatch(/html\[data-posture='compact'\] \.curtain\[data-meet\] \.curtain-body \{ box-shadow: 0 48px 0 var\(--card\); \}/);
  });
});

// Owner 12-11: with the keys up, the ↳ taps were cut by the talk's edge and rolled under the line (measured 390x844 -> 390x500: the talk
// ended at 402, the taps stood at 380..424 and 432..476). The talk alone gives way; the taps stay above the line.
describe('the taps stay above the line while the keys are up', () => {
  it('pins them to the talk\'s bottom edge, in the sheet\'s own colour, over what scrolls behind', () => {
    // The sheet's colour, tinted or not (--sheet-bg): the card's own colour left a dark band under a tinted tiffin's talk (12-14).
    expect(css).toMatch(/\.curtain\[data-meet\] \.choices \{ position: sticky; bottom: 0; z-index: 1; background: var\(--sheet-bg\); box-shadow: 0 -8px 0 var\(--sheet-bg\), 0 16px 0 var\(--sheet-bg\); \}/);
  });
  it('only with the keys up: a talk without them keeps its taps under the last bubble', () => {
    expect(css).not.toMatch(/^\.choices \{[^}]*position: sticky/m);
  });
});

// Owner 12-12, screen recording of the installed app: for the ~0.4 s the keys take to rise, the curtain flew down by the first pan iOS reports (black
// above it), shrank past the keys' edge (the page showed between it and the keyboard's bar), and the talk scrolled through its whole history.
describe('the curtain while the keys come up', () => {
  it('in a Home Screen app the window itself is the visible area, so a pan iOS reports on the way is not followed', () => {
    // First report of the rise: the visible area is 500 tall and "scrolled" 300; the window is already 500 tall.
    expect(meet({ calm: 844, vvHeight: 500, vvTop: 300, inner: 500, typing: true })).toEqual({ top: 0, height: 500 });
    // A browser tab keeps its 844 window: there the pan is real and followed.
    expect(meet({ calm: 844, vvHeight: 500, vvTop: 64, inner: 844, typing: true })).toEqual({ top: 64, height: 500 });
  });
  it('closes the gap by shrinking without overshoot; growing, it is on the keys at once', () => {
    expect(snapFor(700, 500)).toBe(LET_GO);
    expect(snapFor(500, 500)).toBe(LET_GO);
    // A short talk on a tall phone (iPhone 16 Pro Max, 12-15): its curtain ends 26px above the keys' line. Grown from there, its
    // edge travelled down to the keys and the page showed between them for every frame of the way.
    expect(snapFor(586, 612)).toBeNull();
  });
  it('hides the scene while the keys are up, so no frame can show the page next to the curtain', () => {
    expect(css).toMatch(/html\[data-posture='compact'\] \.app:has\(\.curtain\[data-meet\]\) \.scene \{ visibility: hidden; \}/);
  });
});

// Owner 12-11: the comment panel's field was under the keys.
describe('the comment panel rests on the keyboard', () => {
  it('while typing with keys up, its foot is on the visible bottom and it is no taller than what shows', () => {
    // A browser tab: the window keeps its 874, the visible part is 538 and has scrolled 64 under the keys.
    expect(lift({ calm: 874, inner: 874, vvHeight: 538, vvTop: 64.4, typing: true })).toEqual({ bottom: 272, height: 514 });
    // A home-screen app: the window shrank with the keys, so its bottom already is the keys' edge.
    expect(lift({ calm: 874, inner: 538, vvHeight: 538, vvTop: 0, typing: true })).toEqual({ bottom: 0, height: 514 });
  });
  it('no keyboard, or not typing: it stays where it is', () => {
    expect(lift({ calm: 874, inner: 874, vvHeight: 874, vvTop: 0, typing: true })).toBeNull();
    expect(lift({ calm: 874, inner: 874, vvHeight: 538, vvTop: 0, typing: false })).toBeNull();
  });
});
