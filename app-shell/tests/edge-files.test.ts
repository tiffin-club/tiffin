import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HOLD_S } from '../src/page/edge.js';
import { FILES_MS } from '../src/page/playing.js';
import { edgeCache } from './edge-cache.js';
import { fakeClock, html, world } from './look-world.js';

/*
 * What anyone may have of a work's files is given from the edge once one person there had it (src/page/edge.ts). Whether the
 * asker may have it is decided first, as ever: a page stopped gives nothing, however lately its files were held.
 */
type W = ReturnType<typeof world>;
const g = globalThis as { caches?: unknown }, was = g.caches;
let edge = edgeCache();
beforeEach(() => { fakeClock(); edge = edgeCache(); g.caches = { default: edge.cache }; });
afterEach(() => { vi.useRealTimers(); g.caches = was; });

const COVER = 'tiffin-front.jpg', bytes = (...n: number[]): Uint8Array<ArrayBuffer> => new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...n]);
async function made(lounge = true): Promise<{ w: W; id: string; base: string; reads: string[]; rest: () => Promise<unknown>; ask: (path: string, headers?: Record<string, string>) => Promise<Response> }> {
  const waits: Promise<unknown>[] = [], w = world({ phone: 0, rest: 0 }, { CSIDE: undefined, VAULT_SECRET: Buffer.alloc(32, 7).toString('base64'), WAIT: (p: Promise<unknown>) => { waits.push(p); } });
  const id = ((await w.put({ html: html().replace('</section>', '<img src="a.png" alt=""></section>'), assets: [{ name: 'a.png', base64: Buffer.from(bytes(1)).toString('base64') }] })).out[0] as { id: string }).id;
  if (lounge) w.raw.prepare('UPDATE pages SET lounge_at = 1 WHERE id = ?').run(id);
  const r2 = (w.env as unknown as { R2: R2Bucket }).R2, real = r2.get.bind(r2), reads: string[] = [];
  const base = (await (await w.web(`/play/${id}`)).text()).match(/<base href="([^"]+)"/)![1]!;
  // As R2 answers: its ETag, when it was put, and the one range asked for.
  const put = new Map<string, Date>(), asPut = r2.put.bind(r2), day = new Date(Date.now() - 1000);
  r2.put = (async (k: string, v: never, o?: never) => { put.set(k, new Date()); return asPut(k, v, o); }) as typeof r2.put;
  r2.get = (async (k: string, o?: { range?: Headers }) => {
    reads.push(k);
    const f = await real(k); if (!f) return null;
    const all = new Uint8Array(await f.arrayBuffer()), m = /^bytes=(\d+)-(\d*)$/.exec(o?.range?.get('range') ?? ''), from = m ? Number(m[1]) : 0, part = all.slice(from, m?.[2] ? Number(m[2]) + 1 : undefined), etag = `e${all.join('')}`;
    return { size: all.length, etag, httpEtag: `"${etag}"`, uploaded: put.get(k) ?? day, ...(m ? { range: { offset: from, length: part.length } } : {}), body: new Blob([part]).stream(), text: async () => new TextDecoder().decode(part), json: async () => JSON.parse(new TextDecoder().decode(part)) as unknown, arrayBuffer: async () => part.buffer };
  }) as never;
  await Promise.all(waits.splice(0)); vi.setSystemTime(Date.now() + 1000);
  await w.web(`/play/${id}`); reads.length = 0;
  return { w, id, base, reads, rest: () => Promise.all(waits.splice(0)), ask: (path, headers = {}) => w.web(path, { headers }, null) };
}
/** What of a page's files the edge holds. */
const files = (): string[] => [...edge.kept.keys()].filter((k) => k.includes('/__file/'));
const body = async (r: Response): Promise<number[]> => [...new Uint8Array(await r.arrayBuffer())];

