import { describe, expect, it } from 'vitest';
import { awayOf, heldAt, markAt, markedAt, restsOn, roundOf, slideAt, smallAt, standOf, under, type How } from '../web/src/deck.js';

const deck = { n: 12, w: 1600, h: 900 }, cards = { n: 7, w: 1080, h: 1350 }, inCard = (r: How['r'], st = 1): How => ({ m: 0, e: 0, r, u: 1, st, th: 40 });
describe('the slides of a work', () => {
  it('in a phone\'s card: a wide one nearly as wide as it, the edges of the next, small ones below; a tall one with marks', () => {
    const F = standOf(deck, 366, 592, inCard([0, 0, 366, 508])); expect(F.cw).toBeCloseTo(322.08, 1); expect(F.ch).toBeCloseTo(181.2, 1); expect(F.most).toBe(4);
    const next = slideAt(deck, F, 1, 0); expect(next.x - next.k * deck.w / 2).toBeLessThan(366); expect(next.o).toBe(.5); expect(smallAt(deck, F, 0, 0).o).toBeGreaterThan(0); expect(markAt(deck, F, 0, 0).o).toBe(0);
    const G = standOf(cards, 366, 592, inCard([0, 0, 366, 508], 0)); expect(G.cw).toBeCloseTo(307.4, 0); expect(markAt(cards, G, 0, 0).o).toBeCloseTo(.855); expect(smallAt(cards, G, 0, 0).o).toBe(0);
  });
  it('alone on the screen it fills it, and steps back an eighth to show that there are more', () => {
    const how = { ...inCard([0, 0, 844, 390]), m: 1 }, F = standOf({ ...deck, w: 1688, h: 780 }, 844, 390, how); expect(F.cw).toBe(844); expect(F.b).toBe(0); expect(F.dot).toBe(0);
    const S = standOf({ ...deck, w: 1688, h: 780 }, 844, 390, { ...how, e: 1 }); expect(S.cw).toBeCloseTo(844 * .88); expect(S.b).toBe(.5); expect(S.dot).toBe(1);
  });
  it('is pressed for by the edge of a neighbour or a small one', () => {
    const F = standOf(deck, 366, 592, inCard([0, 0, 366, 508])); expect(under(deck, F, 0, 183, F.y)).toEqual({ j: 0, small: false }); expect(under(deck, F, 0, 362, F.y)).toEqual({ j: 1, small: false }); expect(under(deck, F, 0, 4, F.y)).toBeNull();
    const s = smallAt(deck, F, 2, 0); expect(under(deck, F, 0, s.x, s.y)).toEqual({ j: 2, small: true }); expect(under(deck, F, 0, 183, 6)).toBeNull();
  });
  it('goes one at a time, and past the last gives a little', () => {
    expect(restsOn(12, 3, 3.3, 0)).toBe(4); expect(restsOn(12, 3, 3.2, 0)).toBe(3); expect(restsOn(12, 3, 3.05, -500)).toBe(4); expect(restsOn(12, 11, 11.05, -500)).toBe(11); expect(restsOn(12, 0, -.05, 500)).toBe(0);
    expect(heldAt(12, 5)).toBe(5); expect(heldAt(12, 11.5)).toBeLessThan(11.1); expect(heldAt(12, -.5)).toBeGreaterThan(-.1);
    expect(markedAt(12, 0, 7)).toBe(3); expect(markedAt(12, 11, 7)).toBe(8); expect(markedAt(5, 2, 7)).toBe(2); const F = standOf(deck, 366, 592, inCard([0, 0, 366, 508])); expect(awayOf(F, -1)).toBe(-F.pitch);
  });
  it('lies in a colour a step away from its own', () => {
    const px = (c: number[]): number[] => Array.from({ length: 64 }, () => [...c, 255]).flat(), n = (s: string): number[] => s.match(/\d+/g)!.map(Number);
    for (const c of [[20, 20, 24], [250, 246, 235], [180, 40, 60]]) { const r = roundOf(px(c), 8, 8); expect(Math.hypot(...n(r.tray).map((v, i) => v - c[i]!))).toBeGreaterThanOrEqual(30); }
    expect(roundOf(px([250, 246, 235]), 8, 8).fullInk).toBe('#161614');
  });
});
