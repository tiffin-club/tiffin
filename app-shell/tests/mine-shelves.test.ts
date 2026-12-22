import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { cardOf, dotsOf, gridOf, lastVisit, shelvesOf } from '../web/src/shelves.js';

const DAY = 24 * 3600_000;

const read = (f: string) => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
/** Mine's shelves and the grid they open into. */
const both = () => read('MineCovers.tsx') + read('CoverGrid.tsx');
const c = (tr: string, o: { count?: number; seen?: number; fresh?: boolean; latest?: number; began?: number } = {}) => ({ tr, count: 1, seen: 0, fresh: false, latest: 0, began: 0, ...o });

/*
 * Mine as three shelves (the Mine redesign, C2): New, what came to the person since they last looked; Continue, a tiffin
 * they started and did not finish; All, every tiffin in an order that never moves.
 */
describe('Mine as New, Continue and All', () => {
  // P1-7 and P2-18 (audit 12-21): New held 18 and Continue 3, and all 21 came again in All. One tiffin stands on one
  // shelf, Continue before New before All; New is only what came since the last visit.
  it('New is a tiffin not yet begun whose latest chapter came since the last visit, newest first', () => {
    const s = shelvesOf([c('a', { fresh: true, latest: 11 }), c('b', { fresh: false, latest: 19 }), c('c', { fresh: true, latest: 15 }), c('old', { fresh: true, latest: 9 })], 10);
    expect(s.fresh.map((x) => x.tr)).toEqual(['c', 'a']);
  });
  it('Continue is a tiffin begun and not finished, a new chapter in it or not, newest first', () => {
    const s = shelvesOf([c('a', { count: 3, seen: 1, latest: 2 }), c('b', { count: 3, seen: 3 }), c('c', { count: 3, seen: 1, fresh: true, latest: 20 }), c('d', { count: 4, seen: 2, latest: 7 }), c('e', { count: 2 })], 10);
    expect(s.going.map((x) => x.tr)).toEqual(['c', 'd', 'a']);
  });
  it('All is every other tiffin, by when it began, newest first: what happens in it never moves it', () => {
    const s = shelvesOf([c('a', { began: 1, latest: 99, fresh: true }), c('b', { began: 3 }), c('c', { began: 2 }), c('d', { began: 4, count: 2, seen: 1 })], 10);
    expect(s.all.map((x) => x.tr)).toEqual(['b', 'c']);
  });
  it('stands each tiffin on one shelf only', () => {
    const all = Array.from({ length: 40 }, (_, i) => c(`t${i}`, { count: 1 + (i % 4), seen: i % 3, fresh: i % 2 === 0, latest: i, began: i }));
    const s = shelvesOf(all, 20);
    const trs = [...s.going, ...s.fresh, ...s.all].map((x) => x.tr);
    expect(new Set(trs).size).toBe(40);
    expect(trs).toHaveLength(40);
  });
  it('a visit is a launch of the app: the last one is read once, and this one kept for the next', () => {
    const store = new Map<string, string>([['tiffin.mine.at', '1000']]);
    const s = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    expect(lastVisit(s, 5000)).toBe(1000);
    expect(store.get('tiffin.mine.at')).toBe('5000');
    // The first visit, with none before it: a week back.
    expect(lastVisit({ getItem: () => null, setItem: () => {} }, 8 * DAY)).toBe(DAY);
  });
  it('sorts once a visit: the shelves are worked out when the covers come, and a cover played stays where it was until the next visit', () => {
    expect(read('MineCovers.tsx')).toMatch(/useMemo\(\(\) => shelvesOf\(covers, SINCE\), \[covers\]\)/);
    expect(read('App.tsx')).toMatch(/void mineTiffins\(\)\.then\(\(c\) => \{ if \(on\) setCovers\(c\); \}\); return \(\) => \{ on = false; \}; \}, \[loaded, tab, sheetOf, me\?\.person\?\.email\]\);/);
  });
  it('lays the shelves one above the other on one screen, each going sideways, and folds a shelf with nothing in it', () => {
    const css = read('styles.css'), tsx = both();
    expect(css).toMatch(/\.covers \{ position: absolute; inset: 0; overflow: hidden; \}/);
    expect(css).toMatch(/\.mshelf-row \{[^}]*overflow-x: auto; overflow-y: hidden;[^}]*scroll-snap-type: x mandatory;[^}]*overscroll-behavior-x: contain;/);
    expect(tsx).toMatch(/\.filter\(\(\[, list\]\) => list\.length\)/);
    for (const name of ['New', 'Continue', 'All']) expect(tsx).toContain(`'${name}'`);
  });
  it('says how many a tiffin holds, and where Continue goes on, beside its name under the picture', () => {
    const tsx = both();
    expect(tsx).toMatch(/<span className="cover-tag">[^\n]*className="cover-n">\{c\.count\}/);
    expect(tsx).toContain('count: `${c.at}/${c.count}`');
  });
});

