import { describe, expect, it } from 'vitest';
import { privateHost } from '../src/safety/hosts.js';
import { publicGet, readUpTo } from '../src/safety/get.js';
import { bringAll } from '../src/page/bundle.js';
import { readArticles } from '../src/make/see.js';
import { readStore } from '../src/store/read.js';

/*
 * An address someone else names (a page's file, a store, an article) is read through one door (security audit 12-23): each
 * redirect is checked before it is followed, a slow server is let go, and no more of a body is read than may be kept.
 */
const moved = (to: string, status = 302): Response => new Response('moved', { status, headers: { location: to } });
const web = (answers: Record<string, () => Response>) => {
  const asked: { url: string; init: RequestInit | undefined }[] = [];
  return { asked, urls: () => asked.map((a) => a.url), get: async (url: string, init?: RequestInit): Promise<Response> => { asked.push({ url, init }); const a = answers[url]; if (!a) throw new TypeError('no ' + url); return a(); } };
};
/** A body with no length said, that counts what is taken from it. */
const endless = (chunk: number) => {
  const taken = { bytes: 0, stopped: false };
  return { taken, body: () => new ReadableStream<Uint8Array>({ pull(c) { taken.bytes += chunk; c.enqueue(new Uint8Array(chunk)); }, cancel() { taken.stopped = true; } }) };
};

describe('an address somebody else names', () => {
  it('is followed where it moves, each step checked, and says where it landed', async () => {
    const w = web({ 'https://a.example/1': () => moved('/2', 301), 'https://a.example/2': () => moved('https://b.example/3', 307), 'https://b.example/3': () => new Response('here') });
    const got = await publicGet(w.get, 'https://a.example/1', { headers: { accept: '*/*' } }, 1000);
    expect(got?.url).toBe('https://b.example/3');
    expect(await got?.res.text()).toBe('here');
    // workerd takes only 'follow' and 'manual'; followed by itself, a step could not be checked.
    expect(w.asked.map((a) => a.init?.redirect)).toEqual(['manual', 'manual', 'manual']);
    expect(w.asked.every((a) => a.init?.signal instanceof AbortSignal)).toBe(true);
  });

  it('is not followed off the open web, in a circle, or to nowhere', async () => {
    for (const to of ['https://127.0.0.1/x', 'https://169.254.169.254/latest/meta-data/', 'https://[::1]/', 'https://localhost./', 'https://me:pw@b.example/', 'file:///etc/passwd', 'https://']) {
      const w = web({ 'https://a.example/1': () => moved(to) });
      expect(await publicGet(w.get, 'https://a.example/1', {}, 1000), to).toBeNull();
      expect(w.urls(), to).toEqual(['https://a.example/1']);
    }
    const round = web({ 'https://a.example/1': () => moved('https://a.example/1') });
    expect(await publicGet(round.get, 'https://a.example/1', {}, 1000)).toBeNull();
    expect(round.asked.length).toBeLessThanOrEqual(6);
    expect(await publicGet(web({ 'https://a.example/1': () => new Response(null, { status: 302 }) }).get, 'https://a.example/1', {}, 1000)).toBeNull();
    const inside = web({});
    expect(await publicGet(inside.get, 'https://10.0.0.1/', {}, 1000)).toBeNull();
    expect(inside.asked).toEqual([]);
  });

  it('is asked at https\'s own port alone, named there or moved there', async () => {
    const w = web({ 'https://a.example/1': () => moved('https://b.example:8443/'), 'https://b.example:8443/': () => new Response('a service'), 'https://a.example/2': () => moved('https://b.example:443/'), 'https://b.example/': () => new Response('here') });
    expect(await publicGet(w.get, 'https://b.example:8443/', {}, 1000)).toBeNull();
    expect(await publicGet(w.get, 'https://a.example/1', {}, 1000)).toBeNull();
    expect(w.urls()).toEqual(['https://a.example/1']);
    expect((await publicGet(w.get, 'https://a.example/2', {}, 1000))?.url).toBe('https://b.example/');
  });

  it('gives no more of its body than asked for, and lets the rest go', async () => {
    const e = endless(1000);
    expect(await readUpTo(new Response(e.body()), 5000)).toMatchObject({ whole: false, bytes: { length: 5000 } });
    expect(e.taken.stopped).toBe(true);
    expect(e.taken.bytes).toBeLessThan(10_000);
    expect(await readUpTo(new Response('12345'), 5)).toMatchObject({ whole: true, bytes: { length: 5 } });
    expect(await readUpTo(new Response(null), 5)).toMatchObject({ whole: true, bytes: { length: 0 } });
  });
});

