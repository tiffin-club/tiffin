import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { soon } from '../web/src/early.js';
import { tongueHere } from '../web/src/tongue.js';

/*
 * The first screen's own questions (who is here, the Lounge) left only once the app's code had been fetched and run, one after
 * the other. public/look.js asks them as the page is read, and the app takes the answers by their address.
 */
const look = readFileSync(new URL('../web/public/look.js', import.meta.url), 'utf8');
type Win = { tiffinAsked?: Record<string, Promise<Response>> };
/** What is asked for as the page is read, in order. */
function asks(at: { pathname?: string; search?: string } = {}, languages: readonly string[] = ['en-US'], kept: Record<string, string> = {}): { asked: string[]; win: Win; later: (() => void)[] } {
  const asked: string[] = [], win: Win = {}, later: (() => void)[] = [], el = { dataset: {}, style: { setProperty() { /* nothing is drawn */ } }, setAttribute() { /* nor set */ } };
  new Function('window', 'document', 'location', 'localStorage', 'navigator', 'fetch', 'setTimeout', 'Image', 'addEventListener', look)(win,
    { documentElement: el, querySelector: () => el, addEventListener() { /* no error comes */ } }, { pathname: '/', search: '', origin: 'https://x', ...at }, { getItem: (k: string) => kept[k] ?? null }, { languages },
    (u: string) => { asked.push(u); return Promise.resolve(new Response(u)); }, (f: () => void) => { later.push(f); }, class {}, () => undefined);
  return { asked, win, later };
}
const G = globalThis as Win;
afterEach(() => { delete G.tiffinAsked; vi.unstubAllGlobals(); });

describe('the first screen is asked for as the page is read', () => {
  it('who is here and the Lounge, at once; back from signing in too', () => {
    expect(asks().asked).toEqual(['/api/me', '/api/feed?tab=lounge&hl=en']);
    expect(asks({ search: '?auth=ok' }).asked).toEqual(['/api/me', '/api/feed?tab=lounge&hl=en']);
  });
  it('a link to a work asks for who is here and the work; a page of its own, for nothing', () => {
    expect(asks({ search: '?p=pg_2f416v716511605g1g' }).asked).toEqual(['/api/me', '/api/pages/pg_2f416v716511605g1g']);
    expect(asks({ pathname: '/tv' }).asked).toEqual([]);
  });
  it('in the tongue the app itself asks in, whatever the device lists', () => {
    for (const l of [['ko-KR', 'en'], ['pt-BR', 'fr-CA'], ['zh-TW'], ['zh-Hant-HK'], ['zh-CN'], ['zh'], ['zh_MO'], ['EN'], ['fil', 'nl'], ['enm'], ['de_AT', 'ja'], []]) {
      const hl = tongueHere(l);
      expect(asks({}, l).asked[1], l.join()).toBe('/api/feed?tab=lounge' + (hl ? '&hl=' + hl : ''));
    }
    expect(asks({}, ['ko'], { 'tiffin.as-written': '1' }).asked[1]).toBe('/api/feed?tab=lounge');
  });
});

describe('an early answer', () => {
  it('is given once, by its address, and leaves the others where they are', async () => {
    const { win } = asks({ search: '?p=pg_2f416v716511605g1g' }); G.tiffinAsked = win.tiffinAsked!;
    expect(await (await soon('/api/pages/pg_2f416v716511605g1g')!).text()).toBe('/api/pages/pg_2f416v716511605g1g');
    expect(soon('/api/pages/pg_2f416v716511605g1g')).toBeUndefined();
    expect(soon('/api/me')).toBeDefined(); expect(soon('/api/me')).toBeUndefined();
  });
  it('is let go after a while: nobody is told what was so long ago', () => {
    const { win, later } = asks(); later.forEach((f) => f());
    expect(win.tiffinAsked).toEqual({});
  });
  it('is what the app reads first; asked again at once where it was cut on the way', async () => {
    const asked: string[] = [], body = { person: null, joining: null, age: null, google: true, test: false };
    vi.stubGlobal('fetch', (u: string) => { asked.push(u); return Promise.resolve(Response.json(body)); });
    const { api } = await import('../web/src/api.js');
    G.tiffinAsked = { '/api/me': Promise.resolve(Response.json({ ...body, test: true })) };
    expect(await api.me()).toMatchObject({ test: true }); expect(asked).toEqual([]);
    G.tiffinAsked = { '/api/me': Promise.reject(new Error('cut')) }; G.tiffinAsked['/api/me']!.catch(() => undefined);
    expect(await api.me()).toMatchObject({ test: false }); expect(asked).toEqual(['/api/me']);
  });
});

describe('a first look', () => {
  it('has the way in drawn first, and no Lounge drawn nor work begun under it before: the list may be in sooner than the sign-in is', () => {
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    expect(app).toMatch(/\[unknown, setUnknown\] = useState\(mayBeFirst\)/);
    expect(app).toMatch(/if \(!landed \|\| !asked \|\| unknown\) return;\s+let on = true; const was = lists\.take\(\);/);
    expect(app).toMatch(/<Strip [^\n]*quiet=\{[^}]*\|\| unknown \|\| signing !== null/);
  });
});
