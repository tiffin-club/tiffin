import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { afterFirst, ahead } from '../web/src/ahead.js';
import { nearOf } from '../web/src/feed.js';
import { cardLook } from '../web/src/badge.js';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('what a person came for comes first (web/src/ahead.ts)', () => {
  it('what nobody sees yet is asked for once a work plays, or once none has for long enough, and never when it was let go of', () => {
    let plays = false, n = 0; const now = (): number => Date.now(), go = (): void => { n++; };
    afterFirst(go, () => plays, now); vi.advanceTimersByTime(4000); expect(n).toBe(0);
    plays = true; vi.advanceTimersByTime(300); expect(n).toBe(0); vi.advanceTimersByTime(1000); expect(n).toBe(1);
    plays = false; afterFirst(go, () => plays, now); vi.advanceTimersByTime(9500); expect(n).toBe(2);
    afterFirst(go, () => true, now)(); vi.advanceTimersByTime(9500); expect(n).toBe(2);
  });
  it('the lists it opens on are asked for once, and given once', () => {
    let n = 0; const a = ahead(() => ++n); expect(a.take()).toBe(null); a.start(); a.start(); expect([a.take(), a.take(), n]).toEqual([1, null, 1]);
  });
  it('a card further down than a screen on has its colour alone', () => {
    const spots = [0, 700, 1400, 2100, 2800].map((top) => ({ top, height: 640 }));
    expect([nearOf(spots, 1688), nearOf(spots, 9000), nearOf([], 100)]).toEqual([3, 5, 0]);
    const p = { color: '#123456', cover: '/play/pg_1/assets/cover.jpg' };
    expect(cardLook(p, false)).toEqual({ '--tint': '#123456' }); expect(cardLook(p)).toMatchObject({ backgroundImage: 'url("/play/pg_1/assets/cover.jpg")' });
  });
});
