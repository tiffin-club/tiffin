import { readFileSync } from 'node:fs';
import { parseHTML } from 'linkedom';
import { describe, expect, it } from 'vitest';
import { linkKey } from '../src/page/link.js';
import { handle } from '../src/worker.js';
import { d1 } from './d1.js';

/*
 * A work's link added to a Home Screen: its own name, its cover for an icon, and a press that opens it (src/page/homescreen.ts).
 * Whoever it does not play for is told nothing of it, and the link's key is said only to who came by it.
 */
const ORIGIN = 'https://staging.tiffin.club', ID = 'pg_0123456789ab', NONE = 'pg_nothing00000', SECRET = btoa('0123456789abcdef0123456789abcdef');
const SHELL = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
const ASSETS = { fetch: async () => new Response(SHELL, { headers: { 'content-type': 'text/html' } }) } as unknown as Fetcher;
type Manifest = { id?: string; name: string; short_name: string; start_url: string; scope?: string; display: string; background_color: string; share_target?: unknown; icons: { src: string; sizes: string; purpose: string }[] };

function world({ lounge = true, cover = 'cover.jpg' as string | null, title = 'Paper boat', place = '' } = {}) {
  const { db, raw } = d1(), asked: unknown[] = [], files = new Map<string, { body: ArrayBuffer; etag: string; customMetadata?: Record<string, string> }>([[`pages/${ID}/assets/cover.jpg`, { body: new TextEncoder().encode('COVER').buffer as ArrayBuffer, etag: 'e1' }]]);
  raw.prepare("INSERT INTO people (id, email, name, created_at) VALUES ('p1', 'a@b.c', 'A', 1)").run();
  raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_a', 'p1', 'x', 'X', 1, 1)").run();
  raw.prepare("INSERT INTO pages (id, track_id, made_by, title, cover, color, made_at, updated_at, lounge_at, place) VALUES (?, 'tr_a', 'p1', ?, ?, '#204060', 1, 36, ?, ?)").run(ID, title, cover, lounge ? 1 : null, place);
  const got = (k: string) => { const o = files.get(k); return o ? { ...o, arrayBuffer: async () => o.body } : null; };
  const R2 = { get: async (k: string) => got(k), head: async (k: string) => got(k), put: async (k: string, body: ArrayBuffer, o: { customMetadata?: Record<string, string> }) => { files.set(k, { body, etag: 'i', customMetadata: o.customMetadata }); } } as unknown as R2Bucket;
  const IMAGES = { input: () => ({ transform(t: unknown) { asked.push(t); return this; }, output: async (o: unknown) => { asked.push(o); return { response: () => new Response('ICON') }; } }) };
  return { raw, asked, env: { DB: db, R2, ASSETS, APP_ORIGIN: ORIGIN, VAULT_SECRET: SECRET, IMAGES } };
}
const get = (path: string, env: object): Promise<Response> => handle(new Request(ORIGIN + path), env as never);
const own = async (env: object): Promise<string> => (await get('/manifest.webmanifest', env)).text();
/** What a browser reads off a link's page to put it on a Home Screen. */
async function pinned(path: string, env: object) {
  const { document } = parseHTML(await (await get(path, env)).text());
  const at = (q: string, a: string): string => document.querySelector(q)!.getAttribute(a)!;
  const href = at('link[rel="manifest"]', 'href'), r = await get(href, env);
  return { name: at('meta[name="apple-mobile-web-app-title"]', 'content'), icon: at('link[rel="apple-touch-icon"]', 'href'), href, r, manifest: await r.clone().json() as Manifest };
}

describe('a work on a Home Screen', () => {
  it('has its own name, its cover for an icon, and opens on the work', async () => {
    const { env, asked } = world(), p = await pinned(`/?p=${ID}`, env);
    expect([p.name, p.icon]).toEqual(['Paper boat', `/play/${ID}/~icon.png?v=10`]);
    expect(p.manifest).toMatchObject({ id: `/?p=${ID}`, name: 'Paper boat', short_name: 'Paper boat', start_url: `/?p=${ID}`, scope: '/', display: 'standalone', background_color: '#204060' });
    expect(p.manifest.icons).toEqual(['any', 'maskable'].map((purpose) => ({ src: p.icon, sizes: '512x512', type: 'image/png', purpose })));
    // Files another app sends come in to tiffin, never to one work.
    expect(p.manifest.share_target).toBeUndefined();
    expect([p.r.headers.get('content-type'), p.r.headers.get('cache-control'), p.r.headers.get('x-frame-options')]).toEqual(['application/manifest+json; charset=utf-8', 'public, max-age=300', 'DENY']);
    // Square, and nothing to see through; made once.
    const icon = await get(p.icon, env);
    expect([icon.status, icon.headers.get('content-type'), await icon.text()]).toEqual([200, 'image/png', 'ICON']);
    await get(p.icon, env);
    expect(asked).toEqual([{ width: 512, height: 512, fit: 'cover' }, { format: 'image/png', background: '#111112' }]);
  });
  it('with no cover, or none an icon can be made of, has tiffin\'s icon and still its own name', async () => {
    const { env } = world({ cover: null }), p = await pinned(`/?p=${ID}`, env);
    expect([p.name, p.icon, p.manifest.start_url]).toEqual(['Paper boat', '/apple-touch-icon.png', `/?p=${ID}`]);
    expect(p.manifest.icons).toEqual((JSON.parse(await own(env)) as Manifest).icons);
    const { IMAGES: _, ...without } = world().env, r = await get(`/play/${ID}/~icon.png`, without);
    expect([r.status, r.headers.get('location')]).toEqual([302, '/icon-512.png']);
  });
  it('a name is text wherever it is put', async () => {
    const title = 'A "sheet" <b>&', p = await pinned(`/?p=${ID}`, world({ title }).env);
    expect([p.name, p.manifest.name]).toEqual([title, title]);
  });
  it('tiffin itself stays as it was', async () => {
    const { env } = world(), p = await pinned('/', env);
    expect([p.name, p.icon, p.href, p.manifest.name, p.manifest.start_url]).toEqual(['tiffin', '/apple-touch-icon.png', '/manifest.webmanifest', 'tiffin', '/']);
    expect(p.r.headers.get('cache-control')).toBe('public, max-age=300');
  });
});

