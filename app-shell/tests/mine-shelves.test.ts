import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { dayName } from '../web/src/dates.js';
import { aroundOf, cardOf, dotsOf, gridOf, inOrder, shelvesOf, wallOf } from '../web/src/shelves.js';

const DAY = 24 * 3600_000;

const read = (f: string) => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
/** Mine's shelves and the grid they open into. */
const both = () => read('MineCovers.tsx') + read('CoverGrid.tsx');
const c = (tr: string, o: { count?: number; seen?: number; latest?: number } = {}) => ({ tr, count: 1, seen: 0, latest: 0, ...o });

/*
 * What stands in Mine, by upload, latest first (owner 12-23: "올리다 보니까 그게 없구만"): the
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
    // Every card of Mine names its day at each drawing: a formatter made for each held a tap for a quarter of a second.
    const made = vi.spyOn(Date.prototype, 'toLocaleDateString');
    dayName(noon - 3 * DAY, noon);
    expect(made).not.toHaveBeenCalled();
    made.mockRestore();
  });
  it('says each one\'s day under its name, and no day or shelf over a card', () => {
    expect(read('MineCovers.tsx').match(/day: dayName\(c\.latest\)/g)).toHaveLength(2);
    expect(read('CoverGrid.tsx')).toMatch(/<span className="cover-name">\{c\.name\}<\/span>\{c\.day && <span className="cover-day">\{c\.day\}<\/span>\}/);
    expect(read('MineCovers.tsx')).not.toMatch(/<h2/);
  });
  it('sorts as the covers come, and a cover played stays where it was until they come again', () => {
    expect(read('MineCovers.tsx')).toMatch(/useMemo\(\(\) => shelvesOf\(covers, lead\?\.tr\), \[covers, lead\?\.tr\]\)/);
    expect(read('App.tsx')).toMatch(/void mineTiffins\(\)\.then\(\(c\) => \{ if \(on\) setCovers\(c\); \}\); return \(\) => \{ on = false; \}; \}, \[loaded, tab, sheetOf, me\?\.person\?\.email\]\);/);
  });
  it('says how many a tiffin holds, and where Continue goes on, beside its name under the picture', () => {
    const tsx = both();
    expect(tsx).toMatch(/<span className="cover-tag">[^\n]*className="cover-n">\{c\.count\}/);
    expect(tsx).toContain('count: `${c.at}/${c.count}`');
  });
});

// P1-8 and P2-20 (audit 12-21): All was one row 11,571 px wide that a mouse could not reach the end of, and Mine stopped
// at 60 tiffins without a word. With more than its wall holds, Mine opens as a grid of pages, a button a page.
describe('more than the wall holds', () => {
  it('opens as every one of them, by a button that is there only then', () => {
    const tsx = both();
    expect(tsx).toMatch(/list\.slice\(0, holds\)/);
    expect(tsx).toMatch(/const more = list\.length > holds;/);
    expect(tsx).toMatch(/\{more && <button className="mshelf-more tap" type="button" aria-label=\{`All \$\{list\.length\}`\}/);
  });
  it('lays them out as pages of a grid that fits the screen: three across on a phone, more on a wide screen, whole cards only', () => {
    expect(gridOf(366, 656)).toEqual({ cols: 3, rows: 3 });
    expect(gridOf(351, 479)).toEqual({ cols: 3, rows: 2 });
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
    expect(gridOf(1403, 800)).toEqual({ cols: 8, rows: 3 });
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
    expect(tsx).toMatch(/c\.count > 1\n\s*\? \{[^\n]*faces: c\.faces\.map\([^\n]*go: \(\) => setLaid\(c\.tr\) \}\n\s*: \{[^\n]*faces: \[faceOf\(c, c\.subject\)\], page: pageOfCover\(c\), go: \(\) => onCover\(c\) \}/);
  });
  it('A tiffin begun shows the one chapter left off and plays it; its name lays the tiffin out, 44 px tall', () => {
    expect(tsx).toMatch(/const going =[^\n]*faces: \[faceOf\(c, c\.title\)\], page: pageOfCover\(c\), go: \(\) => onCover\(c\), all: \(\) => setLaid\(c\.tr\)/);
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

// Owner 12-24 ("layout of mine is the worst") and 12-25 ("유튜브 틱톡급 ui"): one tiffin on Continue took a third of the screen, on a
// phone too, names of shelves stood over cards in the middle of a line, every card was as large as the next, and names were cut on one line.
describe('Mine is one wall that fills the screen', () => {
  const ROOMS = [[1403, 864], [1896, 956], [1256, 516], [1000, 644], [810, 1070], [645, 827], [366, 720], [366, 640], [351, 543], [406, 731], [442, 554]] as const;
  it('of cards of one size, line after line, on a phone as on a computer', () => {
    for (const [w, h] of ROOMS) for (const lead of [false, true]) {
      const g = wallOf(w, h, 239, lead), at = `${w}x${h}: ${JSON.stringify(g)}`, tall = g.rows * (cardOf(w, g.cols, 60) + 10) - 10;
      expect(tall / h, at).toBeLessThanOrEqual(w < 600 ? 1.24 : 1.18);
      expect((h - tall) / h, at).toBeLessThan(0.17);
      expect(g.holds, at).toBeGreaterThanOrEqual(3);
      if (w < 600) expect(g.cols, at).toBeLessThanOrEqual(4);
    }
  });
  it('the first two wide and two tall, unless the page that just came stands over them all', () => {
    expect(wallOf(366, 720, 239)).toEqual({ cols: 3, rows: 3, big: true, holds: 6 });
    expect(wallOf(366, 720, 239, true)).toEqual({ cols: 3, rows: 3, big: false, holds: 9 });
    expect(read('MineCovers.tsx')).toMatch(/wallOf\([^\n]*, Boolean\(leadPage\)\)/);
    expect(read('styles.css')).toMatch(/\.mshelf\[data-big\] > \.cover:first-child \{ grid-area: span 2 \/ span 2; \}/);
  });
  it('stands few tiffins larger, all of them there', () => {
    for (const [w, h] of ROOMS) for (const n of [1, 2, 3]) expect(wallOf(w, h, n).holds, `${n} on ${w}x${h}`).toBeGreaterThanOrEqual(n);
    const g = wallOf(1403, 850, 4);
    expect((1403 - (g.cols - 1) * 10) / g.cols).toBeGreaterThan(220);
  });
  it('the latest day first, then those begun, then the rest; two of those begun on the wall however many the day brings', () => {
    expect(inOrder({ recent: [1, 2], going: [3], all: [4, 5] }, 6)).toEqual([1, 2, 3, 4, 5]);
    expect(inOrder({ recent: [1, 2, 3, 4, 5], going: [7, 8, 9], all: [] }, 4)).toEqual([1, 2, 7, 8, 9, 3, 4, 5]);
    expect(inOrder({ recent: [1, 2], going: [3], all: [] }, 1)).toEqual([1, 3, 2]);
  });
  it('a name has two lines, and how far into a tiffin the person is stands under its picture, never over it', () => {
    const css = read('styles.css');
    expect(css).toMatch(/\.mgrid:not\(\[data-works\]\)\) \.cover-name \{[^}]*-webkit-line-clamp: 2;[^}]*word-break: keep-all;/);
    expect(css).toMatch(/\.cover\[data-far\] \.cover-all::before \{[^}]*top: -5px;[^}]*height: 3px;/);
    expect(read('MineCovers.tsx')).toContain('far: c.at / c.count');
  });
  it('finds the work just left on the wall, or among every one of them', () => {
    expect(read('MineCovers.tsx')).toMatch(/laidOn\([^\n]*, \(\) => holds\);/);
  });
});