// P1-8 and P2-20 (audit 12-21): All was one row 11,571 px wide that a mouse could not reach the end of, and Mine stopped
// at 60 tiffins without a word. A shelf shows twelve; a shelf with more opens as a grid of pages, a button a page.
describe('a shelf of more than twelve', () => {
  it('shows twelve on the shelf, and its name opens every one of them', () => {
    const tsx = both();
    expect(tsx).toMatch(/list\.slice\(0, SHELF\)/);
    expect(tsx).toMatch(/const SHELF = 12;/);
    expect(tsx).toMatch(/list\.length > SHELF/);
  });
  it('lays them out as pages of a grid that fits the screen: three across on a phone, more on a wide screen, whole cards only', () => {
    expect(gridOf(366, 700)).toEqual({ cols: 3, rows: 3 });
    expect(gridOf(1416, 760)).toEqual({ cols: 8, rows: 2 });
    expect(gridOf(0, 0)).toEqual({ cols: 2, rows: 1 });
  });
  it('turns its pages by a button each, the arrow keys, and Escape goes back to the shelves (a button for every gesture)', () => {
    const tsx = both();
    expect(tsx).toMatch(/aria-label=\{`Page \$\{i \+ 1\}`\}/);
    expect(tsx).toMatch(/ArrowRight/);
    expect(tsx).toMatch(/Escape/);
    expect(tsx).toMatch(/aria-label="Back" onClick=\{onBack\}/);
  });
  it('stands few cards larger: as few across as hold them all on one page', () => {
    expect(gridOf(366, 660, 2, 44)).toEqual({ cols: 2, rows: 2 });
    expect(gridOf(366, 660, 9, 44).cols).toBe(3);
    // No card taller than its picture's shape: a stretched one cut the picture's sides off.
    expect(cardOf(366, 2, 44)).toBeCloseTo(178 / 0.7 + 44);
    expect(both()).toMatch(/minmax\(0, \$\{cardOf\(size\.w - 24, cols, below\)\}px\)/);
    expect(gridOf(1416, 760, 3, 44)).toEqual({ cols: 3, rows: 1 });
  });
  // Staging 12-21: the owner's 103 tiffins made 18 pages, and their dots wrapped into three rows that took a row of covers.
  it('keeps its dots on one line: as many as fit, the page shown among them, sliding as the pages turn', () => {
    expect(dotsOf(18, 0, 8)).toEqual([0, 8]);
    expect(dotsOf(18, 9, 8)).toEqual([5, 13]);
    expect(dotsOf(18, 17, 8)).toEqual([10, 18]);
    expect(dotsOf(3, 1, 8)).toEqual([0, 3]);
    expect(both()).toMatch(/dotsOf\(pages\.length, at, Math\.floor\(size\.w \/ 44\)\)/);
    expect(read('styles.css')).toMatch(/\.mgrid-dots \{[^}]*flex-wrap: nowrap/);
  });
});

// Owner 12-22: 40 works stood behind one picture that played one of them ("안 보이는 것들이 너무 많아 … 구분이 좀 이상해").
describe('what a card in Mine does is what it shows', () => {
  const tsx = both();
  it('one picture plays it; several are a tiffin of several, laid out by a tap', () => {
    expect(tsx).toMatch(/c\.count > 1\n\s*\? \{[^\n]*faces: c\.faces\.map\([^\n]*go: \(\) => setLaid\(c\.tr\) \}\n\s*: \{[^\n]*faces: \[faceOf\(c, c\.subject\)\], go: \(\) => onCover\(c\) \}/);
  });
  it('Continue shows the one chapter left off and plays it; its name lays the tiffin out, 44 px tall', () => {
    expect(tsx).toMatch(/const going =[^\n]*faces: \[faceOf\(c, c\.title\)\], go: \(\) => onCover\(c\), all: \(\) => setLaid\(c\.tr\)/);
    expect(read('styles.css')).toMatch(/\.cover-all::after \{ content: ''; position: absolute; inset: -18px 0 -8px; \}/);
  });
  it('leaves the keys to Focus while it plays over a grid, and closes a grid on the system back', () => {
    expect(tsx).toMatch(/if \(!awake \|\| under\) return;/);
    expect(tsx).toMatch(/here \? backCloses\(onBack\) : undefined/);
  });
  it('fetches only the pictures of the page shown and those beside it', () => {
    expect(tsx).toMatch(/Math\.abs\(i - at\) < 2 && page\.map/);
  });
});
