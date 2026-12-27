import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { barOf } from '../web/src/chaptercount.js';
import { around, besideOf, entryOf } from '../web/src/mine-open.js';

/*
 * Owner 12-22: 38 nameless segments along the top of Focus said neither which work was playing nor where the next one was; a
 * tiffin's end jumped to the last work of another with no word, and back was not where he had been.
 */
const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
const app = read('App.tsx'), place = read('Place.tsx'), css = read('styles.css');
const cs = ['a', 'b', 'c', 'd'].map((id) => ({ id }));

describe('a turn past a tiffin\'s end', () => {
  it('lands on the chapter the next tiffin was left on, and its line begins there: straight back leads out again', () => {
    expect(entryOf(cs, { id: 'b', seen: 2, count: 4 }, 1)).toEqual({ line: [{ id: 'b' }, { id: 'c' }, { id: 'd' }], id: 'b' });
    expect(entryOf(cs, { id: 'b', seen: 2, count: 4 }, -1)).toEqual({ line: [{ id: 'a' }, { id: 'b' }], id: 'b' });
  });
  it('lands on the first of one seen to its end, never on its last going on; on the last going back', () => {
    expect(entryOf(cs, { id: 'd', seen: 4, count: 4 }, 1)).toEqual({ line: cs, id: 'a' });
    expect(entryOf(cs, { id: 'a', seen: 4, count: 4 }, -1)).toEqual({ line: cs, id: 'd' });
    expect(entryOf(cs, { id: 'gone', seen: 1, count: 4 }, 1).id).toBe('a');
  });
  it('goes back to what was on stage as it was, and goes along the shelves as they stood when Focus opened', () => {
    expect(app).toMatch(/if \(focused\.from\?\.step === -step\) return \{ was: focused\.from\.was \};/);
    expect(app).toMatch(/const trail = useMemo\(\(\) => \{ const s = shelvesOf\(covers\);[^\n]*\}, \[focus\]\);/);
  });
  it('is there by touch in a tiffin of one page too: the strips at the sides stand where there is a way on', () => {
    expect(read('Pages.tsx')).toMatch(/\(focus \? pages\.length > 1 \|\| Boolean\(onBeyond\) : hard\)/);
  });
  it('comes on at once at the chapter left, the others joining it; until they come it leads nowhere but straight back', () => {
    expect(app).toMatch(/const now: Focused \| null = c\.count === 1 \|\| c\.seen < c\.count \? \{ line: \[p\], id: p\.id, mine: true, from, coming: c\.count > 1 \} : null;/);
    expect(app).toMatch(/if \(focused\.from\?\.step === -step\) return \{ was: focused\.from\.was \};\n    if \(focused\.coming\) return null;/);
  });
});

describe('the place in Focus', () => {
  it('finds the page on stage among its chapters', () => {
    expect(barOf(cs, 'b')).toEqual({ at: 1, n: 4 });
    expect(barOf(cs, 'z')).toEqual({ at: -1, n: 4 });
  });
  it('stands on no ground of its own: words under the work set back (owner 12-26: the grey panel "도움이 크게 안됨")', () => {
    const rule = css.slice(css.indexOf('\n.place {'), css.indexOf('}', css.indexOf('\n.place {')));
    expect(rule).toContain('display: flex'); expect(rule).not.toMatch(/background|backdrop|box-shadow/);
  });
  it('names the work, its tiffin and its place in it; a tap lays the tiffin out', () => {
    expect(place).toMatch(/const where = line \|\| \(page\.tiffin === \(page\.written \?\? page\.title\) \? '' : page\.tiffin\), count = n > 1 && at >= 0 \? `\$\{at \+ 1\}\/\$\{n\}` : '';/);
    expect(app).toMatch(/<Place page=\{[^\n]*?toldOf\(page\)\} named=\{selfNamed === page\.id\} \{\.\.\.ways\} onMaker=\{\(\) => setMaker\(page\.id\)\} onTurn=\{\(step\) => turner\.current\?\.key\(step\)\} lined=\{Boolean\(lined\)\} onAll=\{lined \? \(\) => lineUnder\(page\) : hasChapters\(many\) \|\| along\.length > 1 \? \(\) => setSheetOf\(true\)/);
  });
  it('has a button each way, 44 px, which says where it leads and shows no picture of it (owner 12-26)', () => {
    expect(css).toMatch(/\.place-way \{[^}]*width: 44px; height: 44px;/);
    expect(place).toMatch(/aria-label=\{label\} title=\{to \? label : undefined\}/);
    expect(place).not.toMatch(/<img/);
  });
  it('comes and goes with the rail: a press of it does not hold it there alone, the keyboard does', () => {
    expect(css).toMatch(/\.app\[data-chrome='off'\] \.place \{ opacity: 0; pointer-events: none;/);
    expect(css).toMatch(/\.app\[data-chrome='off'\] \.place:has\(:focus-visible\) \{ opacity: 1;/);
    expect(css).not.toMatch(/chapter-bar/);
  });
  it('stays while the person goes from work to work, and shows on another tiffin', () => {
    expect(app).toMatch(/\}, \[around, more, said, sheetOf, page\?\.id, up\]\);/);
    expect(app).toMatch(/if \(focus && !came\.current && !\(reel !== null && matchMedia\('\(max-width: 599px\)'\)\.matches\)\) setAround\(\(a\) => a \?\? 'told'\); \}, \[page\?\.tr\]\);/);
  });
});

describe('the tiffins beside', () => {
  it('are, where they stand around it, as many as there is room for, itself left out, the next ones first to be kept', () => {
    const ten = Array.from({ length: 10 }, (_, i) => ({ tr: `t${i}` })), of = (tr: string, k: number) => besideOf(ten, tr, k).map((c) => c.tr).join(' ');
    expect(of('t0', 3)).toBe('t1 t2 t3');
    expect(of('t5', 4)).toBe('t3 t4 t6 t7');
    expect(of('t9', 3)).toBe('t6 t7 t8');
    expect(of('t2', 50)).toBe('t0 t1 t3 t4 t5 t6 t7 t8 t9');
    expect(of('gone', 2)).toBe('t0 t1');
  });
  it('are those around the one playing, itself among them, in the order they stand in', () => {
    const all = Array.from({ length: 40 }, (_, i) => ({ tr: `t${i}` }));
    expect(around(all, 't20', 2).map((c) => c.tr)).toEqual(['t18', 't19', 't20', 't21', 't22']);
    expect(around(all, 't0', 2).map((c) => c.tr)).toEqual(['t0', 't1', 't2']);
    expect(around(all, 'zz')).toEqual([]);
  });
});

// Owner 12-26: the line lay in a window of its own over the work ("디테일하고는 따로놀고"). It stands where the name does, under the work playing.
describe('the line of the work, in the same place', () => {
  it('scrolls in its own box, both ways, and its words keep one height so that the work over them does not jump', () => {
    expect(css).toMatch(/\.vers-map \{[^}]*overflow: auto; overscroll-behavior: contain; touch-action: pan-x pan-y;/);
    expect(css).toMatch(/\.vers-says > p \{ height: 40px;/); expect(css).toMatch(/\.vers-says > div \{ height: 32px;/);
    expect(css).toMatch(/\.vers-says button \{[^}]*width: 44px; height: 44px;/);
  });
  it('is put away by the cards that brought it, by Escape and by the step back, and the work set back stays', () => {
    expect(app).toMatch(/onSpread=\{\(\) => \(lineUp \? lineAway\(\) : lineUnder\(page\)\)\}/);
    expect(app).toMatch(/backCloses\(\(\) => foldNow\.current\?\.\(\)\)/);
  });
});
