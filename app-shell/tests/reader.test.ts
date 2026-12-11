import { describe, expect, it } from 'vitest';
import { closes, foldedStyle, pulledStyle, pullOf, routeOf } from '../web/src/reader.js';

/*
 * Mine has two floors (owner 12-11, spatial grammar). The gallery is the floor: a tiffin's pages as cards, and the sweep along the
 * line (the next tiffin, then the Lounge) turns there. A page opened from a card is a reader laid over the gallery, and in it a
 * sideways drag, or a drag down from the first page, only folds the reader back into the card it came from. It never reaches
 * the Lounge.
 */
const SIZE = { w: 390, h: 760 };

describe('where a drag goes', () => {
  it('on the gallery a sideways drag goes along the line, and a vertical one is the gallery’s own scroll', () => {
    expect(routeOf({ reading: false, at: 2, pulling: false }, { dx: -80 })).toBe('rail');
    expect(routeOf({ reading: false, at: 2, pulling: false }, { dx: 80 })).toBe('rail');
    expect(routeOf({ reading: false, at: 2, pulling: false }, { dy: -80 })).toBe('none');
    expect(routeOf({ reading: false, at: 0, pulling: false }, { dy: 80 })).toBe('none');
  });

  it('in a reader a sideways drag folds it back, whichever way and wherever it starts, and never goes along the line', () => {
    for (const at of [0, 1, 5]) for (const dx of [-300, -40, -1, 0, 1, 40, 300]) {
      expect(routeOf({ reading: true, at, pulling: false }, { dx })).toBe('pull');
    }
  });

  it('in a reader a drag down from the first page folds it back; on any other page it brings the page behind back', () => {
    expect(routeOf({ reading: true, at: 0, pulling: false }, { dy: 30 })).toBe('pull');
    expect(routeOf({ reading: true, at: 3, pulling: false }, { dy: 30 })).toBe('turn');
  });

  it('a drag up in a reader turns the page, even on the first', () => {
    expect(routeOf({ reading: true, at: 0, pulling: false }, { dy: -30 })).toBe('turn');
    expect(routeOf({ reading: true, at: 4, pulling: false }, { dy: -30 })).toBe('turn');
  });

  it('a fold that has begun stays a fold until the finger lets go, even if the finger comes back up past where it began', () => {
    expect(routeOf({ reading: true, at: 0, pulling: true }, { dy: -12 })).toBe('pull');
    expect(pullOf({ dy: -12 })).toEqual({ x: 0, y: 0 });
  });

  it('a message with no drag in it goes nowhere', () => {
    expect(routeOf({ reading: true, at: 0, pulling: false }, {})).toBe('none');
    expect(routeOf({ reading: false, at: 0, pulling: false }, {})).toBe('none');
  });
});

describe('letting go of a fold', () => {
  it('a fifth of the screen along its way closes it, and less lets it spring back', () => {
    expect(closes({ dx: 78 }, SIZE)).toBe(false);
    expect(closes({ dx: 78.1 }, SIZE)).toBe(true);
    expect(closes({ dx: -80 }, SIZE)).toBe(true);
    expect(closes({ dy: 151 }, SIZE)).toBe(false);
    expect(closes({ dy: 153 }, SIZE)).toBe(true);
  });

  it('a quick flick closes it however short, but only the way it folds', () => {
    expect(closes({ dx: 20, v: .5 }, SIZE)).toBe(true);
    expect(closes({ dx: -20, v: -.5 }, SIZE)).toBe(true);
    expect(closes({ dy: 20, v: .5 }, SIZE)).toBe(true);
    expect(closes({ dy: 20, v: -.5 }, SIZE)).toBe(false);
    expect(closes({ dx: 20, v: .3 }, SIZE)).toBe(false);
  });

  it('a drag the page took back (a release at nothing) never closes', () => {
    expect(closes({ dx: 0, v: 0 }, SIZE)).toBe(false);
    expect(closes({ dy: 0, v: 0 }, SIZE)).toBe(false);
  });
});

describe('the fold under the finger', () => {
  it('lies flat and square where it is untouched', () => {
    const s = pulledStyle({ x: 0, y: 0 }, SIZE);
    expect(s.transform).toBe('translate(0px, 0px) scale(1)');
    expect(s.radius).toBe(0);
    expect(s.p).toBe(0);
  });

  it('shrinks and rounds as it is drawn, the more the further, and stops at half a screen', () => {
    const a = pulledStyle({ x: 40, y: 0 }, SIZE), b = pulledStyle({ x: 120, y: 0 }, SIZE), c = pulledStyle({ x: 900, y: 0 }, SIZE);
    expect(a.p).toBeGreaterThan(0);
    expect(b.p).toBeGreaterThan(a.p);
    expect(b.radius).toBeGreaterThan(a.radius);
    expect(c.p).toBe(1);
    expect(pulledStyle({ x: 195, y: 0 }, SIZE).p).toBe(1);
  });

  it('keeps its centre under the finger’s travel: it shrinks into itself, it is not pinned to a corner', () => {
    const s = pulledStyle({ x: 100, y: 0 }, SIZE);
    const k = Number(/scale\(([\d.]+)\)/.exec(s.transform)![1]);
    const [tx, ty] = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(s.transform)!.slice(1).map(Number);
    expect(tx! + (SIZE.w * k) / 2).toBeCloseTo(SIZE.w / 2 + 100, 3);
    expect(ty! + (SIZE.h * k) / 2).toBeCloseTo(SIZE.h / 2, 3);
  });

  it('a drag down is read by its length against the height, a sideways one against the width', () => {
    expect(pulledStyle({ x: 0, y: 190 }, SIZE).p).toBeCloseTo(.5, 2);
    expect(pulledStyle({ x: 97.5, y: 0 }, SIZE).p).toBeCloseTo(.5, 2);
  });
});

describe('folding back into the card', () => {
  const card = { x: 205, y: 310, w: 173 };

  it('lands on the card: its corner, and its width as a share of the screen', () => {
    const s = foldedStyle(card, SIZE);
    expect(s.transform).toBe(`translate(205px, 310px) scale(${173 / 390})`);
  });

  it('is as tall as the card when the card has the screen’s own shape', () => {
    const k = card.w / SIZE.w;
    expect(SIZE.h * k).toBeCloseTo(card.w * (SIZE.h / SIZE.w), 6);
  });

  it('keeps the card’s rounding in the reader’s own pixels, which the scale shrinks', () => {
    const k = card.w / SIZE.w;
    expect(foldedStyle(card, SIZE, 14).radius).toBeCloseTo(14 / k, 6);
  });

  it('with no card to go to (a page opened by its link) it settles a little smaller, centred', () => {
    const s = foldedStyle(null, SIZE);
    expect(s.transform).toMatch(/^translate\(.+\) scale\(.+\)$/);
    const k = Number(/scale\(([\d.]+)\)/.exec(s.transform)![1]);
    expect(k).toBeLessThan(1);
    expect(k).toBeGreaterThan(.8);
  });
});
