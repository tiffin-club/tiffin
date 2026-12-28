import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { archiveOf, featuredOf, readOf } from '../web/src/read.js';
import { afterTab, cubeAngle, cubeTransform, faceAngle, faceTransform } from '../web/src/cube.js';

/*
 * Owner 2026-12-20, the final structure: "라운지를 먼저 첫 경험으로 들어오고, 이 앱에 들어오면 무조건 라운지 먼저 보고, 내가 올린 거 다
 * 봐야 돼 하면은 자기 프로필로 들어가가지고 보게끔". The app opens on the Lounge, every time: its featured page full screen, then
 * every page in big cards. The person's own lives in the Profile, the cube's other face, which only the pill turns to
 * ("큐브전환은 위에 버튼 누를때만"; it kept turning by itself on a sweep).
 */
const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');

describe('the Lounge, first', () => {
  it('is where the app opens, every time: no setting picks another face', () => {
    const app = read('App.tsx');
    expect(app).toMatch(/const \[tab, setTab\] = useState<Slot>\('lounge'\);/);
    expect(app).not.toMatch(/opensOn|tiffin\.opens/);
    expect(read('Profile.tsx')).not.toMatch(/Opens on/);
  });
  it('begins with its newest page not yet read, the largest, and then every page in rows', () => {
    const lounge = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(featuredOf(lounge, {})?.id).toBe('a');
    expect(featuredOf(lounge, { a: 1 })?.id).toBe('b');
    expect(featuredOf(lounge, { a: 1, b: 2, c: 3 })?.id).toBe('a');
    expect(featuredOf([], {})).toBeUndefined();
    const css = read('styles.css');
    expect(css).toMatch(/\.feed \{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
    expect(css).toMatch(/\.work:first-child \{ grid-column: 1 \/ -1; \}/);
    expect(css).toMatch(/@container lounge \(min-width: 1200px\) \{\n  \.feed \{[^}]*repeat\(5,/);
  });
  it('names each page under its picture, never over it', () => {
    expect(read('Strip.tsx')).toMatch(/<\/Staged\.Provider>\n\s*<\/div>\n\s*\{p\.pile && <Pile className="work-pile"[^\n]*\/>\}\n\s*<div className="work-say">\n\s*<div className="work-words"><b><Named t=\{p\.title\} \/><\/b>/);
  });
});

describe('the Profile', () => {
  it('holds the person\'s uploads, what they saved, and what they read, the latest first', () => {
    expect(read('App.tsx')).toMatch(/\[\{ id: 'uploads', label: 'Uploads', pages: lineOfMagazines\(magazinesOf\(mine\.filter\(\(p\) => !p\.kept\)\)\) \}, \{ id: 'saved', label: 'Saved', pages: mine\.filter\(\(p\) => p\.kept && !p\.key\) \}, \{ id: 'shared', label: 'Shared with you', pages: mine\.filter\(\(p\) => p\.kept && p\.key\) \}, \{ id: 'read', label: 'Read', pages: archiveOf\(line, read\) \}, \{ id: 'remembered'/);
    expect(archiveOf([{ id: 'a' }, { id: 'b' }, { id: 'c' }], { a: 1, c: 3 }).map((p) => p.id)).toEqual(['c', 'a']);
  });
  it('counts a page read once it has been in Focus as long as a view, and keeps it on this device', () => {
    expect(read('App.tsx')).toMatch(/setRead\(\(r\) => \(r\[id\] \? r : \{ \.\.\.r, \[id\]: Date\.now\(\) \}\)\); \}, VIEWED_AFTER\);/);
    expect(readOf('{"a":5}')).toEqual({ a: 5 });
    expect(readOf('{')).toEqual({});
  });
});

describe('the cube between them', () => {
  it('has the Lounge in front and the Profile to its right, as the pill reads', () => {
    expect(faceAngle('lounge')).toBe(0);
    expect(faceAngle('mine')).toBe(90);
    expect(cubeAngle('lounge')).toBe(0);
    expect(cubeAngle('mine')).toBe(-90);
    expect(cubeTransform(true, -90)).toBe('none');
    expect(faceTransform(true, true, 'mine')).toBe('none');
    expect(afterTab({ tab: 'mine', drawn: 'lounge', turning: false, leaning: false })).toBe('turn');
    const header = read('Header.tsx');
    expect(header.indexOf(">Lounge</button>")).toBeLessThan(header.indexOf(">Mine</button>"));
  });
  it('turns only from the pill: no sweep, overscroll or edge reaches it', () => {
    const app = read('App.tsx');
    expect(app).toMatch(/onTab=\{\(t\) => \{ if \(closed\) unshut\(\); setFocused\(null\); setTab\(t === 'lounge' \|\| t === 'living' \? t : 'mine'\); \}\}/);
    expect(read('Strip.tsx')).not.toMatch(/onTouch|setTab/);
    // The sixth only leaves Living where the place has none (living.ts).
    expect(app.match(/setTab\(/g)?.length).toBeLessThanOrEqual(6);
  });
  it("a card's dots open a menu with what the rail holds and the rest of its rows, for no rail stands in the grid", () => {
    const more = read('More.tsx');
    expect(more).toMatch(/\{head\}[\s\S]*?Favorite[\s\S]*?<HideRow[\s\S]*?Delete/);
  });
  it('loads the work on screen alone until it has drawn, on a first visit too, where no Lounge was kept to open on (review 12-23)', () => {
    const strip = read('Strip.tsx');
    // How far a page may load is read from what each card says of itself, and starts at the one on screen (tests/two-ahead.test.ts).
    expect(read('InPlace.tsx')).toMatch(/\[upTo, setUpTo\] = useState\(0\)/);
    for (const f of [strip, read('Reel.tsx')]) { expect(f).toMatch(/\[upTo, said\] = useNear\(\)/); expect(f).toMatch(/upTo=\{upTo\} onNear=\{said\}/); }
    expect(read('InPlace.tsx')).toMatch(/setUpTo\(mayLoad\(near\.current\.values\(\)\)\)/);
  });
  it('scrolls the Lounge under the header, without an end, and names the other face Mine', () => {
    expect(read('App.tsx')).toMatch(/<Strip key=\{home\} opening=\{opening\} quiet=\{[^}]*\} magazines=\{endlessMags\}/);
    expect(read('styles.css')).toMatch(/\.strip \{[^}]*overflow-y: auto; overscroll-behavior: contain; touch-action: pan-y;/);
    expect(read('Header.tsx')).toMatch(/onTab\('mine'\)\}>Mine<\/button>/);
  });
  it("shows each of the person's own pages' views and remixes in Mine, its Lounge copy's counted in", () => {
    const routes = readFileSync(new URL('../src/page/feed.ts', import.meta.url), 'utf8');
    expect(routes).toMatch(/copyIdOf\(id\)/);
    expect(routes).toMatch(/tally\(\), madeFrom\(db, own\)/);
    expect(routes).toMatch(/owned\.has\(x\.id\) \? \{ views: views\.get\(x\.id\) \?\? 0, remixes: remixes\.get\(x\.id\) \?\? 0 \}/);
  });
});
