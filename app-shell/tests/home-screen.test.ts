import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { handle } from '../src/worker.js';
import { sessionHash } from '../src/account/auth.js';
import { linkKey } from '../src/page/link.js';
import { d1 } from './d1.js';

/*
 * A work put on a Home Screen opens that work, by its own name and picture. It opened tiffin's first screen: the shell named
 * one manifest, tiffin's, whatever its address. Safari reads the manifest a document is served with, once, so the server names it.
 */
const ORIGIN = 'https://staging.tiffin.club', SECRET = btoa(String.fromCharCode(...new Uint8Array(32).fill(5))), ID = 'pg_abcdefghijkl', TOKEN = 'a'.repeat(43);
const SHELL = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
const ASSETS = { fetch: async () => new Response(SHELL, { headers: { 'content-type': 'text/html' } }) } as unknown as Fetcher;

function images(fail = false) {
  const asked: unknown[] = [];
  const one = (): object => ({ transform(t: unknown) { asked.push(t); return this; }, output: async (o: unknown) => { asked.push(o); if (fail) throw new Error('9422'); return { response: () => new Response('ICON') }; } });
  return { asked, IMAGES: { input: one } as unknown as ImagesBinding };
}
async function world({ lounge = true, cover = 'cover.jpg' as string | null, img = images() as { IMAGES?: ImagesBinding }, gen = 1 } = {}) {
  const { db, raw } = d1(), files = new Map<string, { body: ArrayBuffer; etag: string; customMetadata?: Record<string, string> }>([[`pages/${ID}/assets/cover.jpg`, { body: new TextEncoder().encode('COVER').buffer as ArrayBuffer, etag: 'e1' }]]);
  raw.prepare("INSERT INTO people (id, email, name, created_at) VALUES ('p1', 'a@b.c', 'A', 1)").run();
  raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(await sessionHash(TOKEN), 'p1', Date.now() + 9e6);
  raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_a', 'p1', 'x', 'X', 1, 1)").run();
  raw.prepare('INSERT INTO pages (id, track_id, made_by, title, cover, color, made_at, updated_at, lounge_at, link_gen) VALUES (?, ?, ?, ?, ?, ?, 1, 36, ?, ?)').run(ID, 'tr_a', 'p1', 'My "plan" — Three beds', cover, '#8ed0f7', lounge ? 1 : null, gen);
  const got = (k: string) => { const o = files.get(k); return o ? { ...o, httpEtag: `"${o.etag}"`, size: o.body.byteLength, body: new Response(o.body).body, arrayBuffer: async () => o.body } : null; };
  const R2 = { get: async (k: string) => got(k), head: async (k: string) => got(k), put: async (k: string, body: ArrayBuffer, o: { customMetadata?: Record<string, string> }) => { files.set(k, { body, etag: 'c', customMetadata: o.customMetadata }); } } as unknown as R2Bucket;
  return { DB: db, R2, ASSETS, APP_ORIGIN: ORIGIN, VAULT_SECRET: SECRET, ...img };
}
const get = (path: string, env: object, mine = false): Promise<Response> => handle(new Request(ORIGIN + path, mine ? { headers: { cookie: `tf_sess=${TOKEN}` } } : {}), env as never);
const links = (html: string, rel: string): string[] => [...html.matchAll(new RegExp(`<link rel="${rel}"[^>]*>`, 'g'))].map((m) => m[0]);
const href = (tag: string | undefined): string => (tag?.match(/href="([^"]*)"/)?.[1] ?? '').replace(/&amp;/g, '&');
type M = { id: string; name: string; short_name: string; start_url: string; scope: string; display: string; background_color: string; share_target?: unknown; icons: { src: string; sizes: string; type: string; purpose: string }[] };
const manifest = async (at: string, env: object, mine = false): Promise<M> => (await get(at, env, mine)).json() as Promise<M>;

