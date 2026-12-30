import { describe, expect, it } from 'vitest';
import { LIGHT_FROM } from '../src/page/card.js';
import { handle } from '../src/worker.js';
import { d1 } from './d1.js';

/* A cover as its maker sent it may weigh megabytes (12-30: a tenth of the Lounge's over 378 KB). The app is given a light copy; the work itself never is. */
const ORIGIN = 'https://staging.tiffin.club', ID = 'pg_abcdefghijkl', AT = `pages/${ID}/assets/cover.jpg`, KEPT = `pages/${ID}/~cover.webp`;
const APP = { 'sec-fetch-dest': 'image', 'sec-fetch-site': 'same-origin', accept: 'image/webp,image/avif,*/*' };
function world(size: number, made: () => Response) {
  const { db, raw } = d1(), files = new Map([[AT, { bytes: new Uint8Array(size), etag: 'e1', customMetadata: undefined as Record<string, string> | undefined }]]), asked: unknown[] = [], waits: Promise<unknown>[] = [];
  raw.prepare("INSERT INTO people (id, email, name, created_at) VALUES ('p1', 'a@b.c', 'A', 1)").run();
  raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_a', 'p1', 'x', 'X', 1, 1)").run();
  raw.prepare("INSERT INTO pages (id, track_id, made_by, title, cover, made_at, updated_at, lounge_at) VALUES (?, 'tr_a', 'p1', 'One', 'cover.jpg', 1, 36, 1)").run(ID);
  const got = async (k: string) => { const o = files.get(k); return o ? { ...o, httpEtag: `"${o.etag}"`, size: o.bytes.length, body: new Response(o.bytes).body } : null; };
  const R2 = { get: got, head: got, put: async (k: string, b: ArrayBuffer, o: { customMetadata?: Record<string, string> }) => { files.set(k, { bytes: new Uint8Array(b), etag: 'light', customMetadata: o.customMetadata }); } };
  const IMAGES = { input: () => ({ transform(t: unknown) { asked.push(t); return this; }, output: async () => ({ response: made }) }) };
  const env = { DB: db, R2, IMAGES, APP_ORIGIN: ORIGIN, WAIT: (p: Promise<unknown>) => { waits.push(p); } };
  const get = async (headers: Record<string, string>): Promise<Response> => { const r = await handle(new Request(`${ORIGIN}/play/${ID}/assets/cover.jpg`, { headers }), env as never); await Promise.all(waits); return r; };
  const is = async (headers: Record<string, string>): Promise<[string | null, number]> => { const r = await get(headers); return [r.headers.get('content-type'), (await r.arrayBuffer()).byteLength]; };
  return { files, asked, get, is };
}
const light = (): Response => new Response(new Uint8Array(40_000));

describe('a cover in the app', () => {
  it('is as it was sent for the first who asks, and light for everyone after, made once', async () => {
    const w = world(300_000, light);
    expect(await w.is(APP)).toEqual(['image/jpeg', 300_000]); expect(await w.is(APP)).toEqual(['image/webp', 40_000]); await w.is(APP);
    expect(w.asked).toEqual([{ width: 1920, height: 2796, fit: 'scale-down' }]);
    const r = await w.get(APP); expect([r.headers.get('vary'), r.headers.get('etag')]).toEqual(['Sec-Fetch-Site, Accept', '"light"']);
    expect((await w.get({ ...APP, 'if-none-match': '"light"' })).status).toBe(304);
    // Another cover: another copy.
    w.files.get(AT)!.etag = 'e2'; expect(await w.is(APP)).toEqual(['image/jpeg', 300_000]); expect(await w.is(APP)).toEqual(['image/webp', 40_000]);
  });
  it('is the file as it was sent in a work\'s own frame, by its address, and in a browser that reads no WebP', async () => {
    const w = world(300_000, light); await w.get(APP);
    for (const h of [{ ...APP, 'sec-fetch-site': 'cross-site' }, {}, { ...APP, accept: 'image/png' }, { ...APP, 'sec-fetch-dest': 'empty' }]) expect(await w.is(h as Record<string, string>)).toEqual(['image/jpeg', 300_000]);
  });
  it('stays as it was sent where it is light already, or no lighter one can be made, and that is tried once', async () => {
    const small = world(LIGHT_FROM - 1, light); await small.is(APP); expect(await small.is(APP)).toEqual(['image/jpeg', LIGHT_FROM - 1]); expect(small.asked).toEqual([]);
    for (const made of [() => new Response(new Uint8Array(290_000)), () => { throw new Error('9422'); }]) {
      const w = world(300_000, made); for (let i = 0; i < 3; i++) expect(await w.is(APP)).toEqual(['image/jpeg', 300_000]);
      expect(w.asked).toHaveLength(1); expect(w.files.get(KEPT)!.bytes).toHaveLength(0);
    }
  });
});
