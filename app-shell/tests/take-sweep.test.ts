import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { shownTake, takeStep, takesIn } from '../web/src/takes.js';

/*
 * Owner 12-17 (docs/INTERACTION_SPEC.md §1): a sweep sideways on a page goes through its subject's takes first; past the
 * first or the last it does what it did before (the tiffin beside, the Lounge, the fold into the gallery). A button and a
 * key do the same: the marks above the title, and ← →.
 */
const { Info } = (await import(/* @vite-ignore */ new URL('../web/src/Rail.tsx', import.meta.url).href)) as { Info: (p: Record<string, unknown>) => null };
type PageInfo = { id: string; title: string; tiffin: string; color: string; likes: number; takes?: PageInfo[] };
const page = (id: string, title: string): PageInfo => ({ id, title, tiffin: 'Sagrada Família', color: '#123', likes: 0 });
const subject: PageInfo = { ...page('pg_1926', '1926'), takes: [page('pg_today', 'Today'), page('pg_done', 'Complete')] };
const src = (f: string) => readFileSync(new URL('../web/src/' + f, import.meta.url), 'utf8');

describe('a sweep sideways goes through the takes first', () => {
  it('the take shown is a page of its own, with the subject it belongs to', () => {
    expect(takesIn(subject)).toBe(3);
    expect(shownTake(subject, 0)).toBe(subject);
    expect(shownTake(subject, 2)).toMatchObject({ id: 'pg_done', title: 'Complete', subject: 'pg_1926', take: 2 });
    expect(shownTake(subject, 9).id).toBe('pg_done');
    expect(takesIn(page('pg_x', 'Alone'))).toBe(1);
  });

  it('a step reaches the next or the one before, and past the ends it is none: the sweep goes on as before', () => {
    expect([takeStep(subject, 0, 1), takeStep(subject, 1, 1), takeStep(subject, 2, 1)]).toEqual([1, 2, null]);
    expect([takeStep(subject, 2, -1), takeStep(subject, 0, -1)]).toEqual([1, null]);
    expect([takeStep(page('pg_x', 'Alone'), 0, 1), takeStep(undefined, 0, 1)]).toEqual([null, null]);
  });

  it('the lane steps a take before it moves along the line, and a take is never the cube to the other tab', () => {
    const app = src('App.tsx');
    expect(app).toMatch(/take: \(st\) => takeStep\(/);
    expect(app).toMatch(/can: \(st\) => takeStep\([^)]*\) !== null \|\| moveOf\(tab, floor, st\) !== null/);
    expect(app).toMatch(/cube: \(st\) => takeStep\([^)]*\) === null && 'tab' in/);
  });

  it('on Mine\'s page a finger to the right goes back a take before it folds the page into the gallery', () => {
    const pages = src('Pages.tsx');
    expect(pages).toMatch(/g0 === 'stow' && railRef\.current\?\.take\?\.\(-1\) \? 'across' : g0/);
  });

  it('← and → step the takes where the page has them, before they turn the page', () => {
    const pages = src('Pages.tsx');
    expect(pages).toMatch(/const sideKey = \(k: string\): boolean =>/);
    expect(pages.match(/sideKey\(/g)!.length).toBeGreaterThanOrEqual(2);
  });

  it('marks at the head of the title\'s line say how many takes and which, each a 44 px way to its take; a page with none shows none', () => {
    const at = (takes?: { at: number; n: number }) => renderToStaticMarkup(createElement(Info, { pages: [subject], at: 0, ...(takes ? { takes, onTake: () => undefined } : {}) }));
    const html = at({ at: 1, n: 3 });
    expect(html.match(/<button[^>]*class="tap"[^>]*aria-label="Take \d of 3"/g)!.length).toBe(3);
    expect(html).toMatch(/aria-label="Take 2 of 3" aria-current="true"/);
    expect(html).toMatch(/<span class="line"><span class="takes">/);
    expect(at({ at: 0, n: 1 })).not.toContain('class="takes"');
    expect(at()).not.toContain('class="takes"');
    const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
    expect(css).toMatch(/\.info \.takes button \{[^}]*height: 44px/);
  });

  it('the spec says where the takes are', () => {
    const spec = readFileSync(new URL('../../docs/INTERACTION_SPEC.md', import.meta.url), 'utf8');
    expect(spec).toMatch(/takes first/i);
  });
});
