import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { shadeOf, stepOf, sweepOf, turnOf } from '../web/src/turn.js';

/* Mine turns its pages like a book (owner 12-09): a sweep from the right edge inward lifts the page and swings it over its left edge. */
const W = 400;

describe('Mine turns pages like a book', () => {
  it('at rest the page on stage lies flat, the ones behind it lie turned over, the ones ahead lie beneath', () => {
    expect(turnOf(3, 3, 0, W, false).angle).toBe(0);
    expect(turnOf(2, 3, 0, W, false).angle).toBe(-180);
    expect(turnOf(4, 3, 0, W, false).angle).toBe(0);
    expect(turnOf(4, 3, 0, W, false).z).toBeLessThan(turnOf(3, 3, 0, W, false).z);
  });

  it('a sweep inward lifts the page on stage, more the further it goes, and never past the turned-over side', () => {
    const a = (dx: number) => turnOf(3, 3, dx, W, false).angle;
    expect(a(-40)).toBeLessThan(0);
    expect(a(-200)).toBeLessThan(a(-40));
    expect(a(-4000)).toBe(-180);
    // The page ahead does not move while it is being uncovered.
    expect(turnOf(4, 3, -200, W, false).angle).toBe(0);
  });

  it('a sweep the other way brings the page behind back over, to flat', () => {
    const a = (dx: number) => turnOf(2, 3, dx, W, false).angle;
    expect(a(40)).toBeGreaterThan(-180);
    expect(a(200)).toBeGreaterThan(a(40));
    expect(a(4000)).toBe(0);
    // The page on stage stays put beneath it.
    expect(turnOf(3, 3, 200, W, false).angle).toBe(0);
  });

  it('the page being turned is above the page it uncovers, whichever way it goes', () => {
    expect(turnOf(3, 3, -100, W, false).z).toBeGreaterThan(turnOf(4, 3, -100, W, false).z);
    expect(turnOf(2, 3, 100, W, false).z).toBeGreaterThan(turnOf(3, 3, 100, W, false).z);
  });

  it('at the first or last page the sweep lifts the corner a little and stops', () => {
    expect(turnOf(0, 0, 4000, W, true).angle).toBe(0);
    expect(turnOf(5, 5, -4000, W, true).angle).toBeGreaterThan(-40);
    expect(turnOf(5, 5, -4000, W, true).angle).toBeLessThan(0);
  });

  it('the page beneath lies in shadow while another page passes over it, and in none at rest or once it is turned', () => {
    expect(shadeOf(0, W)).toBe(0);
    expect(shadeOf(-4000, W)).toBeCloseTo(0, 6);
    expect(shadeOf(-200, W)).toBeGreaterThan(shadeOf(-40, W));
  });
});

/* The leaf settles like paper (owner 12-10: it went over stiffly, in a snap): slowly, and gently at both ends, not thrown. */
describe('a page settles like paper', () => {
  const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
  const rule = (sel: string): string => css.split('\n').find((l) => l.startsWith(sel)) ?? '';
  const ms = (l: string): number => Number(/transform (\d+)ms/.exec(l)?.[1]);

  it('takes most of a second, and the shadow keeps its time', () => {
    const d = ms(rule(".pages[data-book][data-settle] iframe"));
    expect(d).toBeGreaterThanOrEqual(800);
    expect(rule('.pages[data-settle] .fold')).toContain(`${d}ms`);
  });

  it('eases in as well as out: the curve does not start at full speed', () => {
    const m = /--paper: cubic-bezier\(([\d.]+), ([\d.]+), ([\d.]+), ([\d.]+)\)/.exec(css);
    expect(m).not.toBeNull();
    // A curve that throws (second control point at 1 and no slow start) reads as a snap.
    expect(Number(m![2])).toBeLessThan(.5);
    expect(Number(m![4])).toBeLessThanOrEqual(1);
    expect(rule(".pages[data-book][data-settle] iframe")).toContain('var(--paper)');
  });
});

/* The thumb turns the page (owner 12-10, one hand): a sweep up from below is the page turn, as the sweep in from the right edge was. */
describe('the page turns to a sweep up the screen', () => {
  const H = 800;

  it('a sweep up is a sweep in, a sweep down is a sweep back, and three fifths of the height is all the way across', () => {
    expect(sweepOf(-100, W, H)).toBeLessThan(0);
    expect(sweepOf(100, W, H)).toBeGreaterThan(0);
    expect(sweepOf(-H * .6, W, H)).toBeCloseTo(-W, 6);
    expect(sweepOf(0, W, H)).toBe(0);
  });

  it('the sweep up lifts the page on stage by the same angle as the sweep in did', () => {
    expect(turnOf(3, 3, sweepOf(-H * .3, W, H), W, false).angle).toBeLessThan(-30);
  });

  it('going on is up past an eighth of the screen, or a flick; coming back is down the same; a short slow move stays', () => {
    expect(stepOf(sweepOf(-H * .14, W, H), 0, W)).toBe(1);
    expect(stepOf(sweepOf(H * .14, W, H), 0, W)).toBe(-1);
    expect(stepOf(sweepOf(-H * .04, W, H), -.6, W)).toBe(1);
    expect(stepOf(sweepOf(H * .04, W, H), .6, W)).toBe(-1);
    expect(stepOf(sweepOf(-H * .04, W, H), -.1, W)).toBe(0);
  });
});
