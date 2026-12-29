import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { behind, lean } from '../web/src/hand.js';
import type { Cover } from '../web/src/api.js';

/* A work in Mine is a hand of cards: the versions behind it fan out to the right and down. They never lie over its name, and a version nobody kept a picture of is no blank card. */
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const num = (re: RegExp): number => Number(re.exec(css)?.[1] ?? NaN);
const PIVOT = num(/transform-origin: 50% (\d+)%; transform: translateY/) / 100, LIFT = num(/transform: translateY\(calc\(max\(0, var\(--j, 0\) - 1\) \* -([\d.]+)%\)\)/) / 100;
const HOVER = num(/\.pile-hand:hover \{ --open: ([\d.]+); \}/), GAP = num(/^\.pile-hand \{[^}]*margin-bottom: (\d+)px/m), GAP_HERO = num(/^\.pile\[data-hero\] \.pile-hand \{ margin-bottom: (\d+)px/m);
/** The card furthest back of `n`, 4 by 5 and `w` wide: how far it comes under the front card's foot, and over its top. */
const past = (n: number, w: number, open: number): { under: number; over: number } => {
  const h = w * 1.25, j = n - 1, turn = (j * lean(n) * open * Math.PI) / 180, small = 1 - j * .03, lift = Math.max(0, j - 1) * LIFT * h;
  return { under: PIVOT * h + small * ((w / 2) * Math.sin(turn) + (1 - PIVOT) * h * Math.cos(turn)) - lift - h, over: small * ((w / 2) * Math.sin(turn) + PIVOT * h * Math.cos(turn)) + lift - PIVOT * h };
};
const falls = (n: number, w: number, open: number): number => past(n, w, open).under;
/** From the front card's foot to the name: what is left of the hand's own box (the card stands 5% down it), and the gap under it. */
const room = (w: number, hand: number, gap: number): number => hand * .95 - w * 1.25 + gap;

describe('a hand of cards in Mine', () => {
  it('clears its name with two to five cards in it, on a phone, a tablet and a computer, at rest and under a mouse', () => {
    for (const n of [2, 3, 4, 5]) for (const open of [1, HOVER]) for (const W of [161, 220, 334]) {
      expect(falls(n, W * .58, open), `${n} cards in ${W} px, open ${open}`).toBeLessThan(room(W * .58, W * .8, GAP));
    }
    for (const n of [2, 3, 4, 5]) for (const open of [1, HOVER]) for (const W of [342, 480]) expect(falls(n, W * .7, open), `the first, ${n} cards in ${W} px`).toBeLessThan(room(W * .7, W, GAP_HERO));
    // Every fifth stands across a phone.
    for (const n of [2, 3, 4, 5]) expect(falls(n, 342 * .62, 1), `across, ${n} cards`).toBeLessThan(room(342 * .62, 342 * .86, GAP));
  });

  it('shows no corner of a card over the front one', () => {
    for (const n of [2, 3, 4, 5]) for (const open of [1, HOVER]) expect(past(n, 336, open).over, `${n} cards, open ${open}`).toBeLessThan(5);
  });

  const of = (cover: string | undefined, was: { cover?: string; color: string }[]): Cover => ({ id: 'a', title: 'A', color: '#111', tr: 't', lined: true, was, faces: [], ...(cover ? { cover } : {}) }) as unknown as Cover;
  it('has no card for a version nobody kept a picture of', () => {
    expect(behind(of('/a.jpg', [{ color: '#222' }, { color: '#333', cover: '/b.jpg' }, { color: '#444' }]))).toEqual([{ color: '#333', cover: '/b.jpg' }]);
    expect(behind(of('/a.jpg', [{ color: '#222' }]))).toEqual([]);
  });
  it('keeps them all where the work has no picture either: they are of one kind', () => {
    expect(behind(of(undefined, [{ color: '#222' }, { color: '#333' }]))).toHaveLength(2);
  });
});
