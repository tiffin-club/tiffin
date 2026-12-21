import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { shelvesOf } from '../web/src/shelves.js';

const read = (f: string) => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
const c = (tr: string, o: { count?: number; seen?: number; fresh?: boolean; latest?: number; began?: number } = {}) => ({ tr, count: 1, seen: 0, fresh: false, latest: 0, began: 0, ...o });

/*
 * Mine as three shelves (the Mine redesign, C2): New, what came to the person since they last looked; Continue, a tiffin
 * they started and did not finish; All, every tiffin in an order that never moves.
 */
describe('Mine as New, Continue and All', () => {
  it('New is every tiffin whose latest chapter the person has not seen, newest first', () => {
    const s = shelvesOf([c('a', { fresh: true, latest: 1 }), c('b', { fresh: false, latest: 9 }), c('c', { fresh: true, latest: 5 })]);
    expect(s.fresh.map((x) => x.tr)).toEqual(['c', 'a']);
  });
  it('Continue is a tiffin begun and not finished, its latest seen, and none of New', () => {
    const s = shelvesOf([c('a', { count: 3, seen: 1, latest: 2 }), c('b', { count: 3, seen: 3 }), c('c', { count: 3, seen: 1, fresh: true }), c('d', { count: 4, seen: 2, latest: 7 }), c('e', { count: 2 })]);
    expect(s.going.map((x) => x.tr)).toEqual(['d', 'a']);
  });
  it('All is every tiffin, by when it began, newest first: what happens in it never moves it', () => {
    const s = shelvesOf([c('a', { began: 1, latest: 99, fresh: true }), c('b', { began: 3 }), c('c', { began: 2 })]);
    expect(s.all.map((x) => x.tr)).toEqual(['b', 'c', 'a']);
  });
  it('sorts once a visit: the shelves are worked out when the covers come, and a cover played stays where it was until the next visit', () => {
    expect(read('MineCovers.tsx')).toMatch(/useMemo\(\(\) => shelvesOf\(covers\), \[covers\]\)/);
    expect(read('App.tsx')).toMatch(/void mineTiffins\(\)\.then\(\(c\) => \{ if \(on\) setCovers\(c\); \}\); return \(\) => \{ on = false; \}; \}, \[loaded, tab, sheetOf, me\?\.person\?\.email\]\);/);
  });
  it('lays the shelves one above the other on one screen, each going sideways, and folds a shelf with nothing in it', () => {
    const css = read('styles.css'), tsx = read('MineCovers.tsx');
    expect(css).toMatch(/\.covers \{ position: absolute; inset: 0; overflow: hidden; \}/);
    expect(css).toMatch(/\.mshelf-row \{[^}]*overflow-x: auto; overflow-y: hidden;[^}]*scroll-snap-type: x mandatory;[^}]*overscroll-behavior-x: contain;/);
    expect(tsx).toMatch(/\.filter\(\(\[, list\]\) => list\.length\)/);
    for (const name of ['New', 'Continue', 'All']) expect(tsx).toContain(`'${name}'`);
  });
  it("draws how far the person is in a tiffin under its picture, never on it", () => {
    const css = read('styles.css');
    expect(css).toMatch(/\.cover-segs \{[^}]*flex: none;/);
    expect(css).not.toMatch(/\.cover-segs \{[^}]*position: absolute/);
    expect(read('MineCovers.tsx')).toMatch(/<i className="cover-face"[^>]*>[^\n]*<\/i>\s*<span className="cover-tag">[\s\S]*className="cover-segs"/);
  });
});
