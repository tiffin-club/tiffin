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
  it('features its newest page not yet read, full screen at its top, and then every page in big cards', () => {
    const lounge = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(featuredOf(lounge, {})?.id).toBe('a');
    expect(featuredOf(lounge, { a: 1 })?.id).toBe('b');
    expect(featuredOf(lounge, { a: 1, b: 2, c: 3 })?.id).toBe('a');
    expect(featuredOf([], {})).toBeUndefined();
    const css = read('styles.css');
    expect(css).toMatch(/\.slot\[data-hero\] \.card \{ height: 100dvh; aspect-ratio: auto; border-radius: 0;/);
    expect(css).toMatch(/\.shelf \{ grid-template-columns: repeat\(auto-fill, minmax\(min\(100%, 280px\), 1fr\)\); gap: 20px 16px; \}/);
    expect(css).not.toMatch(/minmax\(100px, 1fr\)/);
    expect(read('Strip.tsx')).toMatch(/\{featured && <section className="shelf" aria-label="Featured" data-shelf="featured">\{card\(featured, 'lounge', true\)\}<\/section>\}/);
  });
  it('names each page under its card, never over the picture, but for the featured one at its foot', () => {
    expect(read('Strip.tsx')).toMatch(/className="card tap"[\s\S]{0,1400}?\/>\}<\/button>\s*(?:\{pager && hero && <InPlace[^\n]*\}\s*)?(?:\{hero && <i className="card-shade" \/>\}\s*)?(?:\{pager && hero && p\.cover && <span className="still-on"[^\n]*\}\s*)?<span className="card-name">[^\n]*\{p\.title\}(?:\{hero && picked === p\.id [^\n]*\})?<\/span>/);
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
    expect(read('styles.css')).toMatch(/\.tabs\[data-tab='mine'\] \.thumb \{ transform: translateX\(88px\); \}/);
  });
  it('turns only from the pill: no sweep, overscroll or edge reaches it', () => {
    const app = read('App.tsx');
    expect(app).toMatch(/onTab=\{\(t\) => \{ if \(closed\) unshut\(\); setFocused\(null\); setTab\(t === 'lounge' \|\| t === 'living' \? t : 'mine'\); \}\}/);
    expect(read('Strip.tsx')).not.toMatch(/onTouch|addEventListener|setTab/);
    // The sixth only leaves Living where the place has none (living.ts).
    expect(app.match(/setTab\(/g)?.length).toBeLessThanOrEqual(6);
  });
  it("a card's quick-tap menu holds the card's own rows alone, and a light featured page keeps the header readable", () => {
    const more = read('More.tsx');
    expect(more).toMatch(/\{head\}[\s\S]*?\{from !== 'card' && <>[\s\S]*?Favorite[\s\S]*?<HideRow[\s\S]*?Delete/);
    const css = read('styles.css');
    expect(css).toMatch(/\.slot\[data-hero\]::before \{[^}]*linear-gradient\(rgba\(0, 0, 0, \.5\), transparent\)/);
    expect(css).toMatch(/\.slot\[data-hero\]::after \{[^}]*rgba\(0, 0, 0, \.72\)/);
    expect(css).toMatch(/\.slot\[data-hero\] \.card-name \{ z-index: 2;/);
  });
  it('loads the work on screen alone until it has drawn, on a first visit too, where no Lounge was kept to open on (review 12-23)', () => {
    const strip = read('Strip.tsx');
    // It hung on `opening`, which is off for a newcomer: their first two works were asked for in the same moment.
    expect(strip).toMatch(/upTo=\{upTo\} onDrawn=\{\(staged\) => came\(staged === 0 \? 1 : staged === 1 \? AFTER : BEHIND\)\}/);
    // The 4 s it may take run from when there are works, not from an empty stage.
    expect(strip).toMatch(/if \(!here\) return; const t = \[setTimeout\(\(\) => came\(1\), 4000\), setTimeout\(\(\) => came\(AFTER\), 8000\), setTimeout\(\(\) => came\(BEHIND\), 12000\)\];/);
  });
  it('shows the Lounge one work at a time, turned to the next as the person chose, and names the other face Mine', () => {
    expect(read('App.tsx')).toMatch(/<Strip key=\{home\} pager opening=\{opening\} quiet=\{[^}]*\} turn=\{pageTurn\} magazines=\{endlessMags\} onTurn=\{\(\) => \{ setRailUp\(false\); setOpening\(false\); \}\} since=\{since\} picked=\{railOn \? pick\?\.id : undefined\} leaving=\{!railUp\} onMaker=\{setMaker\} featured=\{featured\}/);
    expect(read('Strip.tsx')).toMatch(/<Leaves turn=\{turn\} way="down" axisOnly onMove=\{onTurn\}/);
    expect(read('Strip.tsx')).toMatch(/card\(p, 'lounge', true\)/);
    const css = read('styles.css');
    expect(css).toMatch(/\.strip\[data-pager\] \{[^}]*overflow: hidden; touch-action: none;/);
    expect(read('Header.tsx')).toMatch(/onTab\('mine'\)\}>Mine<\/button>/);
  });
  it("shows each of the person's own pages' views and remixes in Mine, its Lounge copy's counted in", () => {
    const routes = readFileSync(new URL('../src/store/routes.ts', import.meta.url), 'utf8');
    expect(routes).toMatch(/copyIdOf\(id\)/);
    expect(routes).toMatch(/tally\('page_views'\), tally\('kept_pages'\)/);
    expect(routes).toMatch(/owned\.has\(x\.id\) \? \{ views: views\.get\(x\.id\) \?\? 0, remixes: remixes\.get\(x\.id\) \?\? 0 \}/);
    expect(read('Strip.tsx')).toMatch(/p\.views !== undefined && <span className="card-count"/);
  });
});
