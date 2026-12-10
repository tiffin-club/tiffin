import { describe, expect, it } from 'vitest';
import { LIP, meet } from '../web/src/keyboard.js';

describe('the curtain meets the keyboard', () => {
  it('with a keyboard up while typing, the curtain ends where the keys begin, its lip resting on them', () => {
    // iPhone 16 Pro: 874 pt tall, keyboard and its bar take 336.
    expect(meet({ inner: 874, vvHeight: 538, vvTop: 0, typing: true })).toEqual({ top: 0, height: 538 - LIP });
  });
  it('when iOS scrolls the page under the keyboard, the curtain follows the visible top', () => {
    expect(meet({ inner: 874, vvHeight: 538, vvTop: 64.4, typing: true })).toEqual({ top: 64, height: 528 });
  });
  it('no keyboard, no pull: not typing, or only a bar’s worth of difference', () => {
    expect(meet({ inner: 874, vvHeight: 538, vvTop: 0, typing: false })).toBeNull();
    expect(meet({ inner: 874, vvHeight: 800, vvTop: 0, typing: true })).toBeNull();
  });
});
