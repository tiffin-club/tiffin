import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loungeSince } from '../src/page/bundle.js';
import { lookedOf } from '../web/src/looked.js';

/*
 * Owner 2026-12-20, Phase 2 of the home: the staging Lounge starts over (its pages kept, only not listed), a Lounge copy takes its
 * maker's new data, a work changed since the person last looked breathes, and a tap on a maker's name opens their @name page.
 */
const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');

describe('the Lounge, living', () => {
  it('starts over on a twin from LOUNGE_SINCE and lists everything elsewhere', () => {
    expect(loungeSince({})).toBe(0);
    expect(loungeSince({ LOUNGE_SINCE: 'x' })).toBe(0);
    expect(loungeSince({ LOUNGE_SINCE: '1797744000000' })).toBe(1797744000000);
    expect(read('../wrangler.toml')).toMatch(/\[env\.staging\][\s\S]*?LOUNGE_SINCE = "1797744000000"/);
    const routes = read('../src/page/feed.ts');
    expect(routes).toMatch(/loungePages\(db, placeOf\(env\), since\)/);
    expect(routes).toMatch(/\.\.\.\(since \? \[\] : house\)/);
    expect(read('../src/page/bundle.ts')).toMatch(/p\.lounge_at >= \?/);
  });
  it("gives a page's Lounge copy the new data its maker sets", () => {
    // Played in change-ledger.test.ts: the copy's data.json, its updated_at and its own change row.
    expect(read('../src/page/bundle.ts')).toMatch(/if \(moved\) await copyTakes\(env, personId, id, json,/);
  });
  it('breathes only a work changed since the person last looked, and never on a first visit', () => {
    expect(lookedOf(null)).toBe(Number.POSITIVE_INFINITY);
    expect(lookedOf('1797744000000')).toBe(1797744000000);
    expect(read('../web/src/Strip.tsx')).toMatch(/breath = since !== undefined && \(p\.changed \?\? 0\) > since;/);
    const css = read('../web/src/styles.css');
    expect(css).toMatch(/\.slot\[data-breath\] \.card \{ animation: card-breath 5s ease-in-out infinite; \}/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{ \.slot\[data-breath\] \.card \{ animation: none; \} \}/);
  });
  it("opens a maker's page from their name, asked by the work and not by an id", () => {
    expect(read('../web/src/Strip.tsx')).toMatch(/className="work-maker tap"[^>]*onClick=\{\(\) => onMaker\(p\.id\)\}><span>\{p\.maker\.name\}/);
    expect(read('../src/page/feed.ts')).toMatch(/path === '\/api\/maker'[\s\S]*?makerOf\(near\(request, env\.DB\), id, placeOf\(env\), loungeSince\(env\), \(await personOf\(request, env\.DB\)\)\?\.id \?\? null\)/);
    const maker = read('../src/page/maker.ts');
    expect(maker).not.toMatch(/made_by:\s*who/);
    expect(maker).toMatch(/lounge_at IS NOT NULL/);
  });
  it("shows a Lounge page of the person's own as in the Lounge, though it was opened from the Lounge's list", () => {
    const app = read('../web/src/App.tsx');
    expect(app).toMatch(/const isIn = \(p: PageInfo\): boolean => sent\[p\.id\] \?\? \(p\.lounge === true \|\| lounge\.some\(\(x\) => x\.id === p\.id\)\);/);
    expect(app).toMatch(/const inLounge = page \? isIn\(page\) : false;/);
    expect(app).toMatch(/const to = to_ \?\? \(!was && !waited\);/);
  });
});
