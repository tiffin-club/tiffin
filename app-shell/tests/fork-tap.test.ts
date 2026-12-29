import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { forkable, forkLabel, forkRefused } from '../web/src/fork.js';

/*
 * The Lounge's own tap (spec 12-11, Lounge Fork): beside like and share, bare like them, never inside More. Only a store
 * tiffin's page in the Lounge can be made one's own; the house's weather page, Mine and the profile's rows cannot.
 */
describe('making a Lounge tiffin yours, from the rail', () => {
  it('is offered on a store tiffin’s page in the Lounge only', () => {
    expect(forkable('lounge', 't-knit-example')).toBe(true);
    expect(forkable('lounge', 't-knit-example.2')).toBe(true);
    // Owner 12-18: every Lounge page is brought into Mine, not only a store's.
    expect(forkable('lounge', 'pg_abcdefghijkl')).toBe(true);
    expect(forkable('mine', 'pg_abcdefghijkl')).toBe(false);
    for (const [tab, id] of [['lounge', 'weather'], ['lounge', 'first'], ['mine', 't-knit-example'], ['mine', 'f-abcdefghijkl'], ['like', 't-knit-example']] as const) expect([tab, id, forkable(tab, id)]).toEqual([tab, id, false]);
  });

  it('is on the rail beside a Lounge page in Focus, and the page made yours stays in Focus, now on Mine\'s shelf', () => {
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    expect(app).toMatch(/onFork=\{on === 'lounge' && forkable\('lounge', page\.id\) \? fork : undefined\}/);
    // Signed out, the tap brings the person to where signing in is; made, Focus stays on it once the strip has it again.
    expect(app).toMatch(/const fork = \(\): void => \{[\s\S]*?if \(!me\?\.person\) \{ setMore\(false\); if \(page\.draft\) pressKeep\(localStorage, page\.id\); if \(!reach\('save', page\)\) begin\('hello'\); return; \}[\s\S]*?nowTheirs\(r\.page\);/);
    expect(app).toMatch(/const nowTheirs = \(id: string\): void => \{[^\n]*wanted\.current = id; setLoaded\(false\); setFresh/);
    expect(readFileSync(new URL('../web/src/More.tsx', import.meta.url), 'utf8')).not.toMatch(/Make it mine/);
    // The grid's menu has it too, for no rail stands there.
    expect(app).toMatch(/<CardRows [\s\S]*?onFork=\{on === 'lounge' && forkable\('lounge', page\.id\) \? fork : undefined\}/);
  });

  // Owner 12-11: "내 판 만들기" read awkwardly; in Korean the tap is "내 티핀에 담기".
  // P1-1 (audit 12-21): the app's own words are English in every language; 내 티핀에 담기 stood on an English rail.
  it('is named in the app\'s English on any phone', () => {
    expect(forkLabel('ko-KR')).toBe('Save');
    expect(forkLabel('en-US')).toBe('Save');
  });

  it('a refused fork says why under its title, and the way on is the same tap (#566)', () => {
    expect(forkRefused('OFFLINE', 'en')).toBe('No connection. Tap it again.');
    expect(forkRefused('NOT_FOUND', 'ko-KR')).toBe('This page is no longer shared.');
    expect(forkRefused('INTERNAL', 'en')).toBe('It was not kept. Tap it again.');
    expect(readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8')).toMatch(/notify\(\{ title: 'Not saved', line: `\$\{was\.title\} · \$\{forkRefused\(r\.error\)\}`/);
  });

  // Owner 12-18 (S3): signed out, the tap signs in once and comes back with the page made theirs.
  it('signed out, signs in once and comes back to make that page theirs', async () => {
    const { bringing, bringBack } = await import('../web/src/fork.js');
    expect(bringBack('pg_471e0h6h5o6b0u2k4v')).toBe('/?p=pg_471e0h6h5o6b0u2k4v&mine=1');
    expect(bringing('?p=pg_471e0h6h5o6b0u2k4v&mine=1')).toBe('pg_471e0h6h5o6b0u2k4v');
    // A store tiffin's page comes back the same way (VC Lounge D1: bring the store page into Mine).
    expect(bringing('?p=t-mejuri-com.1&mine=1')).toBe('t-mejuri-com.1');
    expect(bringing('?p=t-mejuri-com&mine=1')).toBe('t-mejuri-com');
    for (const q of ['?p=pg_471e0h6h5o6b0u2k4v', '?p=t-yarn-a-com', '?p=f-abc.1&mine=1', '?p=weather&mine=1', '?mine=1', '?p=pg_x&mine=1']) expect([q, bringing(q)]).toEqual([q, null]);
    const { readFileSync } = await import('node:fs');
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    expect(app).toMatch(/if \(!me\?\.person\) \{ setMore\(false\); if \(page\.draft\) pressKeep\(localStorage, page\.id\); if \(!reach\('save', page\)\) begin\('hello'\); return; \}/);
    // A page opened by its link comes back with its key, so it is saved by that link (the upload pivot, D5).
    expect(bringBack('pg_471e0h6h5o6b0u2k4v', 'g1.abc')).toBe('/?p=pg_471e0h6h5o6b0u2k4v&mine=1&k=g1.abc');
    expect(app).toMatch(/wayTo\(act, p\.id, p\.key \?\? \(p\.id === sharedPage \? sharedKey : null\)\)/);
    // A store page comes back as a fork, under another id: the link's own page is no longer wanted, or the next load
    // would take them back to it in the Lounge (VC Lounge D1, found on staging).
    expect(app).toMatch(/if \(!draft\) return api\.fork\(broughtIn, broughtIn === sharedPage \? sharedKey : null\)\.then\(theirs\);/);
    expect(app).toMatch(/const theirs = [^\n]*if \(!\('error' in r\)\) nowTheirs\(r\.page\);/);
    // A draft is kept only where Save was pressed on it in this browser: an address with mine=1 in it, whoever made it, keeps nothing.
    expect(app).toMatch(/return pressedKeep\(localStorage, broughtIn\) \? api\.keep\(broughtIn, toKeep\.key\)/);
  });
});

