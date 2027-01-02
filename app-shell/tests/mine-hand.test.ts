import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { behind, families, lean } from '../web/src/hand.js';
import { numbersOf, Shot } from '../web/src/Piles.js';
import type { Cover } from '../web/src/api.js';

/* A work in Mine is a hand of cards: the versions behind it fan out to the right and down. They never lie over its name, and a version nobody kept a picture of is no blank card. */
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const num = (re: RegExp): number => Number(re.exec(css)?.[1] ?? NaN);
const PIVOT = num(/transform-origin: 50% (\d+)%; transform: translateY/) / 100, LIFT = num(/transform: translateY\(calc\(max\(0, var\(--j, 0\) - 1\) \* -([\d.]+)%\)\)/) / 100;
const HOVER = num(/\.pile-hand:hover \{ --open: ([\d.]+); \}/), GAP = num(/^\.pile-hand \{[^}]*margin-bottom: (\d+)px/m), GAP_HERO = num(/^\.pile\[data-hero\] \.pile-hand \{ margin-bottom: (\d+)px/m), GAP_HERO_UP = num(/\.mfan \.pile\[data-hero\] \.pile-hand \{ margin-bottom: (\d+)px/), GAP_UP = num(/\.mfan \.piles \.pile-hand \{ margin-bottom: (\d+)px/);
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
    // Upright: the first is 64% of the width and nine tenths as tall, the others stand three across.
    for (const n of [2, 3, 4, 5]) for (const W of [312, 342, 392]) {
      expect(falls(n, W * .64, 1), `the first upright, ${n} cards in ${W} px`).toBeLessThan(room(W * .64, W * .9, GAP_HERO_UP));
      const w = (W - 28) / 3; expect(falls(n, w * .78, 1), `three across, ${n} cards in ${W} px`).toBeLessThan(room(w * .78, w * 1.06, GAP_UP));
    }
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
  it('says which version it is where one in the row was kept with no picture, and nothing over a picture', () => {
    expect(renderToStaticMarkup(createElement(Shot, { color: '#070b14', n: 2 }))).toMatch(/<i aria-hidden="true" style="background:#070b14;color:[^"]+">2<\/i>/);
    expect(renderToStaticMarkup(createElement(Shot, { color: '#070b14', picture: '/a.jpg', n: 2 }))).toMatch(/<i aria-hidden="true" style="background-image:[^>]+><\/i>/);
  });
});

describe('a family in Mine', () => {
  const work = (id: string, latest: number, pile?: { n: number; root?: string }, more: object = {}): Cover => ({ id, title: id, tr: `t_${id}`, own: true, lined: true, latest, count: 1, faces: [], line: [{ id }], ...(pile ? { pile: { of: [], ...pile } } : {}), ...more }) as unknown as Cover;
  const a = work('a', 1, { n: 4 }, { versions: 6 }), b = work('b', 9, { n: 4, root: 'a' }), c = work('c', 5, { n: 4, root: 'a' }), lone = work('d', 7), bens = work('e', 8, { n: 2, root: 'ben' });
  it('stands in one place, what changed last in front, and a press lays out the work it came of', () => {
    const f = families([b, bens, lone, null, c, a]);
    expect(f.one.map((x) => x?.id ?? null)).toEqual(['b', 'e', 'd', null]);
    expect(f.top.get('t_b')).toBe(a); expect(f.top.size).toBe(1);
    expect([f.in.get('t_a'), f.in.get('t_c'), f.in.get('t_d')]).toEqual(['t_b', 't_b', undefined]);
  });
  it('says the numbers of what opens: the versions of that work, and every work that came of it', () => {
    expect(numbersOf(a, [])).toEqual({ versions: 6, spins: 4 }); expect(numbersOf(lone, [])).toEqual({ versions: 1, spins: 0 });
  });
});
