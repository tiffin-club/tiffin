import { describe, expect, it } from 'vitest';
import { clipOf, cornerOf, foldOf, rampOf, reflectOf, settleMs, type Pt } from '../web/src/fold.js';

/* Mine turns its page like paper (owner 12-10): the bottom right corner is taken and drawn up and to the left, a fold runs
   across the page on a slant, what is folded shows the paper's back, and the page beneath comes into view. How far depends on
   the finger and nothing else: slow in, slow over. */
const W = 390, H = 844;
const area = (p: Pt[]): number => Math.abs(p.reduce((a, [x, y], i) => a + x * p[(i + 1) % p.length]![1] - p[(i + 1) % p.length]![0] * y, 0)) / 2;
const SPREAD = Array.from({ length: 19 }, (_, i) => (i + 1) / 20);

describe('the corner is taken and drawn up and to the left', () => {
  it('at rest the corner is where it was, and the page is whole', () => {
    expect(cornerOf(W, H, 0)).toEqual([W, H]);
    const f = foldOf(W, H, 0);
    expect(area(f.visible)).toBeCloseTo(W * H, 4);
    expect(f.revealed).toEqual([]);
    expect(f.flap).toEqual([]);
  });

  it('it goes left all the way, and begins by going up as well as left', () => {
    const c = (s: number) => cornerOf(W, H, s);
    expect(c(.1)[0]).toBeLessThan(W);
    expect(c(.1)[1]).toBeLessThan(H);
    expect(c(1)[0]).toBeCloseTo(-W, 6);
    // To the left edge, along it: the last of the turn is level, so the fold meets the spine.
    expect(c(1)[1]).toBeCloseTo(H, 6);
    for (let i = 1; i < SPREAD.length; i++) expect(c(SPREAD[i]!)[0]).toBeLessThan(c(SPREAD[i - 1]!)[0]);
  });
});

describe('the fold', () => {
  it('is a slant, not a line down the page, while the page is half turned', () => {
    const f = foldOf(W, H, .3);
    // The fold's normal, as the corner was drawn: neither level nor upright.
    expect(Math.abs(f.n[0])).toBeGreaterThan(.2);
    expect(Math.abs(f.n[1])).toBeGreaterThan(.2);
  });

  it('shares the page between what is still flat and what is folded away, whatever the progress', () => {
    for (const s of SPREAD) {
      const f = foldOf(W, H, s);
      expect(area(f.visible) + area(f.revealed)).toBeCloseTo(W * H, 3);
    }
  });

  it('turns more of the page the further the corner goes', () => {
    let last = 0;
    for (const s of SPREAD) { const a = area(foldOf(W, H, s).revealed); expect(a).toBeGreaterThan(last); last = a; }
  });

  it('lays the folded part over the page as its mirror image, the same size, and it stays on the page', () => {
    for (const s of SPREAD) {
      const f = foldOf(W, H, s);
      expect(area(f.revealed.map((p) => reflectOf(f, p)))).toBeCloseTo(area(f.revealed), 3);
      for (const [x, y] of f.flap) { expect(x).toBeGreaterThanOrEqual(-1e-6); expect(x).toBeLessThanOrEqual(W + 1e-6); expect(y).toBeGreaterThanOrEqual(-1e-6); expect(y).toBeLessThanOrEqual(H + 1e-6); }
      expect(area(f.flap)).toBeLessThanOrEqual(area(f.revealed) + 1e-3);
    }
  });

  it('puts the corner where the finger is: its mirror image over the fold is the corner drawn', () => {
    for (const s of SPREAD) {
      const f = foldOf(W, H, s), [cx, cy] = cornerOf(W, H, s), [rx, ry] = reflectOf(f, [W, H]);
      expect(rx).toBeCloseTo(cx, 6); expect(ry).toBeCloseTo(cy, 6);
    }
  });

  it('is over at the end: nothing flat, nothing folded back over the page, the page beneath whole', () => {
    const f = foldOf(W, H, 1);
    expect(f.visible).toEqual([]);
    expect(f.flap).toEqual([]);
    expect(area(f.revealed)).toBeCloseTo(W * H, 4);
  });

  it('runs level with the spine near the end, so what is left of the page is a strip and not a wedge', () => {
    const f = foldOf(W, H, .9);
    expect(Math.abs(f.n[1])).toBeLessThan(.03);
    expect(Math.max(...f.visible.map((p) => p[0]))).toBeLessThan(W * .2);
  });
});

describe('what the page is drawn with', () => {
  it('a clip is the polygon in pixels, and nothing clips everything', () => {
    expect(clipOf([[0, 0], [10, 0], [10, 5.25]])).toBe('polygon(0.0px 0.0px,10.0px 0.0px,10.0px 5.3px)');
    expect(clipOf([])).toBe('polygon(0px 0px)');
  });

  it('a ramp starts on the fold: along a level or an upright direction the start is the fold\'s own place', () => {
    expect(rampOf(100, 200, [30, 80], [1, 0])).toEqual({ deg: 90, from: 30 });
    const down = rampOf(100, 200, [30, 80], [0, 1]);
    expect(down.deg).toBeCloseTo(180, 6); expect(down.from).toBeCloseTo(80, 6);
    const left = rampOf(100, 200, [30, 80], [-1, 0]);
    expect(left.deg).toBeCloseTo(-90, 6); expect(left.from).toBeCloseTo(70, 6);
  });
});

/*
 * The leaf lets go as fast as the hand did (owner 12-10: "넘길때 넘기는 속도 반영해줘"): a slow drag settled in as long as a
 * flick, about 730 ms each on a 390 x 844 phone. A leaf with no speed to go by (a key, a tap) keeps the old paper pace.
 */
describe('how long a leaf takes to settle', () => {
  const H = 844;
  it('keeps the paper pace, as slow as its way is long, when there is no speed to follow', () => {
    expect(settleMs(1, undefined, H)).toBe(900);
    expect(settleMs(.5, 0, H)).toBe(450);
    expect(settleMs(.1, undefined, H)).toBe(320);
  });
  it('a hand that rested before letting go is not a flick', () => {
    expect(settleMs(.6, .1, H)).toBe(540);
  });
  it('a flick goes on at its own speed: the faster the hand, the shorter the settle', () => {
    const slow = settleMs(.6, -.6, H), quick = settleMs(.6, -1.5, H), flick = settleMs(.6, -3, H);
    expect(slow).toBeGreaterThan(quick); expect(quick).toBeGreaterThan(flick);
    expect(quick).toBeCloseTo((.6 * .6 * H) / 1.5, -1);
  });
  it('never snaps shut or crawls: between 200 and the paper pace', () => {
    expect(settleMs(.6, -9, H)).toBe(200);
    expect(settleMs(1, -.46, H)).toBe(900);
  });
  it('follows the speed either way, up or down', () => {
    expect(settleMs(.6, 2, H)).toBe(settleMs(.6, -2, H));
  });
});
