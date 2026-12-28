import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { dayName } from '../web/src/dates.js';
import { aroundOf, BOARD_GAP, BOARD_NAME, boardsIn, boardsOf, cardOf, cutOf, dotsOf, gridOf, inOrder, kinOf, laidWall, shelvesOf, TILE_GAP, tilesOf, wallOf } from '../web/src/shelves.js';

const DAY = 24 * 3600_000;

const read = (f: string) => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
/** Mine's shelves and the grid they open into. */
const both = () => read('MineCovers.tsx') + read('CoverGrid.tsx');
const c = (tr: string, o: { count?: number; seen?: number; latest?: number; group?: { name: string; at: number } } = {}) => ({ tr, count: 1, seen: 0, latest: 0, ...o });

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
  it('says each one\'s day under its name, or that a change of it is not kept yet, and no day or shelf over a card', () => {
    expect(read('MineCovers.tsx').match(/day: c\.yours \? 'Not kept yet' : (c\.spun \? `Spin-off · \$\{dayName\(c\.latest\)\}` : )?dayName\(c\.latest\)/g)).toHaveLength(2);
    expect(read('CoverGrid.tsx')).toMatch(/<span className="cover-name"><Named t=\{c\.name\} \/><\/span>\{c\.ai && [^\n]*\{\(c\.ai \|\| c\.day\) && <span className="cover-day">\{c\.ai \? AT\[c\.ai\.has\] : c\.day\}<\/span>\}/);
    expect(read('MineCovers.tsx')).not.toMatch(/<h2/);
  });
  it('sorts as the covers come, and a cover played stays where it was until they come again', () => {
    expect(read('MineCovers.tsx')).toMatch(/useMemo\(\(\) => shelvesOf\(covers\), \[covers\]\), groups = useMemo\(\(\) => boardsIn\(covers\), \[covers\]\)/);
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
    expect(tsx).toMatch(/\{put\.map\(\(\{ c, wide: w \}\) => \(c \? w \? wide\(c\) : show\(c\) : given\[0\]!\)\)/);
    expect(tsx).toMatch(/const more = list\.length > holds \|\| groups\.length > 0;/);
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
    expect(both()).toMatch(/dotsOf\(n, at, Math\.floor\(w \/ 44\)\)/);
    expect(read('styles.css')).toMatch(/\.mgrid-dots \{[^}]*flex-wrap: nowrap/);
  });
});

