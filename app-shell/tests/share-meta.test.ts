import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { handle } from '../src/worker.js';
import { linkKey } from '../src/page/link.js';
import { titleOf } from '../web/src/stand.js';
import { d1 } from './d1.js';

const ORIGIN = 'https://staging.tiffin.club';
// The built app's page as it ships (web/index.html), so the tags land in its real <head>.
const SHELL = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
const ASSETS = { fetch: async () => new Response(SHELL, { headers: { 'content-type': 'text/html', etag: '"shell"' } }) } as unknown as Fetcher;

const SECRET = btoa(String.fromCharCode(...new Uint8Array(32).fill(5)));
/** A page in the Lounge, which names itself to anyone; with lounge false, one in Mine (src/page/link.ts). */
function world(lounge = true) {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, created_at) VALUES ('p1', 'a@b.c', 'A', 1)").run();
  raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_a', 'p1', 'hbm', 'HBM', 1, 1)").run();
  raw.prepare("INSERT INTO pages (id, track_id, made_by, title, subtitle, cover, made_at, updated_at, lounge_at) VALUES ('pg_abcdefghijkl', 'tr_a', 'p1', 'HBM \"supply\" <tightens>', 'Thirteen articles today', 'cover.jpg', 1, 1, ?)").run(lounge ? 1 : null);
  return { DB: db, R2: {} as R2Bucket, ASSETS, APP_ORIGIN: ORIGIN, VAULT_SECRET: SECRET };
}
const open = async (q: string, lounge = true) => (await handle(new Request(ORIGIN + '/' + q), world(lounge) as never));
const meta = (html: string, p: string) => html.match(new RegExp(`<meta property="${p}" content="([^"]*)">`))?.[1];

describe('a shared link names its page to whoever it is sent to (a link sent to KakaoTalk or iMessage showed nothing)', () => {
  it('carries the page title, its line, its cover and its own address', async () => {
    const html = await (await open('?p=pg_abcdefghijkl')).text();
    expect(meta(html, 'og:title')).toBe('HBM &quot;supply&quot; &lt;tightens&gt;');
    expect(meta(html, 'og:description')).toBe('Thirteen articles today');
    expect(meta(html, 'og:image')).toBe(`${ORIGIN}/play/pg_abcdefghijkl/~card.jpg?v=1`);
    expect(meta(html, 'og:url')).toBe(`${ORIGIN}/?p=pg_abcdefghijkl`);
    expect(html).toMatch(/<meta name="twitter:card" content="summary_large_image">[\s\S]*<\/head>/);
  });
  it('the app home names tiffin alone, and an unknown page adds nothing of anyone', async () => {
    for (const q of ['', '?p=pg_zzzzzzzzzzzz', '?p=<script>']) {
      const r = await open(q);
      const html = await r.text();
      expect(meta(html, 'og:site_name')).toBe('tiffin');
      expect(meta(html, 'og:title')).toBe('tiffin');
      expect(html).not.toMatch(/og:image|<script>"/);
      expect(r.headers.get('content-security-policy')).toMatch(/script-src [^;]*\/assets\/ [^;]*\/look\.js;/);
    }
  });
  it('names the tab after the work, escaped, only for whoever it plays for (review 12-23: every tab read "tiffin")', async () => {
    const title = async (q: string, lounge = true): Promise<string | undefined> => (await (await open(q, lounge)).text()).match(/<title>(.*?)<\/title>/)?.[1];
    expect(await title('?p=pg_abcdefghijkl')).toBe('HBM &quot;supply&quot; &lt;tightens&gt; · tiffin');
    expect(await title('?p=pg_abcdefghijkl', false)).toBe('tiffin');
    expect(await title('')).toBe('tiffin');
    // The app says the same as the person goes on from work to work.
    expect(titleOf('One sheet')).toBe('One sheet · tiffin');
    expect(titleOf(null)).toBe('tiffin');
    expect(readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8')).toMatch(/if \(closed \|\| !wanted\.current\) document\.title = titleOf\(focus && !closed \? page\?\.title : null\)/);
  });
  it('a named page is not answered from the plain shell\'s tag', async () => {
    const r = await open('?p=pg_abcdefghijkl');
    expect(r.headers.get('etag')).toBeNull();
  });
  it('a page in Mine names itself only by the link its owner shared, which keeps its key', async () => {
    expect(meta(await (await open('?p=pg_abcdefghijkl', false)).text(), 'og:title')).toBe('tiffin');
    const k = (await linkKey({ VAULT_SECRET: SECRET }, 'pg_abcdefghijkl'))!;
    const html = await (await open(`?p=pg_abcdefghijkl&k=${k}`, false)).text();
    expect(meta(html, 'og:title')).toBe('HBM &quot;supply&quot; &lt;tightens&gt;');
    expect(meta(html, 'og:url')).toBe(`${ORIGIN}/?p=pg_abcdefghijkl&amp;k=${k}`);
  });
  it('a place in the Lounge that names a work the Lounge does not have is that work\'s own address (12-30: it opened on another work)', async () => {
    const to = async (q: string, lounge = true): Promise<string | null> => (await open(q, lounge)).headers.get('location');
    expect(await to('?at=pg_abcdefghijkl', false)).toBe(`${ORIGIN}/?p=pg_abcdefghijkl`);
    expect(await to('?at=pg_zzzzzzzzzzzz')).toBe(`${ORIGIN}/?p=pg_zzzzzzzzzzzz`);
    // The Lounge has it, or it names no work that is kept: the place as it was.
    for (const q of ['?at=pg_abcdefghijkl', '?at=lounge', '?at=weather', '?p=pg_abcdefghijkl&at=pg_zzzzzzzzzzzz']) expect([q, (await open(q)).status]).toEqual([q, 200]);
  });
});