describe('a work that is not in the Lounge', () => {
  it('by its link: the key is in the one address the icon opens, in no picture\'s, and nothing of it is kept on the way', async () => {
    const { env } = world({ lounge: false }), k = (await linkKey({ VAULT_SECRET: SECRET }, ID))!, p = await pinned(`/?p=${ID}&k=${k}`, env);
    expect([p.name, p.manifest.name, p.manifest.start_url]).toEqual(['Paper boat', 'Paper boat', `/?p=${ID}&k=${k}`]);
    expect((await p.r.text()).split(k)).toHaveLength(2);
    expect(p.icon).toMatch(new RegExp(`^/play/${ID}/~[A-Za-z0-9_-]{22}/~icon\\.png\\?v=10$`));
    expect(p.r.headers.get('cache-control')).toBe('private, no-store');
    const icon = await get(p.icon, env);
    expect([icon.status, icon.headers.get('cache-control')]).toEqual([200, 'private, max-age=600']);
  });
  it('to anyone else says what a work that does not exist says, and its icon is not there', async () => {
    const { env } = world({ lounge: false }), other = (await linkKey({ VAULT_SECRET: SECRET }, NONE))!, tiffin = await own(env);
    for (const q of ['', `&k=${other}`, '&k=x', `&f=${'a'.repeat(22)}`]) {
      const [theirs, none] = [await get(`/manifest.webmanifest?p=${ID}${q}`, env), await get(`/manifest.webmanifest?p=${NONE}${q}`, env)];
      expect(await theirs.text(), q).toBe(tiffin); expect(await none.text(), q).toBe(tiffin);
      expect([...theirs.headers]).toEqual([...none.headers]);
      const p = await pinned(`/?p=${ID}${q}`, env);
      expect([p.name, p.icon, p.href], q).toEqual(['tiffin', '/apple-touch-icon.png', '/manifest.webmanifest']);
    }
    for (const at of ['~icon.png', `~icon.png?k=${other}`, `~${'a'.repeat(22)}/~icon.png`]) expect((await get(`/play/${ID}/${at}`, env)).status, at).toBe(404);
  });
  it('once its link is stopped, or is a new one, the old one\'s name and icon are shut with it', async () => {
    for (const gen of [-1, 2]) {
      const { env, raw } = world({ lounge: false }), k = (await linkKey({ VAULT_SECRET: SECRET }, ID))!, p = await pinned(`/?p=${ID}&k=${k}`, env);
      raw.prepare('UPDATE pages SET link_gen = ? WHERE id = ?').run(gen, ID);
      expect(await (await get(p.href, env)).text()).toBe(await own(env));
      expect((await get(p.icon, env)).status).toBe(404);
      expect((await pinned(p.manifest.start_url, env)).name).toBe('tiffin');
    }
  });
  it('its owner\'s is asked for with no cookie, by the files key, and says no link', async () => {
    const { env } = world({ lounge: false }), k = (await linkKey({ VAULT_SECRET: SECRET }, ID))!, files = (await pinned(`/?p=${ID}&k=${k}`, env)).icon.match(/~([\w-]{22})\//)![1]!;
    const r = await get(`/manifest.webmanifest?p=${ID}&f=${files}`, env), m = await r.clone().json() as Manifest;
    expect([m.name, m.start_url, r.headers.get('content-location')]).toEqual(['Paper boat', `/?p=${ID}`, `/manifest.webmanifest?p=${ID}&f=${files}`]);
    expect(await r.text()).not.toContain('k=');
  });
  it('is not told in another place on the same data', async () => {
    const { env } = world({ place: 'hermes' });
    expect(await (await get(`/manifest.webmanifest?p=${ID}`, env)).text()).toBe(await own(env));
  });
});