// Owner 12-24 ("layout of mine is the worst") and 12-25 ("쓸데없이 너무커"): a tiffin of three stood as three posters, first with an
// empty band under them, then with the rest of Mine as small cards around them.
describe('a tiffin laid out', () => {
  const ROOMS = [[1403, 902], [1896, 994], [2536, 1304], [1256, 554], [1000, 682], [810, 1108], [645, 865], [366, 700], [351, 540]] as const;
  it('stands its chapters and the tiffins around it at one size, no poster among them, and they fill the screen', () => {
    for (const [w, h] of ROOMS) for (const n of [1, 2, 3, 5]) {
      const g = aroundOf(w, h, n, 200)!, at = `${n} on ${w}x${h}: ${JSON.stringify(g)}`, natural = g.rows * cardOf(w, g.cols, 44) + (g.rows - 1) * 10, card = (w - (g.cols - 1) * 10) / g.cols;
      expect(Math.max(0, h - natural) / h, at).toBeLessThan(0.17);
      expect(natural / h, at).toBeLessThanOrEqual(1.24);
      expect(card, at).toBeGreaterThanOrEqual(100); expect(card, at).toBeLessThanOrEqual(200);
      expect(g.cols * g.rows, at).toBeGreaterThan(n);
    }
  });
  it('leaves a long tiffin and one with none around it to the grid of pages', () => {
    expect(aroundOf(1403, 902, 46, 200)).toBeNull();
    expect(aroundOf(1403, 902, 3, 0)).toBeNull();
  });
  it('draws one line between its chapters and the others, whichever place the chapters end in', () => {
    const cuts = (n: number, cols: number, of: number) => Array.from({ length: of - n }, (_, i) => cutOf(n + i, n, cols) ?? '-').join(' ');
    expect(cuts(2, 4, 8)).toBe('l - t t - -');
    expect(cuts(4, 4, 12)).toBe('t t t t - - - -');
    expect(cuts(6, 4, 12)).toBe('lt t t t - -');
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
    expect(tsx).toMatch(/c\.count > 1\n\s*\? \{[^\n]*faces: c\.faces\.map\([^\n]*go: \(\) => setLaid\(c\.tr\) \}\n\s*: \{[^\n]*faces: \[faceOf\(c, c\.subject\)\], page: pageOfCover\(c\), go: \(\) => onCover\(c\), /);
  });
  it('one work in its versions is its latest on the others of its line; its name plays it with the line under it and never lays them out', () => {
    expect(tsx).toMatch(/\.\.\.\(c\.lined \? \{ lined: true, all: \(from\) => onLine\(pageOfCover\(c\), from\), \.\.\.\(c\.pile \? \{ pile: c\.pile \} : \{\}\) \} : \{\}\)/);
    expect(tsx).toMatch(/const cover = laid \? covers\.find\(\(c\) => c\.tr === laid && !c\.lined\) : undefined;/);
    expect(read('App.tsx')).toMatch(/onLine=\{\(p\) => lineUnder\(p, 'mine'\)\}/);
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

// Owner 12-24 ("layout of mine is the worst") and 12-25 ("맨 위의 노출되는게 쓸데없이 너무커"): cards of one size, and nothing over them.
describe('Mine not grouped is one wall that fills the screen', () => {
  const ROOMS = [[1403, 864], [1896, 956], [1256, 516], [1000, 644], [810, 1070], [645, 827], [366, 720], [366, 640], [351, 543], [406, 731], [442, 554]] as const;
  it('of cards of one size, line after line, on a phone as on a computer', () => {
    for (const [w, h] of ROOMS) {
      const g = wallOf(w, h, 239), at = `${w}x${h}: ${JSON.stringify(g)}`, tall = g.rows * (cardOf(w, g.cols, 60) + 10) - 10;
      expect(tall / h, at).toBeLessThanOrEqual(w < 600 ? 1.24 : 1.18);
      expect((h - tall) / h, at).toBeLessThan(0.17);
      expect(g.holds, at).toBe(g.cols * g.rows);
      if (w < 600) expect(g.cols, at).toBeLessThanOrEqual(4);
    }
    expect(wallOf(366, 720, 239)).toEqual({ cols: 3, rows: 3, holds: 9 });
    expect(read('styles.css')).not.toMatch(/\.mshelf[^{]*:first-child \{ grid-area/);
  });
  // Owner 12-26: what belongs together lies together, apart from what does not.
  it('a work with others behind it takes two places, so what belongs together lies together, and every line is full', () => {
    const lay = (s: string, cols: number, rows: number): string => { const { put, rest } = laidWall([...s], (c) => c === c.toUpperCase(), cols, rows); return put.map((x) => (x.wide ? x.c + x.c : x.c)).join('') + '|' + rest.join(''); };
    expect(lay('Aab', 3, 1)).toBe('AAa|b'); expect(lay('aBcD', 3, 2)).toBe('aBBcDD|');
    // One place left: the next that takes one comes on, and no other changes its turn.
    expect(lay('abCdE', 3, 2)).toBe('abdCCE|');
    // None does, or none near: it stands there as one card on the others.
    expect(lay('ABC', 3, 1)).toBe('AAB|C'); expect(lay('ABCDEFGHk', 3, 1)).toBe('AAB|CDEFGHk');
    for (const cols of [2, 3, 6]) for (const s of ['aAbBcCdDeEfF', 'ABCDEFGHIJKL', 'abcdefghijkl']) { const on = lay(s, cols, 2).split('|')[0]!; expect(on.length, `${s} at ${cols}`).toBe(2 * cols); }
    expect(lay('Ab', 3, 3)).toBe('AAb|'); expect(lay('', 3, 3)).toBe('|');
  });
  it('its picture plays, and what lies behind it opens all of it: its line, or its chapters laid out; each behind it keeps a finger\'s width', () => {
    const tsx = read('MineCovers.tsx'), css = read('styles.css');
    expect(tsx).toMatch(/const wide = [^\n]*page: pageOfCover\(c\), go: \(\) => onCover\(c\), all: c\.lined \? \(from\) => onLine\(pageOfCover\(c\), from\) : \(\) => setLaid\(c\.tr\) \}\);/);
    expect(tsx).toMatch(/const BEHIND = 3;/); expect(css).toMatch(/\.cover\[data-wide\] \{ --w: calc\(50% - 6px\);[^}]*grid-column: span 2; \}/);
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
});

// Owner 12-25: "뭐 내 마음대로 분류가 되는것도 아니고 그러고싶지도 않고 에이전트 시켜서 알아서 묶어줘 이런거 하고싶고".
describe('Mine as the groups their agent made', () => {
  const noon = new Date(2026, 11, 23, 12).getTime(), g = (name: string, at: number) => ({ name, at });
  const covers = [c('koi', { latest: noon, group: g('Nature', 1) }), c('golf', { latest: noon - DAY, group: g('Play', 0) }), c('tide', { latest: noon - 2 * DAY, group: g('Nature', 1) }), c('bread', { latest: noon - 3 * DAY }), ...[4, 5, 6].map((d) => c(`p${d}`, { latest: noon - d * DAY, group: g('Play', 0) }))];
  const said = (cs: typeof covers) => boardsIn(cs).map((b) => `${b.name}: ${b.covers.map((x) => x.tr).join(' ')}`);
  it('what came last, then the groups in the agent\'s order, then what stands in none; each latest first', () => {
    expect(said(covers)).toEqual(['New: koi golf tide bread p4', 'Play: golf p4 p5 p6', 'Nature: koi tide', 'Other: bread']);
    expect(said(covers.filter((x) => x.tr !== 'bread')).at(-1)).toBe('Nature: koi tide');
    expect(said(covers.map((x) => ({ ...x, latest: noon })))[0]!.split(' ')).toHaveLength(8);
  });
  it('a group named as one of tiffin\'s own boards is a board of its own', () => {
    const keys = boardsIn([c('a', { group: g('New', 0) }), c('b', { group: g('Other', 1) }), c('d')]).map((b) => b.key);
    expect(new Set(keys).size).toBe(4);
  });
  it('no board until there is a group: Mine is the wall', () => { expect(boardsIn(covers.map(({ group: _, ...x }) => x))).toEqual([]); });
  it('a tiffin laid out stands among its group, or all of Mine where it is alone or in none', () => {
    expect(kinOf(covers, 'koi').map((x) => x.tr)).toEqual(['koi', 'tide']);
    expect(kinOf(covers, 'bread')).toHaveLength(7); expect(kinOf(covers, undefined)).toHaveLength(7);
    expect(kinOf([c('x', { group: g('One', 0) }), c('y')], 'x')).toHaveLength(2);
  });
  const ROOMS = [[1403, 885], [1896, 977], [2536, 1290], [1256, 537], [1000, 665], [810, 1091], [645, 848], [366, 741], [351, 564], [406, 752], [442, 575]] as const;
  it('every board is one size, whole on the screen, and its pictures can be tapped', () => {
    for (const [w, h] of ROOMS) for (const n of [2, 3, 5, 8, 13, 26]) {
      const b = boardsOf(w, h, n), at = `${n} on ${w}x${h}: ${JSON.stringify(b)}`;
      expect(b.rows * b.h + (b.rows - 1) * BOARD_GAP, at).toBeLessThanOrEqual(h + 0.5);
      expect(b.cols * b.w + (b.cols - 1) * BOARD_GAP, at).toBeLessThanOrEqual(w + 0.5);
      // Nothing takes the screen: never more than half of it, from three boards up.
      if (n > 2) expect((b.w * b.h) / (w * h), at).toBeLessThan(0.5);
      for (const k of [1, 2, 3, 4, 9, 40]) {
        const t = tilesOf(b.w, b.h - BOARD_NAME, k), small = t.cols ? (b.w - t.big - t.cols * TILE_GAP) / t.cols : b.w;
        expect(t.holds, at).toBeLessThanOrEqual(k);
        expect(Math.min(t.big, small, (b.h - BOARD_NAME - TILE_GAP) / 2), `${k} in ${at}`).toBeGreaterThanOrEqual(44);
      }
    }
  });
  it('twelve groups and what came last are all on a computer\'s screen at once, six on a phone\'s', () => {
    const own = boardsOf(1403, 885, 13); expect(own.cols * own.rows).toBeGreaterThanOrEqual(13);
    const phone = boardsOf(366, 697, 13); expect([phone.cols, phone.rows]).toEqual([2, 3]);
  });
  it('a cover on a board does what it does on the wall, its name opens the board, and more boards are a page beside with its buttons', () => {
    const tsx = read('Boards.tsx');
    expect(tsx).toMatch(/aria-label=\{c\.label\} onClick=\{c\.go\}/);
    expect(tsx).toMatch(/className="mboard-name tap"[^\n]*aria-label=\{`\$\{name\}, \$\{n\}`\} onClick=\{go\}/);
    expect(tsx).toMatch(/<Dots n=\{pages\.length\}/);
    expect(read('MineCovers.tsx')).toMatch(/cards: front\(g\)\.map\(show\)/);
    expect(read('styles.css')).toMatch(/\.mboards-pages \{[^}]*overscroll-behavior-x: contain; touch-action: pan-x;/);
  });
  it('the ask is copied for their own agent, and gone once every tiffin of theirs stands in a group', () => {
    const tsx = read('MineCovers.tsx');
    expect(tsx).toMatch(/const ASK = '[^']*my_tiffins[^']*group_tiffins[^']*';/);
    expect(tsx).toMatch(/covers\.some\(\(c\) => c\.own && !c\.group\)/);
    expect(tsx).toMatch(/copySoon\(Promise\.resolve\(ASK\)\)\.then\(setCopied\)/);
  });
  it('finds the work just left on the wall, in its group laid out, or among every one of them', () => {
    expect(read('MineCovers.tsx')).toMatch(/laidOn\([^\n]*, \(row\) => \(!boards\.length \? holds : row === 'new' \? 1 : 0\)\);/);
  });
});
