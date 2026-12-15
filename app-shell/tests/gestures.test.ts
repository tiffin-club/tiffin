import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { crossTo } from '../web/src/reach.js';

/*
 * Owner 12-13, one map of gestures on a page of Mine: up the next page, down the one before; past a tiffin's last page
 * up goes on to the next tiffin's first, past its first down goes back to the one before's last; only the very first and
 * very last give a little and come back. Right folds into the gallery, left is the Lounge, a tap turns the page over,
 * and while its back shows up and down turn it to the front first.
 */
const names = ['Tides', 'Ridge', 'Pour'];
const size = { Tides: 3, Ridge: 2, Pour: 1 } as Record<string, number>;
const n = (t: string): number => size[t] ?? 0;

describe('a turn past the end of a tiffin', () => {
  it('up from the last page goes on to the next tiffin\'s first page', () => {
    expect(crossTo(names, n, 'Tides', 1)).toEqual({ tiffin: 'Ridge', at: 0 });
  });
  it('down from the first page goes back to the tiffin before, on its last page', () => {
    expect(crossTo(names, n, 'Ridge', -1)).toEqual({ tiffin: 'Tides', at: 2 });
  });
  it('a tiffin of one page goes on and back too', () => {
    expect(crossTo(names, n, 'Pour', -1)).toEqual({ tiffin: 'Ridge', at: 1 });
    expect(crossTo(names, n, 'Ridge', 1)).toEqual({ tiffin: 'Pour', at: 0 });
  });
  it('is nowhere at the very first and the very last: those give a little and come back', () => {
    expect(crossTo(names, n, 'Tides', -1)).toBeNull();
    expect(crossTo(names, n, 'Pour', 1)).toBeNull();
    expect(crossTo(names, n, null, 1)).toBeNull();
  });
});

describe('the pages follow the map', () => {
  const pages = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
  it('an opened page turns both ways: down is no longer the gallery\'s', () => {
    expect(pages).not.toMatch(/dy: Math\.min\(0, m\.dy \?\? 0\)/);
  });
  it('at a tiffin\'s edge a turn asks to go beyond, and only gives a little where there is nowhere to go', () => {
    expect(pages).toMatch(/onBeyond\?\.\(/);
    expect(app).toMatch(/onBeyond=\{on && t === 'mine' \? beyond : undefined\}/);
    expect(app).toMatch(/const to = crossTo\(tiffinsOf\(all\), \(x\) => all\.filter\(\(p\) => p\.tiffin === x\)\.length, shown, step\);/);
  });
  it('with its back showing, up and down turn the page to its front, and turn no page', () => {
    // The release stays on the page it is on (go(at): back where it stands, no page turned), and turns it to its front.
    expect(pages).toMatch(/if \(backNow\.current\) \{ if \(m\.tiffin === 'release'\) \{ go\(at\); if \(stepOf\(axis, m, innerHeight\)\) turnOver\(\); \} return; \}/);
    expect(pages).toMatch(/if \(backNow\.current\) \{ turnOver\(\); return; \}/);
  });
});
