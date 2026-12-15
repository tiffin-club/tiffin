import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { gripOf, hasGallery, holdOf, IDENTITY, inPage, keyIn, landOn, lets, poseCss, progressOf } from '../web/src/stow.js';

/* Mine has two floors (spatial grammar): the gallery of a tiffin's pages is the floor, a page opens over it and
   folds back into its card. A sweep along the screen means two different things on the two floors, and on the page it must never
   reach the Lounge. */
const SIZE = { w: 390, h: 844 };

describe('a tiffin of the person has a gallery under its pages', () => {
  it('a page they keep (pg_) or a store tiffin (t-) has one', () => {
    expect(hasGallery([{ id: 'pg_a' }, { id: 'pg_b' }])).toBe(true);
    expect(hasGallery([{ id: 't-yarn.1' }])).toBe(true);
    expect(hasGallery([{ id: 'pg_a' }])).toBe(true);
  });

  it('the house page alone has none: it is the floor itself, and plays at once', () => {
    expect(hasGallery([{ id: 'weather' }])).toBe(false);
    expect(hasGallery([])).toBe(false);
  });
});

describe('on an opened page a sweep outward folds it back, a sweep the other way is the Lounge', () => {
  // Owner 12-13, one map of gestures: up the next page, down the one before, right folds back, left the Lounge.
  it('a drag to the right (toward the gallery) folds the page back; down no longer does', () => {
    for (const dx of [1, 40, 300]) expect(inPage({ drag: { dx } })).toBe('stow');
    for (const dy of [1, 40, 400]) expect(inPage({ drag: { dy } })).toBe('turn');
  });

  it('a drag to the left goes along the line, to the Lounge', () => {
    for (const dx of [-1, -40, -300]) expect(inPage({ drag: { dx } })).toBe('across');
  });

  it('a drag up turns to the next page, and down to the one before', () => {
    for (const dy of [-1, -40, -400]) expect(inPage({ drag: { dy } })).toBe('turn');
    expect(inPage({ drag: { dy: 0 } })).toBeNull();
  });

  // Owner 12-15: left and right turn the pages (swipe.ts keyStep); Escape folds it, and Ctrl or Cmd with left (posture.ts keyDoes).
  it('Escape folds the page back; the arrows are the pages\' own', () => {
    expect(inPage({ key: 'Escape' })).toBe('stow');
    for (const key of ['ArrowLeft', 'ArrowRight']) expect(inPage({ key })).toBeNull();
    for (const key of ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'a', ' ']) expect(inPage({ key })).toBeNull();
  });
});

describe('the first move of a finger on the page decides what it is doing, and keeps it', () => {
  it('right is folding back, left is the line, up and down are turning, and a still finger is none yet', () => {
    expect(gripOf({ dx: 12 })).toBe('stow');
    expect(gripOf({ dx: -12 })).toBe('across');
    expect(gripOf({ dy: 12 })).toBe('turn');
    expect(gripOf({ dy: -12 })).toBe('turn');
    expect(gripOf({ dy: 0 })).toBeNull();
    expect(gripOf({ dx: 0 })).toBeNull();
    expect(gripOf({})).toBeNull();
  });
});

