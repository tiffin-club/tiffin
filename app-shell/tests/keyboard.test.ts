import { describe, expect, it } from 'vitest';
import { LIP, lift, meet } from '../web/src/keyboard.js';

describe('the curtain meets the keyboard', () => {
  it('with a keyboard up while typing, the curtain ends where the keys begin, its lip resting on them', () => {
    // iPhone 16 Pro: 874 pt tall, keyboard and its bar take 336.
    expect(meet({ calm: 874, vvHeight: 538, vvTop: 0, typing: true })).toEqual({ top: 0, height: 538 - LIP });
  });
  it('when iOS scrolls the page under the keyboard, the curtain follows the visible top', () => {
    expect(meet({ calm: 874, vvHeight: 538, vvTop: 64.4, typing: true })).toEqual({ top: 64, height: 528 });
  });
  it('no keyboard, no pull: not typing, or only a bar’s worth of difference', () => {
    expect(meet({ calm: 874, vvHeight: 538, vvTop: 0, typing: false })).toBeNull();
    expect(meet({ calm: 874, vvHeight: 800, vvTop: 0, typing: true })).toBeNull();
  });
  it('when the window itself shrinks to the keys (a home-screen app: window and visible area are one), the curtain still reaches them', () => {
    // Measured on a phone 12-10: the page ends at the keyboard bar, innerHeight equals the visual height, so the window's
    // own height can tell nothing; what it was before the keyboard can.
    expect(meet({ calm: 874, vvHeight: 478, vvTop: 0, typing: true })).toEqual({ top: 0, height: 478 - LIP });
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
