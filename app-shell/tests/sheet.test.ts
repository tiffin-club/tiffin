// A bottom sheet goes down with the finger and closes on Vaul's numbers (docs/INTERACTION_SPEC.md §3): let go faster than
// 0.4 px/ms downward or past 25 % of its height it closes; otherwise it comes back. A list scrolled within the last 100 ms, or
// not at its top, scrolls and never drags. The real browser holds it in tests/sheet.e2e.mjs.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CLOSE_AT, FLICK, mayDrag, released, SCROLL_LOCK } from '../web/src/sheet.js';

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
    expect(css).toMatch(/\.comments\[data-settle\] \{ transition: translate 500ms cubic-bezier\(\.32, \.72, 0, 1\); \}/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{ \.comments, \.comments\[data-settle\] \{ animation: none; transition: none; \} \}/);
  });
});
