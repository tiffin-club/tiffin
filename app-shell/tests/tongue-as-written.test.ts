import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { feed } from '../src/page/feed.js';
import { comes, isComing, onRead, onTake, playSrc, readIn, tongueAsked, turnsWhereItStands } from '../web/src/inplace.js';
import { linkedOf } from '../web/src/reach.js';
import { world } from './tongue-world.js';

const { More } = (await import(/* @vite-ignore */ new URL('../web/src/More.tsx', import.meta.url).href)) as { More: (p: Record<string, unknown>) => null };
interface Named { id: string; title: string; written?: string; subtitle?: string; tongue?: true; cover?: string }
const { asWritten, playAsWritten, renamed, tongueNow } = (await import(/* @vite-ignore */ new URL('../web/src/tongue.ts', import.meta.url).href)) as { asWritten: () => boolean; playAsWritten: (on: boolean) => void; renamed: (list: Named[], read: Named[]) => Named[]; tongueNow: () => string | null };
const { api, feed: listed } = (await import(/* @vite-ignore */ new URL('../web/src/api.ts', import.meta.url).href)) as { api: { lone: (id: string, key: string) => Promise<unknown> }; feed: (tab: string) => Promise<unknown> };
const read = (f: string): string => readFileSync(new URL('../web/src/' + f, import.meta.url), 'utf8');
const noop = (): void => undefined;

/** Original language, in the ⋯ of a work that plays: every work as its maker wrote it, for who would rather have it so. */
describe('works as they were written', () => {
  const kept = new Map<string, string>(), asked: string[] = [];
  beforeEach(() => {
    kept.clear(); asked.length = 0;
    vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
    vi.stubGlobal('navigator', { languages: ['ja-JP', 'en'] });
    vi.stubGlobal('fetch', async (u: string) => { asked.push(u); return Response.json({ pages: [] }); });
    readIn(tongueNow());
  });
  afterEach(() => { readIn(null); vi.unstubAllGlobals(); });

  it('are asked for in no tongue, page, list and link alike, until it is taken back', async () => {
    expect([asWritten(), playSrc('pg_a')]).toEqual([false, '/play/pg_a?hl=ja']);
    playAsWritten(true);
    await listed('lounge'); await api.lone('pg_a', 'k1');
    expect([asWritten(), playSrc('pg_a'), ...asked]).toEqual([true, '/play/pg_a', '/api/feed?tab=lounge', '/api/pages/pg_a?hl=&k=k1']);
    playAsWritten(false); await listed('lounge');
    expect([asWritten(), playSrc('pg_a'), asked.at(-1)]).toEqual([false, '/play/pg_a?hl=ja', '/api/feed?tab=lounge&hl=ja']);
  });
  it('stay so on this device the next time it is opened', () => {
    playAsWritten(true); readIn('ja');
    readIn(tongueNow());
    expect(playSrc('pg_a')).toBe('/play/pg_a');
    expect(read('main.tsx')).toMatch(/readIn\(tongueNow\(\)\);/);
  });
  it('come in on stage first: the cards behind are asked for anew once it stands, or has been left', () => {
    const at: boolean[] = [], off = onTake(() => at.push(isComing()));
    comes(true); comes(true); comes(false); off();
    expect(at).toEqual([true, false]);
    const pages = read('Pages.tsx');
    expect(pages).toMatch(/if \(current\?\.id !== id\) return;\n\s+comes\(true\);/);
    expect(pages).toMatch(/useEffect\(\(\) => \{ if \(!swap\) comes\(false\); \}, \[swap\]\);\n\s+useEffect\(\(\) => \(\) => comes\(false\), \[\]\);/);
  });
  it('turn on stage where they stand, and are loaded anew only where they were not asked for in this tongue, or are an earlier version', () => {
    const at = (src: string, hl: string | null): boolean => turnsWhereItStands('https://app.test' + src, hl);
    expect([at('/play/pg_a?hl=ja&here=1', null), at('/play/pg_a?v=3&hl=ja', 'ja')]).toEqual([true, true]);
    expect([at('/play/pg_a?v=3', 'ja'), at('/play/pg_a?hl=ko', 'ja'), at('/play/pg_a?v=3&was=2&hl=ja', null)]).toEqual([false, false, false]);
    expect(read('App.tsx')).toMatch(/if \(!turner\.current\?\.tongue\(\)\) turner\.current\?\.fresh\(p\.id, versionOf\(p\) \?\? 0\);\n\s+nameBy\(namesNow\(\)\); nameAnew\(p\);/);
  });
  it('have their own front back, though the work itself is read again without one', () => {
    const p = { id: 'a', title: 'Sky taxi', written: '하늘택시', tongue: true as const, cover: '/front.jpg?hl=en' };
    // One read by its link says no front (linkedOf); the list read with it does.
    expect(renamed([p], [{ id: 'a', title: '하늘택시', cover: '/front.jpg' }, { id: 'a', title: '하늘택시' }])).toEqual([{ id: 'a', title: '하늘택시', cover: '/front.jpg' }]);
    expect(renamed([p], [{ id: 'a', title: '하늘택시' }])).toEqual([{ id: 'a', title: '하늘택시', cover: '/front.jpg?hl=en' }]);
    // Its name turns at once, its front once the picture has come: the place it has behind the details never stands empty.
    expect(read('App.tsx')).toMatch(/nameBy\(read\.map\(\(\{ cover: _c, \.\.\.x \}\) => x\)\);\n\s+await pictured\(front && shotFor\(front\)\);\n\s+if \(asWritten\(\) === was\) nameBy\(read\);/);
  });
  it('keep their place in every list, with their own names', () => {
    const p = { id: 'a', title: '海女のひと息', written: '해녀의 한 숨', subtitle: '一日', tongue: true as const, cover: '/front.jpg?hl=ja', likes: 3 };
    expect(renamed([p, { id: 'b', title: 'Low tide' }], [{ id: 'a', title: '해녀의 한 숨', subtitle: '하루', cover: '/front.jpg' }])).toEqual([{ id: 'a', title: '해녀의 한 숨', subtitle: '하루', cover: '/front.jpg', likes: 3 }, { id: 'b', title: 'Low tide' }]);
  });
});