describe('the page follows the finger, grows small and round as it goes (YouTube Shorts)', () => {
  it('at rest it is whole, square and in place', () => {
    expect(progressOf({ dx: 0 }, SIZE)).toBe(0);
    expect(holdOf({ dx: 0 }, SIZE)).toEqual(IDENTITY);
    expect(holdOf({ dy: -50 }, SIZE)).toEqual(IDENTITY);
  });

  it('the further the finger, the smaller and rounder, and it stops at one limit', () => {
    const ps = [20, 80, 160, 240, 600].map((dx) => holdOf({ dx }, SIZE));
    for (let i = 1; i < ps.length; i++) { expect(ps[i]!.s).toBeLessThanOrEqual(ps[i - 1]!.s); expect(ps[i]!.r).toBeGreaterThanOrEqual(ps[i - 1]!.r); }
    expect(ps[0]!.s).toBeLessThan(1);
    expect(ps.at(-1)!.s).toBeGreaterThan(.7);
    // past the limit it goes on with the finger but shrinks no more
    expect(holdOf({ dx: 5000 }, SIZE).s).toBe(holdOf({ dx: 600 }, SIZE).s);
    expect(holdOf({ dx: 5000 }, SIZE).r).toBe(holdOf({ dx: 600 }, SIZE).r);
  });

  it('toward the gallery it goes with the finger; down it goes with the finger, and never up', () => {
    expect(holdOf({ dx: 100 }, SIZE).x).toBeGreaterThan(holdOf({ dx: 0 }, SIZE).x);
    expect(holdOf({ dy: 100 }, SIZE).y).toBeGreaterThan(holdOf({ dy: 0 }, SIZE).y);
  });

  it('it shrinks about its own middle, so the finger and the page stay together', () => {
    const p = holdOf({ dx: 100 }, SIZE);
    expect(p.x + (SIZE.w * p.s) / 2).toBeCloseTo(SIZE.w / 2 + 100, 6);
    expect(p.y + (SIZE.h * p.s) / 2).toBeCloseTo(SIZE.h / 2, 6);
  });

  it('a long or a quick drag lets go and folds back; a short slow one falls back', () => {
    expect(lets({ dx: 160 }, SIZE)).toBe('stow');
    expect(lets({ dy: 200 }, SIZE)).toBe('stow');
    expect(lets({ dx: 30, v: .6 }, SIZE)).toBe('stow');
    expect(lets({ dy: 30, v: .6 }, SIZE)).toBe('stow');
    expect(lets({ dx: 40, v: .1 }, SIZE)).toBe('stay');
    expect(lets({ dy: 40 }, SIZE)).toBe('stay');
    // a flick back the other way is the hand taking it back
    expect(lets({ dx: 40, v: -.8 }, SIZE)).toBe('stay');
  });
});

describe('it folds back into its card, not toward the middle', () => {
  const card = { x: 201, y: 300, w: 177, h: 383 };

  it('the card is where it lands: its corner, its width, and corners as round as the card', () => {
    const p = landOn(card, SIZE);
    expect(p.x).toBe(201);
    expect(p.y).toBe(300);
    expect(p.s).toBeCloseTo(177 / 390, 9);
    // the radius is drawn before the scale, so on the screen it is the card's
    expect(p.r * p.s).toBeCloseTo(20, 9);
  });

  it('it reads as one transform and one radius', () => {
    expect(poseCss(IDENTITY)).toEqual({ transform: 'translate(0px, 0px) scale(1)', borderRadius: '0px' });
    expect(poseCss({ x: 10, y: 20, s: .5, r: 40 })).toEqual({ transform: 'translate(10px, 20px) scale(0.5)', borderRadius: '40px' });
  });
});

/* What the code is held to, read from its source: the pieces are tested above, these hold that they are wired. */
const web = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
describe('the floors are wired', () => {
  const app = web('App.tsx'), pages = web('Pages.tsx');

  it('Mine shows the gallery as its floor, and the page plays over it only where it has been opened', () => {
    expect(app).toContain('<Gallery');
    expect(app).toContain('<Opened');
    expect(app).toContain('hasGallery(');
  });

  it('Mine opens on its page full screen, playing at once; the gallery is under it, not the first thing shown', () => {
    expect(app).toMatch(/useState<Opening \| null>\(\{ from: null \}\)/);
    // the gallery tells the app it is the first thing shown only where no page covers it
    expect(web('Gallery.tsx')).toMatch(/if \(!reading\) onShown\(\)/);
  });

  it('a page opened over the gallery takes its sweeps by their grip: folds back, the line, or a turn', () => {
    expect(pages).toContain('inPage({ drag: hand })');
    expect(pages).toContain("g === 'across'");
    expect(app).toMatch(/stow=\{/);
  });

  it('left folds an opened page back, and the line goes on from there by moveOf', () => {
    expect(app).toContain("inPage({ key: e.key })");
    expect(app).toMatch(/moveOf\(tab, floor/);
  });

  it('the tabs read Mine, then Lounge', () => {
    const h = web('Header.tsx');
    expect(h.indexOf(">Mine</button>")).toBeGreaterThan(-1);
    expect(h.indexOf(">Mine</button>")).toBeLessThan(h.indexOf(">Lounge</button>"));
  });
});
