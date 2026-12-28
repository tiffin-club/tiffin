import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { words } from '../web/src/rank.js';
import { CATEGORY } from '../web/src/category.js';
import { CATEGORIES } from '../src/page/tags.js';
import { mixed, magazinesOf } from '../web/src/magazine.js';

/*
 * The upload's tags on the device (owner 2026-12-20: "추천 알고리즘에 활용가능하도록 … 노출되는 건 하나"; #769 keeps them in
 * each page's feat as cat, tags and aud): the ranking weighs what a work is about above how it looks, the endless Lounge mixes
 * by category, and the Lounge shows the one category over a work's name.
 */
describe('tags on the device', () => {
  it('weighs a work\'s category above how it looks, and its tags and audiences too', () => {
    const w = Object.fromEntries(words({ kind: 'text', hue: -1, dark: true, motion: 0, cat: 'sports', tags: ['f1'], aud: ['f1 fans'] }));
    expect(w['c:sports']).toBeGreaterThan(w['k:text']!);
    expect(w['t:f1']).toBeGreaterThan(0); expect(w['a:f1 fans']).toBeGreaterThan(0);
  });
  it('names the same twelve categories the server keeps, each one word', () => {
    expect(Object.keys(CATEGORY)).toEqual(Object.keys(CATEGORIES));
    expect(Object.values(CATEGORY).every((n) => !/\s/.test(n))).toBe(true);
  });
  it('mixes the endless Lounge by category', () => {
    const pg = (id: string, cat: string) => ({ id, tiffin: id, tr: id, made: 1, feat: { cat } });
    const out = mixed(magazinesOf([pg('a', 'sports'), pg('b', 'sports'), pg('c', 'style')])).map((m) => m.chapters[0]!.feat.cat);
    expect(out).toEqual(['sports', 'style', 'sports']);
  });
  it('shows the one category in a work\'s Details, and nowhere over it', () => {
    expect(readFileSync(new URL('../web/src/More.tsx', import.meta.url), 'utf8')).toMatch(/cat=\{categoryName\(page\.feat\?\.cat\)\}/);
    expect(readFileSync(new URL('../web/src/Strip.tsx', import.meta.url), 'utf8')).not.toMatch(/categoryName/);
  });
});
