import { describe, expect, it } from 'vitest';
import { LIP, meet } from '../web/src/keyboard.js';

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