describe('a work that has words in the tongue of who asks', () => {
  it('says so where the app lists it, though its name stands as it is, and by its link', async () => {
    const w = world(), ID = 'pg_aaaaaaaaaaaa'; w.page(ID, { lounge: true, title: 'LISTEN' }); await w.make(ID, 'en'); await w.make(ID, 'ko');
    const of = async (q: string) => ((await (await feed(new Request('https://staging.tiffin.club/api/feed?tab=lounge' + q), w.env as never))!.json()) as { pages: { tongue?: true }[] }).pages.map((p) => p.tongue);
    expect([await of('&hl=en'), await of('&hl=ko'), await of('')]).toEqual([[true], [undefined], [undefined]]);
    expect(linkedOf(ID, { look: { title: 'LISTEN', tiffin: 't', color: '#000', tongue: true } })!.page).toMatchObject({ tongue: true });
  });
  it('has the row in its ⋯, checked while it is on', () => {
    const menu = (written?: { on: boolean; onTap: () => void }) => renderToStaticMarkup(createElement(More, { page: { id: 'pg_a', title: 'Low tide' }, favorite: false, reported: false, onFavorite: noop, onReport: noop, onClose: noop, onLine: noop, written }));
    expect(menu()).not.toMatch(/Original language/);
    expect(menu({ on: false, onTap: noop })).toMatch(/aria-pressed="false"><span class="row-mark">.*?<\/span>Original language<\/button>/);
    expect(menu({ on: true, onTap: noop })).toMatch(/aria-pressed="true"><span class="row-mark">.*?<\/span>Original language<span class="row-tail">/);
  });
  it('has the row as soon as its words have come, on the work that plays', () => {
    expect(read('App.tsx')).toMatch(/useEffect\(\(\) => onWords\(\(id\) => nameAnew\(page\?\.id === id \? page : undefined\)\), \[page\?\.id\]\);/);
  });
  it('turns the work under its own name, which stays open and is pressed there again; the menu is put away', () => {
    const app = read('App.tsx'), row = (of: string): string => new RegExp(`<${of} [\\s\\S]*?written=\\{[^\\n]*?onTap: \\(\\) => (.*?) \\} : undefined\\}`).exec(app)![1]!;
    expect([row('About'), row('More')]).toEqual(['turnTongue(page)', '{ setMore(false); turnTongue(page); }']);
    expect(/const turnTongue = [\s\S]*?\n  \};/.exec(app)![0]).not.toMatch(/setMore/);
  });
  it('keeps the row while it is on, so that it can be taken back from any work', () => {
    expect(read('App.tsx')).toMatch(/written=\{!onGrid && on !== 'mine' && \(asWritten\(\) \|\| page\.tongue \|\| turnedHere\(page\.id\)\) \? /);
  });
});
