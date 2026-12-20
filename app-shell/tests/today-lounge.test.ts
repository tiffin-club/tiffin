import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { archiveOf, readOf, todayOf } from '../web/src/today.js';
import { afterTab, cubeAngle, cubeTransform, faceTransform } from '../web/src/cube.js';

/*
 * Owner 2026-12-20: "마인 라운지 개념보다는 투데이 … 봤던것만 맨날보는 느낌이고 라운지 너무 작은 이미지라 아예 안들어옴". The home is
 * Today (one page at a time, full screen, unread first, the Lounge's new pages woven in) and the Lounge (the earlier Mine's
 * big cards, with what Today read in its archive and the person's own after it). The cube turns between them only when the
 * pill is pressed ("위에 버튼 누를때만"); it kept turning by itself on a sweep, and that was the problem.
 */
const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');

describe('Today', () => {
  const mine = [{ id: 'm1' }, { id: 'm2' }, { id: 'kept' }], lounge = [{ id: 'l1' }, { id: 'kept' }, { id: 'l2' }, { id: 'l3' }];
  it('puts the unread first, the person\'s own and the Lounge\'s in turn, each page once', () => {
    expect(todayOf(mine, lounge, {}).map((p) => p.id)).toEqual(['m1', 'l1', 'm2', 'l2', 'kept', 'l3']);
  });
  it('puts what was read after, so it is never empty, and fills with the Lounge for a person with nothing of their own', () => {
    expect(todayOf(mine, lounge, { m1: 1, l1: 2 }).map((p) => p.id)).toEqual(['m2', 'l2', 'kept', 'l3', 'm1', 'l1']);
    expect(todayOf([], lounge, {}).map((p) => p.id)).toEqual(['l1', 'kept', 'l2', 'l3']);
  });
  it('keeps what was read on this device, and begins again from something kept badly', () => {
    expect(readOf('{"m1":5}')).toEqual({ m1: 5 });
    expect(readOf('{')).toEqual({});
    expect(readOf(null)).toEqual({});
  });
  it('counts a page read once it has played in Today as long as a view', () => {
    const app = read('App.tsx');
    expect(app).toMatch(/setRead\(\(r\) => \(r\[id\] \? r : \{ \.\.\.r, \[id\]: Date\.now\(\) \}\)\); \}, VIEWED_AFTER\);/);
    expect(app).toMatch(/const today = useMemo\(\(\) => todayOf\(mine, lounge, readThen\.current\), \[mine, lounge\]\);/);
  });
});

describe('the Lounge', () => {
  it('keeps what Today read, the latest first', () => {
    expect(archiveOf([{ id: 'a' }, { id: 'b' }, { id: 'c' }], { a: 1, c: 3 }).map((p) => p.id)).toEqual(['c', 'a']);
  });
  it('is what is shared, then what was read, then the person\'s own, all in big cards', () => {
    const app = read('App.tsx'), css = read('styles.css');
    expect(app).toMatch(/\[\{ id: 'lounge', pages: lounge \}, \{ id: 'read', label: 'Read', pages: archiveOf\(line, read\) \}, \{ id: 'yours', label: 'Yours', pages: mine \}\]/);
    expect(css).toMatch(/\.shelf \{ grid-template-columns: repeat\(auto-fill, minmax\(min\(100%, 280px\), 1fr\)\); gap: 20px 16px; \}/);
    expect(css).not.toMatch(/minmax\(100px, 1fr\)/);
  });
  it('names each page under its card, never over the picture', () => {
    expect(read('Strip.tsx')).toMatch(/className="card tap"[\s\S]{0,400}?\/>\s*<span className="card-name">\{p\.title\}<\/span>/);
  });
});

describe('the cube between them', () => {
  it('turns a quarter from Today to the Lounge, and lies flat at rest', () => {
    expect(cubeAngle('mine')).toBe(0);
    expect(cubeAngle('lounge')).toBe(-90);
    expect(cubeTransform(true, -90)).toBe('none');
    expect(cubeTransform(false, -90)).toBe('translateZ(-50cqw) rotateY(-90deg)');
    expect(faceTransform(true, true, 'lounge')).toBe('none');
    expect(afterTab({ tab: 'lounge', drawn: 'mine', turning: false, leaning: false })).toBe('turn');
  });
  it('turns only from the pill: no sweep, overscroll or edge reaches it', () => {
    const app = read('App.tsx');
    expect(app).toMatch(/onTab=\{\(t\) => \{ if \(closed\) unshut\(\); setFocused\(null\); setTab\(t === 'lounge' \? 'lounge' : 'mine'\); \}\}/);
    // Today's pages get no sideways lane (Pages `rail`), so a sweep across a page never leaves Today.
    const todayPages = app.match(/<Pages axis=\{todayFocus \? 'x' : 'y'\}[\s\S]*?\/>/)?.[0] ?? '';
    expect(todayPages).not.toMatch(/\brail=|onBeyond=|stow=/);
    expect(app.match(/setTab\(/g)?.length).toBeLessThanOrEqual(6);
    expect(read('Strip.tsx')).not.toMatch(/onTouch|onPointer|addEventListener/);
  });
  it('the pill names Today and the Lounge, and marks where you are', () => {
    const header = read('Header.tsx');
    expect(header).toMatch(/onClick=\{\(\) => onTab\('mine'\)\}>Today<\/button>/);
    expect(header).toMatch(/aria-current=\{tab === 'mine' \? 'location' : undefined\}/);
  });
});
