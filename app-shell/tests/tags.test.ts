import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CATEGORIES, aboutOf, categoryOf } from '../src/page/tags.js';
import { featOf } from '../src/page/feat.js';
import { FOCUS_BOX, inFocusBox } from '../src/page/covers.js';

/*
 * Tags at upload (owner 2026-12-20: "mcp로 올릴때 자동으로 태그 달아서 … 자체 평가 태그 효과적인 소비층을 노려서 … 노출되는
 * 건 하나"): the uploading agent gives one shown category, its own tags and who the page serves; none given, the category is
 * read from the page's own words. Kept in its feat, so the device recommends by them with no agent.
 */
describe('what a page is about', () => {
  it('takes the category, tags and audience its agent gave, tidied and capped', () => {
    const a = aboutOf({ category: 'Sports', tags: ['F1', ' 2026  Season ', 'f1', '<b>'], audience: ['F1 fans', 'Data nerds', 'a', 'b'] }, 'The kid who won it all');
    expect(a).toEqual({ cat: 'sports', tags: ['f1', '2026 season', 'b'], aud: ['f1 fans', 'data nerds', 'a'] });
  });
  it('reads a category from the title and subject where none was given, and never invents one outside the list', () => {
    expect(categoryOf('MAISONS · The Houses in 2026', 'luxury groups')).toBe('style');
    expect(categoryOf('2026 F1, 작아지는 차')).toBe('sports');
    expect(categoryOf('곳간 12월호', '지역 혜택')).toBe('money');
    expect(categoryOf('Tonight\'s Moon')).toBe('science');
    expect(categoryOf('Something else entirely')).toBe('life');
    expect(aboutOf({ category: 'gossip' }, 'Brent crude').cat).toBe('money');
    expect(Object.keys(CATEGORIES)).toHaveLength(12);
  });
  it('is kept in the page\'s feat, beside what its html is like', () => {
    expect(featOf('<canvas></canvas>', '#101010', { cat: 'games', tags: ['arcade'] })).toMatchObject({ kind: 'canvas', cat: 'games', tags: ['arcade'] });
  });
  it('is asked for by publish_page, with the twelve categories to pick from', () => {
    const m = readFileSync(new URL('../src/connector/mcp.ts', import.meta.url), 'utf8');
    expect(m).toMatch(/category: \{ type: 'string', enum: Object\.keys\(CATEGORIES\)/);
    expect(m).toMatch(/tags: \{ type: 'array', maxItems: TAGS_MAX/);
    expect(m).toMatch(/audience: \{ type: 'array', maxItems: AUDIENCE_MAX/);
    expect(m).toMatch(/a page of a tiffin is one chapter of it, in the order they are published/);
  });
  it('a republished page keeps what its upload said it is about', () => {
    expect(readFileSync(new URL('../src/page/bundle.ts', import.meta.url), 'utf8')).toMatch(/const about = was\?\.cat \?/);
  });
});

describe('the card\'s picture is the work as Focus first shows it', () => {
  it('is shot told the Focus box: island on top, the rail on the right, the way out at the foot', () => {
    expect(FOCUS_BOX).toEqual({ top: 59, right: 56, bottom: 98, left: 0 });
    expect(inFocusBox('<html><head><title>x</title></head></html>')).toMatch(/^<html><head><style data-tiffin="box">:root\{--tf-safe-top:59px;--tf-safe-right:56px;--tf-safe-bottom:98px;--tf-safe-left:0px;--tf-top:59px\}<\/style><title>/);
  });
  it('is shot right after upload, not on the next tick, and older covers are shot again in the box', () => {
    const b = readFileSync(new URL('../src/page/bundle.ts', import.meta.url), 'utf8');
    expect(b).toMatch(/if \(!cover && wait && env\.CSIDE\) wait\(coverNow\(/);
    expect(readFileSync(new URL('../src/page/covers.ts', import.meta.url), 'utf8')).toMatch(/WHERE \(cover IS NULL OR cover = \?\)/);
  });
});

describe('on the device', () => {
  it('weighs what a work is about above how it looks, and shows its one category over its name in the Lounge', async () => {
    const { words } = await import('../web/src/rank.js');
    const w = Object.fromEntries(words({ kind: 'text', hue: -1, dark: true, motion: 0, cat: 'sports', tags: ['f1'], aud: ['f1 fans'] }));
    expect(w['c:sports']).toBeGreaterThan(w['k:text']!);
    expect(w['t:f1']).toBeGreaterThan(0); expect(w['a:f1 fans']).toBeGreaterThan(0);
    expect(readFileSync(new URL('../web/src/Strip.tsx', import.meta.url), 'utf8')).toMatch(/\{hero && categoryName\(p\.feat\?\.cat\) && <small className="card-cat">/);
  });
});