describe('hosts no fetch may reach', () => {
  const host = (u: string): string => new URL(u).hostname;
  it('are known however the address is written: a URL gives an IPv4 back in one form', () => {
    for (const u of ['https://2130706433/', 'https://0x7f000001/', 'https://0177.0.0.1/', 'https://127.1/', 'https://127.0.0.1./', 'https://0xa9.0xfe.0xa9.0xfe/', 'https://１２７.0.0.1/', 'https://[::ffff:127.0.0.1]/', 'https://localhost./', 'https://db.internal./', 'https://printer.local/', 'https://198.18.0.1/', 'https://192.0.0.8/', 'https://224.0.0.1/', 'https://255.255.255.255/', 'https://0.0.0.0/']) expect(privateHost(host(u)), u).toBe(true);
  });
  it('are not the open web\'s', () => {
    for (const u of ['https://example.com/', 'https://example.com./', 'https://198.20.0.1/', 'https://192.0.66.1/', 'https://223.5.5.5/', 'https://100.128.0.1/', 'https://10.example.com/', 'https://localhost.example.com/']) expect(privateHost(host(u)), u).toBe(false);
  });
});

describe('where it is used', () => {
  const png = (body: BodyInit = new Uint8Array([1, 2, 3])): Response => new Response(body, { headers: { 'content-type': 'image/png' } });

  it('a page\'s file is brought through a redirect, and never from inside', async () => {
    const w = web({ 'https://a.example/x.png': () => moved('https://cdn.example/x.png'), 'https://cdn.example/x.png': () => png(), 'https://a.example/in.png': () => moved('https://169.254.169.254/x.png'), 'https://169.254.169.254/x.png': () => png() });
    expect(await bringAll('', [{ name: 'x.png', url: 'https://a.example/x.png' }], w.get)).toMatchObject({ assets: [{ name: 'x.png', type: 'image/png' }] });
    expect(await bringAll('', [{ name: 'in.png', url: 'https://a.example/in.png' }], w.get)).toEqual({ error: 'ASSET_UNREADABLE' });
    expect(w.urls()).not.toContain('https://169.254.169.254/x.png');
    expect(await bringAll('', [{ name: 'x.png', url: 'https://a.example:8443/x.png' }], w.get)).toEqual({ error: 'BAD_ASSET' });
  });

  it('a page\'s files stop being read once they are past what a page may weigh, together too', async () => {
    const one = endless(1 << 20);
    expect(await bringAll('', [{ name: 'x.png', url: 'https://a.example/x.png' }], async () => png(one.body()))).toEqual({ error: 'ASSET_TOO_BIG' });
    expect(one.taken.stopped).toBe(true);
    expect(one.taken.bytes).toBeLessThan(20 << 20);
    const many = Array.from({ length: 8 }, () => endless(1 << 20));
    expect(await bringAll('', many.map((_, i) => ({ name: `${i}.png`, url: `https://a.example/${i}.png` })), async (u) => png(many[Number(/(\d)\.png/.exec(u)![1])]!.body()))).toEqual({ error: 'ASSET_TOO_BIG' });
    expect(many.reduce((n, e) => n + e.taken.bytes, 0)).toBeLessThan(48 << 20);
  });

  it('an article led inside is not read, and one that moved is kept under where it landed', async () => {
    const words = '<!doctype html><html><head><title>T</title></head><body><main><p>' + 'Orders doubled from the last quarter, said the maker on Tuesday. '.repeat(12) + '</p></main></body></html>';
    const html = (): Response => new Response(words, { headers: { 'content-type': 'text/html' } });
    const w = web({ 'https://a.example/in': () => moved('https://10.0.0.1/x'), 'https://10.0.0.1/x': html, 'https://a.example/old': () => moved('https://b.example/new'), 'https://b.example/new': html });
    const env = { CSIDE: { fetch: async () => Response.json({ outs: [] }) } as unknown as Fetcher };
    const seen = await readArticles(env, 'run_x', ['https://a.example/in', 'https://a.example/old'].map((url) => ({ url, from: url })), w.get);
    expect(seen.map((s) => s.url)).toEqual(['https://b.example/new']);
    expect(w.urls()).not.toContain('https://10.0.0.1/x');
  });

  it('a store led inside is not read', async () => {
    const w = web({ 'https://shop.example/': () => moved('https://192.168.0.1/'), 'https://192.168.0.1/': () => new Response('<html></html>', { headers: { 'content-type': 'text/html' } }) });
    await readStore(new URL('https://shop.example/'), w.get).catch(() => null);
    expect(w.urls()[0]).toBe('https://shop.example/');
    expect(w.urls()).not.toContain('https://192.168.0.1/');
  });
});
