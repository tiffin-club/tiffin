import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { handle } from '../src/worker.js';
import { d1 } from './d1.js';

const ORIGIN = 'https://staging.tiffin.club';
// The built app's page as it ships (web/index.html), so the tags land in its real <head>.
const SHELL = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
const ASSETS = { fetch: async () => new Response(SHELL, { headers: { 'content-type': 'text/html', etag: '"shell"' } }) } as unknown as Fetcher;

function world() {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, created_at) VALUES ('p1', 'a@b.c', 'A', 1)").run();
  raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_a', 'p1', 'hbm', 'HBM', 1, 1)").run();
  raw.prepare("INSERT INTO pages (id, track_id, made_by, title, subtitle, cover, made_at, updated_at) VALUES ('pg_abcdefghijkl', 'tr_a', 'p1', 'HBM \"supply\" <tightens>', 'Thirteen articles today', 'cover.jpg', 1, 1)").run();
  return { DB: db, R2: {} as R2Bucket, ASSETS, APP_ORIGIN: ORIGIN };
}
const open = async (q: string) => (await handle(new Request(ORIGIN + '/' + q), world() as never));
const meta = (html: string, p: string) => html.match(new RegExp(`<meta property="${p}" content="([^"]*)">`))?.[1];

describe('a shared link names its page to whoever it is sent to (owner 12-11: a link sent to KakaoTalk or iMessage showed nothing)', () => {
  it('carries the page title, its line, its cover and its own address', async () => {
    const html = await (await open('?p=pg_abcdefghijkl')).text();
    expect(meta(html, 'og:title')).toBe('HBM &quot;supply&quot; &lt;tightens&gt;');
    expect(meta(html, 'og:description')).toBe('Thirteen articles today');
    expect(meta(html, 'og:image')).toBe(`${ORIGIN}/play/pg_abcdefghijkl/assets/cover.jpg`);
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
      expect(r.headers.get('content-security-policy')).toMatch(/script-src 'self'/);
    }
  });
  it('a named page is not answered from the plain shell\'s tag', async () => {
    const r = await open('?p=pg_abcdefghijkl');
    expect(r.headers.get('etag')).toBeNull();
  });
});
