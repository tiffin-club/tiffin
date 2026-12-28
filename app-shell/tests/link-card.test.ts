import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { handle } from '../src/worker.js';
import { CARD_H, CARD_W, placeOf } from '../src/page/card.js';
import { linkKey } from '../src/page/link.js';
import { d1 } from './d1.js';

/*
 * Review 12-23: 45 of the Lounge's 54 covers stand upright, and a site shows a link's picture lying down (X at 2:1), so a
 * shared work was the middle strip of its cover.
 */
const ORIGIN = 'https://staging.tiffin.club', SECRET = btoa(String.fromCharCode(...new Uint8Array(32).fill(5))), ID = 'pg_abcdefghijkl';
const SHELL = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
const ASSETS = { fetch: async () => new Response(SHELL, { headers: { 'content-type': 'text/html' } }) } as unknown as Fetcher;
type Obj = { body: ArrayBuffer; etag: string; customMetadata?: Record<string, string> };

/** Images as the Worker calls it: what each picture was asked to become, and one JPEG back. */
function images(size: { width: number; height: number }, fail = false) {
  const asked: unknown[] = [];
  const one = (): object => ({
    transform(t: unknown) { asked.push(t); return this; }, draw(_: unknown, at: unknown) { asked.push(at); return this; },
    output: async () => { if (fail) throw new Error('9422'); return { response: () => new Response('CARD') }; },
  });
  return { asked, IMAGES: { info: async () => ({ format: 'image/jpeg', fileSize: 1, ...size }), input: one } as unknown as ImagesBinding };
}
function world({ lounge = true, cover = 'cover.jpg' as string | null, img = images({ width: 390, height: 844 }) as { IMAGES?: ImagesBinding } } = {}) {
  const { db, raw } = d1(), files = new Map<string, Obj>([[`pages/${ID}/assets/cover.jpg`, { body: new TextEncoder().encode('COVER').buffer as ArrayBuffer, etag: 'e1' }]]);
  raw.prepare("INSERT INTO people (id, email, name, created_at) VALUES ('p1', 'a@b.c', 'A', 1)").run();
  raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_a', 'p1', 'x', 'X', 1, 1)").run();
  raw.prepare('INSERT INTO pages (id, track_id, made_by, title, cover, made_at, updated_at, lounge_at) VALUES (?, ?, ?, ?, ?, 1, 36, ?)').run(ID, 'tr_a', 'p1', 'One "sheet"', cover, lounge ? 1 : null);
  const got = (k: string) => { const o = files.get(k); return o ? { ...o, httpEtag: `"${o.etag}"`, size: o.body.byteLength, body: new Response(o.body).body, arrayBuffer: async () => o.body } : null; };
  const R2 = { get: async (k: string) => got(k), head: async (k: string) => got(k), put: async (k: string, body: ArrayBuffer, o: { customMetadata?: Record<string, string> }) => { files.set(k, { body, etag: 'c', customMetadata: o.customMetadata }); } } as unknown as R2Bucket;
  return { files, env: { DB: db, R2, ASSETS, APP_ORIGIN: ORIGIN, VAULT_SECRET: SECRET, ...img } };
}
const get = (path: string, env: object): Promise<Response> => handle(new Request(ORIGIN + path), env as never);
const meta = (html: string, p: string): string | undefined => html.match(new RegExp(`<meta property="${p}" content="([^"]*)">`))?.[1];

describe('the picture a shared link carries', () => {
  it('is named with its size, its words and an address of its own for each change', async () => {
    const html = await (await get(`/?p=${ID}`, world().env)).text();
    expect(meta(html, 'og:image')).toBe(`${ORIGIN}/play/${ID}/~card.jpg?v=10`);
    expect([meta(html, 'og:image:width'), meta(html, 'og:image:height'), meta(html, 'og:image:alt')]).toEqual(['1200', '630', 'One &quot;sheet&quot;']);
    expect(html).toMatch(/name="twitter:card" content="summary_large_image"/);
    // The screen the link opens on still holds the cover itself.
    expect(html).toContain(`<link rel="preload" as="image" href="${ORIGIN}/play/${ID}/assets/cover.jpg">`);
  });
  it('is the whole cover in the middle, on its own blurred light; X\'s cut to 2:1 takes none of it', () => {
    const at = placeOf(390, 844)!;
    expect(at.width / at.height).toBeCloseTo(390 / 844, 2);
    expect(Math.abs(at.left * 2 + at.width - CARD_W)).toBeLessThanOrEqual(1);
    expect(at.top).toBeGreaterThanOrEqual((CARD_H - CARD_W / 2) / 2);
    expect(placeOf(1200, 630)).toBeNull();
    const wide = placeOf(2400, 600)!;
    expect(wide.left).toBeGreaterThanOrEqual(0); expect(wide.width).toBeLessThanOrEqual(CARD_W);
  });
  it('is made once, kept beside the page, and made again when the cover is another', async () => {
    const img = images({ width: 390, height: 844 }), { env, files } = world({ img });
    const r = await get(`/play/${ID}/~card.jpg?v=10`, env);
    expect([r.status, r.headers.get('content-type'), await r.text()]).toEqual([200, 'image/jpeg', 'CARD']);
    expect(img.asked).toEqual([expect.objectContaining({ width: 1200, height: 630, fit: 'cover', blur: 60 }), expect.objectContaining({ height: 590 }), expect.objectContaining({ top: 20 })]);
    await get(`/play/${ID}/~card.jpg`, env);
    expect(img.asked).toHaveLength(3);
    files.get(`pages/${ID}/assets/cover.jpg`)!.etag = 'e2';
    await get(`/play/${ID}/~card.jpg`, env);
    expect(img.asked).toHaveLength(6);
  });
  it('is the cover itself where it cannot be made', async () => {
    for (const img of [{}, images({ width: 390, height: 844 }, true)]) {
      const r = await get(`/play/${ID}/~card.jpg`, world({ img }).env);
      expect([r.status, r.headers.get('location')]).toEqual([302, `/play/${ID}/assets/cover.jpg`]);
    }
  });
  it('of a private work is behind the same key as its link, and of one with no cover is not there', async () => {
    const { env } = world({ lounge: false }), k = (await linkKey({ VAULT_SECRET: SECRET }, ID))!;
    expect((await get(`/play/${ID}/~card.jpg`, env)).status).toBe(404);
    const r = await get(`/play/${ID}/~card.jpg?k=${k}`, env);
    expect([r.status, r.headers.get('cache-control')]).toEqual([200, 'private, max-age=600']);
    expect(meta(await (await get(`/?p=${ID}&k=${k}`, env)).text(), 'og:image')).toBe(`${ORIGIN}/play/${ID}/~card.jpg?v=10&amp;k=${k}`);
    expect((await get(`/play/${ID}/~card.jpg`, world({ cover: null }).env)).status).toBe(404);
    expect(await (await get(`/?p=${ID}`, world({ cover: null }).env)).text()).not.toMatch(/og:image/);
  });
  it('is drawn on every host alike', () => {
    const toml = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
    for (const at of ['images', 'env.staging.images', 'env.hermes.images']) expect(toml).toContain(`[${at}]\nbinding = "IMAGES"`);
  });
});
