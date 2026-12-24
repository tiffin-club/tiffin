import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { dayName } from '../web/src/dates.js';
import { aroundOf, cardOf, dotsOf, gridOf, sharesOf, shelvesOf, wallOf } from '../web/src/shelves.js';

const DAY = 24 * 3600_000;

const read = (f: string) => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
/** Mine's shelves and the grid they open into. */
const both = () => read('MineCovers.tsx') + read('CoverGrid.tsx');
const c = (tr: string, o: { count?: number; seen?: number; latest?: number } = {}) => ({ tr, count: 1, seen: 0, latest: 0, ...o });

/*
 * Mine as three shelves (the Mine redesign, C2), by upload, latest first (owner 12-23: "올리다 보니까 그게 없구만"): the
 * latest upload day's tiffins, Continue, All.
 */
describe('Mine by upload day', () => {
  const noon = new Date(2026, 11, 23, 12).getTime();
  it('stands every tiffin of the latest upload day first, newest first, begun or seen or not', () => {
    const s = shelvesOf([c('old', { latest: noon - DAY }), c('a', { latest: noon }), c('b', { latest: noon + 60_000, count: 3, seen: 1 })]);
    expect(s.recent.map((x) => x.tr)).toEqual(['b', 'a']);
    expect(s.all.map((x) => x.tr)).toEqual(['old']);
  });
  // P1-7 (audit 12-21): one tiffin stands on one shelf.
  it('Continue is what of the rest they began and did not finish, All every other one, both latest first', () => {
    const s = shelvesOf([c('t', { latest: noon }), c('done', { count: 2, seen: 2, latest: noon - 3 * DAY }), c('going', { count: 3, seen: 1, latest: noon - 2 * DAY }), c('unseen', { latest: noon - DAY })]);
    expect(s.going.map((x) => x.tr)).toEqual(['going']);
    expect(s.all.map((x) => x.tr)).toEqual(['unseen', 'done']);
  });
  it('holds nothing where Mine does', () => {
    expect(shelvesOf([])).toEqual({ recent: [], going: [], all: [] });
  });
  it('names the day by the device\'s clock, in English', () => {
    expect(dayName(noon - 60_000, noon)).toBe('Today');
    expect(dayName(noon - DAY, noon)).toBe('Yesterday');
    expect(dayName(noon - 2 * DAY, noon)).toBe('Dec 21');
    expect(dayName(new Date(2025, 0, 5).getTime(), noon)).toBe('Jan 5, 2025');
  });
  it('marks each day\'s first tiffin in All with its date, beside its name', () => {
    expect(read('MineCovers.tsx')).toMatch(/const day = dayName\(c\.latest\); return i && dayName\(shelves\.all\[i - 1\]!\.latest\) === day \? card\(c\) : \{ \.\.\.card\(c\), day \};/);
    expect(read('CoverGrid.tsx')).toMatch(/<span className="cover-name">\{c\.name\}<\/span>\{c\.day && <span className="cover-day">\{c\.day\}<\/span>\}/);
  });
  it('sorts as the covers come, and a cover played stays where it was until they come again', () => {
    expect(read('MineCovers.tsx')).toMatch(/useMemo\(\(\) => shelvesOf\(covers, lead\?\.tr\), \[covers, lead\?\.tr\]\)/);
    expect(read('App.tsx')).toMatch(/void mineTiffins\(\)\.then\(\(c\) => \{ if \(on\) setCovers\(c\); \}\); return \(\) => \{ on = false; \}; \}, \[loaded, tab, sheetOf, me\?\.person\?\.email\]\);/);
  });
  it('lays the shelves one above the other on one screen, each going sideways, and folds a shelf with nothing in it', () => {
    const css = read('styles.css'), tsx = both();
    expect(css).toMatch(/\.covers \{ position: absolute; inset: 0; overflow: hidden; \}/);
    expect(css).toMatch(/\.mshelf-row \{[^}]*overflow-x: auto; overflow-y: hidden;[^}]*scroll-snap-type: x mandatory;[^}]*overscroll-behavior-x: contain;/);
    expect(tsx).toMatch(/\.filter\(\(\[, list\]\) => list\.length\)/);
    for (const name of ['Continue', 'All']) expect(tsx).toContain(`'${name}'`);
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
    expect(tsx).toMatch(/list\.slice\(0, shown\(name\)\)/);
    expect(tsx).toMatch(/const SHELF = 12;/);
    expect(tsx).toMatch(/ : SHELF\);/);
  });
  it('lays them out as pages of a grid that fits the screen: three across on a phone, more on a wide screen, whole cards only', () => {
    expect(gridOf(366, 700)).toEqual({ cols: 3, rows: 3 });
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

// Owner 12-24 ("layout of mine is the worst"): on a computer a tiffin of three stood as three posters 461 px wide, an empty band
// under them and the rest of Mine in a line of 72 px stamps; upright on a tablet over half the screen was empty.
describe('a tiffin laid out with room to spare', () => {
  /** What is left empty under the cards, and how much of a picture's foot is cut, for a screen's room. */
  const fit = (w: number, h: number, n: number) => {
    const g = aroundOf(w, h, n, 200)!, natural = g.rows * cardOf(w, g.cols, 24) + (g.rows - 1) * 10;
    return { ...g, left: Math.max(0, h - natural), over: natural / h, small: (w - (g.cols - 1) * 10) / g.cols };
  };
  const ROOMS = [[1403, 902], [1896, 994], [2536, 1304], [1256, 554], [1000, 682], [810, 1108], [645, 865]] as const;
  it('stands its chapters twice as wide and tall as the tiffins around them, and the two fill the screen', () => {
    for (const [w, h] of ROOMS) for (const n of [1, 2, 3]) {
      const g = fit(w, h, n), at = `${n} on ${w}x${h}: ${JSON.stringify(g)}`;
      expect(g.left / h, at).toBeLessThan(0.1);
      expect(g.over, at).toBeLessThanOrEqual(1.18);
      expect(g.small, at).toBeGreaterThan(140); expect(g.small, at).toBeLessThanOrEqual(200);
      // Every chapter whole, and at least two of the others.
      expect(Math.floor(g.rows / 2) * Math.floor(g.cols / 2), at).toBeGreaterThanOrEqual(n);
      expect(g.cols * g.rows - 4 * n, at).toBeGreaterThanOrEqual(2);
    }
  });
  it('stands more chapters in rows of their own over a line, the others filling the rows under it', () => {
    for (const [w, h] of ROOMS.filter(([, h]) => h > 600)) for (const n of [4, 5, 6, 8]) {
      const g = aroundOf(w, h, n, 200), at = `${n} on ${w}x${h}: ${JSON.stringify(g)}`;
      expect(g, at).not.toBeNull();
      if (g!.span === 2) continue;
      expect(g!.own * g!.cols, at).toBeGreaterThanOrEqual(n);
      expect(g!.rows, at).toBeGreaterThan(g!.own);
      expect((h - g!.rows * (cardOf(w, g!.cols, 24) + 10)) / h, at).toBeLessThan(0.15);
    }
  });
  it('leaves the phone, a long tiffin and one with none around it to the grid of pages', () => {
    expect(aroundOf(366, 700, 3, 200)).toBeNull();
    expect(aroundOf(1403, 902, 46, 200)).toBeNull();
    expect(aroundOf(1403, 902, 3, 0)).toBeNull();
  });
  it('fills a wide screen with whole rows, and stands no card wider than a chapter there', () => {
    expect(gridOf(1416, 760)).toEqual({ cols: 8, rows: 3 });
    for (const [w, h] of ROOMS.filter(([w]) => w >= 720)) for (const n of [2, 3, 5]) expect((w - (gridOf(w, h, n, 44).cols - 1) * 10) / gridOf(w, h, n, 44).cols, `${n} on ${w}`).toBeLessThanOrEqual(410);
  });
  it('is one layout in Mine and over the page playing, each tiffin around it named and a tap away', () => {
    expect(read('MineCovers.tsx')).toMatch(/<Laid [^\n]*beside=\{/);
    expect(read('ChapterSheet.tsx')).toMatch(/<Laid [^\n]*beside=\{/);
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

// Owner 12-24 ("layout of mine is the worst"): one tiffin on Continue took a third of a computer's screen, as much as the
// 200 on All, and what a shelf held past the edge was out of a mouse's reach.
describe('Mine with room to spare', () => {
  it('is one wall of cards of one size that fills the screen, and the phone keeps its shelves', () => {
    for (const [w, h] of [[1403, 884], [1896, 976], [1256, 536], [1000, 664], [810, 1090], [645, 847]] as const) {
      const g = wallOf(w, h, 239)!, at = `${w}x${h}: ${JSON.stringify(g)}`, tall = g.rows * (cardOf(w, g.cols, 48) + 10) - 10;
      expect((h - tall) / h, at).toBeLessThan(0.12);
      expect(tall / h, at).toBeLessThanOrEqual(1.18);
      expect(g.cols * g.rows, at).toBeGreaterThanOrEqual(10);
    }
    expect(wallOf(366, 700, 239)).toBeNull();
  });
  it('stands few tiffins larger, all of them there', () => {
    const g = wallOf(1403, 884, 6)!;
    expect(g.cols * g.rows).toBeGreaterThanOrEqual(6);
    expect((1403 - (g.cols - 1) * 10) / g.cols).toBeGreaterThan(220);
  });
  it('gives each shelf the places it needs, All a line of its own at the least, and leaves none empty while there is a card', () => {
    expect(sharesOf(21, 7, [9, 1, 200])).toEqual([9, 1, 11]);
    expect(sharesOf(21, 7, [40, 1, 200])).toEqual([13, 1, 7]);
    expect(sharesOf(21, 7, [1, 0, 200])).toEqual([1, 0, 20]);
    expect(sharesOf(21, 7, [30, 12, 200])).toEqual([11, 3, 7]);
    expect(sharesOf(21, 7, [30, 12, 0])).toEqual([18, 3, 0]);
    expect(sharesOf(21, 7, [2, 12, 3])).toEqual([2, 12, 3]);
  });
  it('opens a shelf by its name, and finds the work just left, by what each shelf shows', () => {
    const tsx = read('MineCovers.tsx');
    expect(tsx).toMatch(/list\.length > shown\(name\)/);
    expect(tsx).toMatch(/laidOn\([^\n]*, shown\);/);
  });
});
