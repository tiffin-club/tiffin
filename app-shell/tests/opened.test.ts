import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { magazinesOf } from '../web/src/magazine.js';
import { groundOf, keepOf, keptOf, openOn } from '../web/src/opened.js';

// Owner 12-22: opening the app showed a still that stopped, then played, and was another work once the first was read.
const src = (f: string): string => readFileSync(new URL('../web/' + f, import.meta.url), 'utf8');
type Page = { id: string; title: string; tiffin: string; tr: string; made: number; color: string; key?: string };
const page = (n: string, more: Partial<Page> = {}): Page => ({ id: `pg_${n.repeat(18)}`, title: n, tiffin: n, tr: 'tr_' + n, made: 1, color: '#101010', ...more });
const NOON = new Date(2026, 11, 22, 12).getTime();
const [a, b, c] = [page('a'), page('b'), page('c')];

describe('the app opens on the first work, already coming to life', () => {
  it('keeps the Lounge on the device without a key to any page, and reads back only pages', () => {
    const kept = keepOf([{ ...a, key: 'secret' }, b]);
    expect(kept).not.toContain('secret');
    expect(keptOf(kept).map((p) => p.id)).toEqual([a.id, b.id]);
    expect(keptOf(null)).toEqual([]);
    expect(keptOf('not json')).toEqual([]);
    expect(keptOf('{"id":"x"}')).toEqual([]);
    expect(keptOf(JSON.stringify([null, { id: '../api/me', title: 'x', color: '#000000' }]))).toEqual([]);
  });
  it('opens on the work not yet read, so the ground kept for it is that work\'s, not the last one\'s', () => {
    expect(openOn([a, b], {}, {}, NOON).first?.id).toBe(a.id);
    expect(openOn([a, b], {}, { [a.id]: 1 }, NOON).first?.id).toBe(b.id);
    expect(openOn([], {}, {}, NOON).first).toBeUndefined();
    expect(groundOf(page('b', { color: '#e9e4da' }))).toBe('#e9e4da');
    expect(groundOf(page('b', { color: 'red; } body {' }))).toBeNull();
  });
  it('the feed\'s answer does not change the work on screen, nor the place its frame stands in', () => {
    expect(openOn([c, a, b], {}, {}, NOON, a.id).first?.id).toBe(a.id);
    expect(openOn([c, b], {}, {}, NOON, a.id).first?.id).toBe(c.id); // gone from the Lounge: the next one
    const stands = (pages: Page[]) => { const o = openOn(pages, {}, {}, NOON, a.id), m = magazinesOf(o.order, {}, o.first?.id)[0]!; return [m.key, m.chapters[m.at]!.id]; };
    expect(stands([c, a, b])).toEqual(stands([a, b]));
  });
  it('holds the first work through the feed\'s first answer, and keeps the Lounge where the feed fails', () => {
    const app = src('src/App.tsx');
    expect(app).toMatch(/held\.current = stay\.current \?\? \(answered\.current \? null : featuredNow\.current \?\? null\);/);
    expect(app).toMatch(/lounge\.find\(\(p\) => p\.id === held\.current\) \?\? arrivalOf\(/);
    expect(app).toMatch(/\[opening, setOpening\] = useState\(lounge\.length > 0\);/); // a first visit has nothing kept: the mark, then the card's picture
    // The kept Lounge is drawn already: the mark leaves at once. Where the app opens on the objets (opening/open.ts), they stand until the first work's picture is there.
    expect(app).toMatch(/if \(lounge\.length\) \{ const p = document\.documentElement\.dataset\.open === undefined \? null : [^;]*; if \(p\) lift\.current\.after\(pictured\(p\.cover && shotFor\(p\.cover\)\)\); else lift\.current\.now\(\); \}/);
  });
  it('lays a colour under the opening, never a picture', () => {
    const run = (search: string, kept: Record<string, string>) => {
      const set: Record<string, string> = {}, doc = { documentElement: { dataset: {} as Record<string, string>, style: { setProperty: (k: string, v: string) => { set[k] = v; } } }, querySelector: () => ({ setAttribute: () => undefined }) };
      new Function('document', 'location', 'localStorage', src('public/look.js'))(doc, { search }, { getItem: (k: string) => kept[k] ?? null });
      return set['--ground'];
    };
    const kept = { 'tiffin.ground': '#e9e4da', 'tiffin.lounge': '[]' };
    expect(run('', kept)).toBe('#e9e4da');
    expect(run('?p=pg_1f655k1g006y3h4v6e', kept)).toBeUndefined();
    expect(run('', { ...kept, 'tiffin.ground': 'url(x)' })).toBeUndefined();
    expect(run('', { 'tiffin.ground': '#e9e4da' })).toBeUndefined();
    expect(src('index.html')).not.toMatch(/#opening \{[^}]*url\(/);
    expect(src('public/look.js')).not.toMatch(/tiffin\.poster/);
  });
  it('asks for that work\'s picture before the app is there, and for nothing but a page\'s own file', () => {
    const asked = (front: string): string[] => {
      const out: string[] = [], doc = { documentElement: { dataset: {} as Record<string, string>, style: { setProperty: () => undefined } }, querySelector: () => ({ setAttribute: () => undefined }) };
      const kept: Record<string, string> = { 'tiffin.ground': '#e9e4da', 'tiffin.lounge': '[]', 'tiffin.front': front };
      new Function('document', 'location', 'localStorage', 'Image', src('public/look.js'))(doc, { search: '' }, { getItem: (k: string) => kept[k] ?? null }, class { set src(v: string) { out.push(v); } });
      return out;
    };
    expect(asked('/play/pg_1f655k1g006y3h4v6e/assets/cover.jpg')).toEqual(['/play/pg_1f655k1g006y3h4v6e/assets/cover.jpg']);
    for (const f of ['https://x.example/a.jpg', '/api/me', '/play/pg_1f655k1g006y3h4v6e/assets/../../../api/me']) expect(asked(f)).toEqual([]);
    expect(src('src/App.tsx')).toMatch(/\[FRONT, first\?\.cover && shotFor\(first\.cover\)\]/);
  });
  it('the next work loads once the one on screen has drawn, and a picture stands in only for a page that does not draw', () => {
    expect(src('src/InPlace.tsx')).toMatch(/const goes = may && \(begun\.current \|\| !quiet\) && \(waits \? stood : begun\.current \|\| \(staged <= upTo && !\(\(next \|\| comes\) && movingNow\(\)\) && !\(next && when === 'calm' && !calm\)\)\) \? may : null;/);
    expect(src('src/InPlace.tsx')).toMatch(/\[upTo, setUpTo\] = useState\(0\)/);
    expect(src('src/styles.css')).toMatch(/@media \(prefers-reduced-motion: no-preference\) \{ \.strip\[data-opening\][^}]*animation: card-late 360ms var\(--ease\) both; \} \}/);
  });
});