describe('a file anyone may have', () => {
  it('is read from where it is kept once, and given from the edge after, the same in every way', async () => {
    const p = await made(), first = await p.ask(p.base + 'a.png'), had = [...first.headers];
    expect(await body(first)).toEqual([...bytes(1)]); await p.rest();
    p.reads.length = 0;
    const again = await p.ask(p.base + 'a.png');
    expect(p.reads).toEqual([]);
    expect([...again.headers].filter(([k]) => k !== 'content-length')).toEqual(had);
    expect(again.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    expect(await body(again)).toEqual([...bytes(1)]);
  });

  it('is not given once its page is stopped, whatever the edge holds', async () => {
    const p = await made();
    await p.ask(p.base + 'a.png'); await p.rest();
    p.w.raw.prepare('UPDATE pages SET disabled_at = 1 WHERE id = ?').run(p.id);
    vi.setSystemTime(Date.now() + FILES_MS);
    expect((await p.ask(p.base + 'a.png')).status).toBe(404);
  });

  it('is asked for in ranges, and again by its ETag, as where it is kept', async () => {
    const p = await made(), etag = (await p.ask(p.base + 'a.png')).headers.get('etag')!; await p.rest(); p.reads.length = 0;
    const part = await p.ask(p.base + 'a.png', { range: 'bytes=0-3' });
    expect([part.status, part.headers.get('content-range')]).toEqual([206, 'bytes 0-3/9']);
    expect(await body(part)).toEqual([...bytes(1)].slice(0, 4));
    const same = await p.ask(p.base + 'a.png', { 'if-none-match': `W/${etag}` });
    expect([same.status, same.headers.get('etag'), await same.text()]).toEqual([304, etag, '']);
    expect(p.reads).toEqual([]);
  });

  it('first asked for in a range, as a film is, is held whole for the next', async () => {
    const p = await made(), part = await p.ask(p.base + 'a.png', { range: 'bytes=0-3' });
    expect(part.status).toBe(206); await p.rest(); p.reads.length = 0;
    expect(await body(await p.ask(p.base + 'a.png'))).toEqual([...bytes(1)]);
    expect(p.reads).toEqual([]);
  });

  it('is another file at the address of another version, and held no longer than a day', async () => {
    const p = await made(); await p.ask(p.base + 'a.png'); await p.rest();
    const [at] = files();
    expect(at).toContain(p.base.match(/~v([0-9a-f]{10})/)![1]!);
    expect(edge.kept.get(at!)!.until - Date.now()).toBeLessThanOrEqual(HOLD_S * 1000);
  });
});

describe('a cover', () => {
  const cover = async (): Promise<Awaited<ReturnType<typeof made>> & { at: string }> => {
    const p = await made(); await (p.w.env as unknown as { R2: R2Bucket }).R2.put(`pages/${p.id}/assets/${COVER}`, bytes(7), { httpMetadata: { contentType: 'image/jpeg' } });
    p.w.raw.prepare('UPDATE pages SET cover = ? WHERE id = ?').run(COVER, p.id); vi.setSystemTime(Date.now() + FILES_MS);
    return { ...p, at: `/play/${p.id}/assets/${COVER}` };
  };
  it('is given from the edge too, for what is left of its short while', async () => {
    const p = await cover();
    expect((await p.ask(p.at)).headers.get('cache-control')).toBe('public, max-age=600'); await p.rest(); p.reads.length = 0;
    vi.setSystemTime(Date.now() + 200_000);
    const again = await p.ask(p.at);
    expect(p.reads).toEqual([]);
    expect(again.headers.get('cache-control')).toBe('public, max-age=400');
    vi.setSystemTime(Date.now() + 401_000);
    await p.ask(p.at); expect(p.reads.length).toBeGreaterThan(0);
  });
  it('in the light copy the app shows is never given to a frame that asks for it as it was sent, nor the other way', async () => {
    const p = await cover(), r2 = (p.w.env as unknown as { R2: R2Bucket }).R2, app = { 'sec-fetch-dest': 'image', 'sec-fetch-site': 'same-origin', accept: 'image/webp,*/*' };
    await p.ask(p.at); await p.rest(); await p.ask(p.at, app); await p.rest();
    expect(files().map((k) => k.includes('/plain-light/')).sort()).toEqual([false, true]);
    await r2.put(`pages/${p.id}/assets/${COVER}`, bytes(8), { httpMetadata: { contentType: 'image/jpeg' } });
    for (const h of [{}, app]) expect((await p.ask(p.at, h)).headers.get('vary')).toBe('Sec-Fetch-Site, Accept');
  });
});

describe('a file that is somebody\'s', () => {
  it('is never held at the edge', async () => {
    const p = await made(false);
    expect((await p.ask(p.base + 'a.png')).status).toBe(200);
    expect((await p.w.web(`/play/${p.id}/assets/a.png`)).status).toBe(200);
    await p.rest();
    expect(files()).toEqual([]);
  });
});
