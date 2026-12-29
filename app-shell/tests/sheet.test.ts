// A bottom sheet goes down with the finger and closes on Vaul's numbers (docs/INTERACTION_SPEC.md §3): let go faster than
// 0.4 px/ms downward or past 25 % of its height it closes; otherwise it comes back. A list scrolled within the last 100 ms, or
// not at its top, scrolls and never drags. The real browser holds it in tests/sheet.e2e.mjs.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SPRINGS, way } from '../web/src/motion.js';
import { CLOSE_AT, FLICK, letGo, mayDrag, released, SCROLL_LOCK, goesUp } from '../web/src/sheet.js';

describe('a sheet let go', () => {
  it('closes past a quarter of its height, or on a flick down', () => {
    expect([FLICK, CLOSE_AT, SCROLL_LOCK]).toEqual([0.4, 0.25, 100]);
    expect(released(161, 0, 640)).toBe('close');
    expect(released(159, 0, 640)).toBe('stay');
    expect(released(40, 0.5, 640)).toBe('close');
    expect(released(40, 0.3, 640)).toBe('stay');
  });
  it('comes back when pushed up or flicked up', () => {
    expect(released(0, -1, 640)).toBe('stay');
    expect(released(200, -0.5, 640)).toBe('stay');
  });
});

describe('a drag on the list', () => {
  it('is the sheet\'s only at the list\'s top and 100 ms after it last scrolled', () => {
    expect(mayDrag(0, 1000, 1100)).toBe(true);
    expect(mayDrag(0, 1000, 1099)).toBe(false);
    expect(mayDrag(12, 0, 5000)).toBe(false);
  });
});

describe('the comments sheet uses it', () => {
  const src = readFileSync(new URL('../web/src/Comments.tsx', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
  it('drags from anywhere on it, held by its list', () => {
    expect(src).toMatch(/useDragToClose\(panel, list, onClose, docked\)/);
  });
  it('contains its overscroll, selects nothing and presses nothing mid-drag, and moves only by translate', () => {
    expect(css).toMatch(/\.comments \{[^}]*overscroll-behavior: contain;/);
    expect(css).toMatch(/\.comments\[data-drag\] \{ user-select: none; -webkit-user-select: none; animation: none; \}/);
    expect(css).toMatch(/\.comments\[data-drag\] > \* \{ pointer-events: none; \}/);
  });
});

describe('the way it goes', () => {
  it('is a spring that does not go over, as it was drawn', () => {
    const w = way(0, 1, SPRINGS.sheet);
    for (const [ms, at] of [[60, .21], [120, .50], [180, .72], [240, .85], [300, .92], [400, .98], [620, 1]] as const) expect(Math.abs(w.at(ms) - at)).toBeLessThan(.01);
  });
  it('comes up by the same spring in the style sheet', () => {
    const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8'), stops = /--sheet: linear\(([^)]+)\)/.exec(css)![1]!.split(',').map(Number), w = way(0, 1, SPRINGS.sheet);
    stops.forEach((v, i) => expect(Math.abs(v - w.at(SPRINGS.sheet.ms * i / (stops.length - 1)))).toBeLessThan(.003));
  });
  it('goes on from the speed of the hand, up or off its foot, and is over once it is out of sight', () => {
    const slow = letGo(200, 0, 640, true), fast = letGo(200, 2, 640, true), back = letGo(100, 0, 640, false);
    expect(fast.steps[1]! - 200).toBeGreaterThan(20); expect(slow.steps[1]! - 200).toBeLessThan(20);
    expect(fast.gone).toBeLessThan(slow.gone); expect(slow.gone).toBeLessThan(500); expect(slow.steps.at(-1)).toBe(640);
    expect(back.steps.at(-1)).toBe(0); expect(Math.min(...back.steps)).toBe(0); expect(back.steps[1]).toBeLessThan(100);
  });
});

describe('a sheet with two places', () => {
  it('takes the nearer one, or the one it is flicked to', () => {
    expect([goesUp(60, 0, 200), goesUp(140, 0, 200), goesUp(180, -0.9, 200), goesUp(10, 0.9, 200)]).toEqual([true, false, true, false]);
  });
});
