import { describe, expect, it } from 'vitest';
import { GRADES, gradeFor, pace, points } from '../web/src/opening/pace.js';

/** Plays so many seconds on a machine that takes `cost(grade)` ms for a picture, on a screen that shows one every `every` ms; the grades it went through. */
function plays(cost: (grade: number) => number, every = 1000 / 60, seconds = 4, first = 0): { grades: number[]; since: number } {
  const next = pace(first), grades = [first];
  let since = 0;
  for (let t = 0; t < seconds * 1000;) {
    const ms = Math.max(1, Math.ceil(cost(grades.at(-1)!) / every - 1e-6)) * every;
    t += ms;
    const g = next(ms);
    if (g !== grades.at(-1)) { grades.push(g); since = t; }
  }
  return { grades, since };
}

describe('How finely the opening is drawn', () => {
  it('stays as fine as it can be on a machine that keeps up', () => {
    expect(plays(() => 5).grades).toEqual([0]);
    expect(plays(() => 5, 1000 / 120).grades).toEqual([0]);
  });
  it('is made lighter within a second or two on one that does not, and no further than it needs', () => {
    const slow = plays((g) => 45 * GRADES[g]!.sharp ** 2);
    expect(slow.grades.at(-1)).toBeGreaterThan(0);
    expect(45 * GRADES[slow.grades.at(-1)!]!.sharp ** 2).toBeLessThan(23);
    expect(slow.since).toBeLessThan(2000);
    expect(plays((g) => 24 * GRADES[g]!.sharp ** 2).grades.at(-1)).toBeLessThan(3);
  });
  it('a machine that takes 25 to 30 frames a second is a slow one too', () => { expect(plays((g) => 38 * GRADES[g]!.sharp ** 2).grades.at(-1)).toBeGreaterThan(1); });
  it('gives nothing up for a screen that shows thirty a second whatever is drawn', () => {
    const saving = plays(() => 6, 1000 / 30);
    expect(saving.grades.at(-1)).toBe(0);
    expect(saving.since).toBeLessThan(2500);
  });
  it('never goes round in circles', () => {
    for (const every of [1000 / 30, 1000 / 60, 1000 / 120]) for (let c = 4; c < 400; c *= 1.3) expect(plays((g) => c * GRADES[g]!.sharp ** 2, every, 20).grades.length).toBeLessThan(7);
  });
  it('begins lighter where one picture alone already takes too long', () => {
    expect(gradeFor(6)).toBe(0); expect(gradeFor(45)).toBe(2); expect(gradeFor(900)).toBe(GRADES.length - 1);
  });
  it('has as many points in the last grade on a screen with one to a point as on one with two or three, fewer than in any other while it moves, and is sharp at rest', () => {
    const last = GRADES.length - 1, all = (own: number, W: number, H: number, rest = false): number => points(last, own, W, H, rest) ** 2 * W * H;
    expect(GRADES.map((g) => Boolean(g.rests))).toEqual([false, false, false, false, true]);
    for (const [W, H] of [[1440, 900], [2560, 1300], [390, 844], [800, 600]] as const) for (const own of [1, 1.25, 2, 3]) {
      expect(all(own, W, H)).toBeLessThanOrEqual(.4e6 + 1); expect(points(last, own, W, H)).toBeLessThan(points(last - 1, own, W, H));
      expect(points(last, own, W, H, true)).toBeGreaterThan(points(last, own, W, H) * 1.5); expect(points(last, own, W, H, true)).toBeLessThanOrEqual(own); expect(all(own, W, H, true)).toBeLessThanOrEqual(1.3e6 + 1);
    }
    expect(points(0, 2, 1440, 900)).toBe(2); expect(points(3, 1, 1440, 900)).toBe(.7);
  });
});