describe('a work on a Home Screen', () => {
  it('opens that work, by its own name, colour and picture', async () => {
    const env = await world(), html = await (await get(`/?p=${ID}`, env)).text(), tags = links(html, 'manifest');
    expect(tags).toHaveLength(1);
    const m = await manifest(href(tags[0]), env);
    expect(m).toMatchObject({ id: `/?p=${ID}`, name: 'My "plan" — Three beds', short_name: 'My "plan"', start_url: `/?p=${ID}`, scope: '/', display: 'standalone', background_color: '#8ed0f7' });
    expect(m.icons).toEqual(['any', 'maskable'].map((purpose) => ({ src: `/play/${ID}/~icon.png?v=10`, sizes: '512x512', type: 'image/png', purpose })));
    // A file sent from another app is tiffin's to take, not a work's.
    expect(m.share_target).toBeUndefined();
    expect(html).toContain('<meta name="apple-mobile-web-app-title" content="My &quot;plan&quot;">');
    expect(links(html, 'apple-touch-icon').map(href)).toEqual([`/play/${ID}/~icon.png?v=10`]);
  });
  it('leaves tiffin itself as it was', async () => {
    const html = await (await get('/', await world())).text();
    expect(links(html, 'manifest')).toEqual(['<link rel="manifest" href="/manifest.webmanifest">']);
    expect(html).toContain('<meta name="apple-mobile-web-app-title" content="tiffin">');
    expect((await manifest('/manifest.webmanifest', await world())).start_url).toBe('/');
  });
  it('that is private opens by the key it was opened by, and its picture with it', async () => {
    const env = await world({ lounge: false }), k = (await linkKey({ VAULT_SECRET: SECRET }, ID))!;
    const html = await (await get(`/?p=${ID}&k=${k}`, env)).text(), m = await manifest(href(links(html, 'manifest')[0]), env);
    expect([m.id, m.start_url, m.icons[0]!.src]).toEqual([`/?p=${ID}`, `/?p=${ID}&k=${k}`, `/play/${ID}/~icon.png?v=10&k=${k}`]);
    expect(await (await get(m.icons[0]!.src, env)).text()).toBe('ICON');
  });
  it('that is its maker\'s own, opened with no key, keeps opening once they are signed out, by its live link; with none, by their sign-in', async () => {
    const env = await world({ lounge: false }), k = await linkKey({ VAULT_SECRET: SECRET }, ID), tag = links(await (await get(`/?p=${ID}`, env, true)).text(), 'manifest')[0];
    // Safari asks for a manifest with no cookie unless it is told to.
    expect(tag).toContain('crossorigin="use-credentials"');
    expect((await manifest(href(tag), env)).start_url).toBe(`/?p=${ID}&k=${k}`);
    const shut = await world({ lounge: false, gen: -1 }), at = href(links(await (await get(`/?p=${ID}`, shut, true)).text(), 'manifest')[0]);
    expect((await manifest(at, shut, true)).start_url).toBe(`/?p=${ID}`);
  });
  it('says nothing of a work the asker may not see, and still never opens another place than the one asked', async () => {
    const env = await world({ lounge: false });
    expect(links(await (await get(`/?p=${ID}`, env)).text(), 'manifest')).toEqual(['<link rel="manifest" href="/manifest.webmanifest">']);
    const [m, none] = [await manifest(`/manifest.webmanifest?p=${ID}`, env), await manifest('/manifest.webmanifest?p=pg_zzzzzzzzzzzz', env)];
    expect(m).toMatchObject({ name: 'tiffin', start_url: `/?p=${ID}` });
    expect(JSON.stringify(none).replaceAll('pg_zzzzzzzzzzzz', ID)).toBe(JSON.stringify(m));
    expect((await manifest('/manifest.webmanifest?p=<script>', env)).start_url).toBe('/');
    expect((await get(`/play/${ID}/~icon.png`, env)).status).toBe(404);
  });
  it('is kept by nobody else, and carries the public hardening', async () => {
    const r = await get(`/manifest.webmanifest?p=${ID}`, await world());
    expect([r.headers.get('content-type'), r.headers.get('cache-control'), r.headers.get('x-content-type-options')]).toEqual(['application/manifest+json; charset=utf-8', 'private, no-cache', 'nosniff']);
  });
  it('has the middle of its cover for a picture, square and made once; tiffin\'s mark where there is none or it cannot be made', async () => {
    const img = images(), env = await world({ img }), r = await get(`/play/${ID}/~icon.png?v=10`, env);
    expect([r.status, r.headers.get('content-type'), await r.text()]).toEqual([200, 'image/png', 'ICON']);
    expect(img.asked).toEqual([{ width: 512, height: 512, fit: 'cover' }, { format: 'image/png' }]);
    await get(`/play/${ID}/~icon.png`, env);
    expect(img.asked).toHaveLength(2);
    for (const w of [await world({ img: images(true) }), await world({ img: {} })]) {
      const x = await get(`/play/${ID}/~icon.png`, w);
      expect([x.status, x.headers.get('location')]).toEqual([302, '/icon-512.png']);
    }
    const bare = await world({ cover: null }), html = await (await get(`/?p=${ID}`, bare)).text();
    expect(links(html, 'apple-touch-icon').map(href)).toEqual(['/apple-touch-icon.png']);
    expect((await manifest(href(links(html, 'manifest')[0]), bare)).icons.map((i) => i.src)).toEqual(['/icon-192.png', '/icon-192.png', '/icon-512.png', '/icon-512.png']);
  });
});
