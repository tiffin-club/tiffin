import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { account } from '../src/account/auth.js';
import { pages, patchData, revertPage, updatePage } from '../src/page/bundle.js';
import { sourceKey } from '../src/page/link.js';
import { withOwnImports } from '../src/play/imports.js';
import { FILES_MS } from '../src/page/playing.js';
import { d1 } from './d1.js';

/*
 * A page's files follow the page (owner 12-21, red-team review; src/page/link.ts). Before, /play/<id>/assets/<name> was
 * served to anyone who knew the page's id, kept a year, even after its owner stopped its link.
 */
const ORIGIN = 'https://staging.tiffin.club';
/** A page stopped stops its files within this (src/page/playing.ts). */
const later = (): void => { vi.setSystemTime(Date.now() + FILES_MS); };
afterEach(() => { vi.useRealTimers(); });
const md5 = (b: Uint8Array): string => createHash('md5').update(b).digest('hex');

function bucket() {
  const kept = new Map<string, { bytes: Uint8Array; type: string; at: number }>();
  const r2 = {
    put: async (k: string, v: unknown, o?: { httpMetadata?: { contentType?: string } }) => {
      const bytes = typeof v === 'string' ? new TextEncoder().encode(v) : v instanceof Uint8Array ? v : v instanceof ReadableStream ? new Uint8Array(await new Response(v).arrayBuffer()) : new Uint8Array(v as ArrayBuffer);
      kept.set(k, { bytes, type: o?.httpMetadata?.contentType ?? '', at: Date.now() }); return { etag: md5(bytes) };
    },
    head: async (k: string) => (kept.has(k) ? { size: kept.get(k)!.bytes.length } : null),
    list: async (o: { prefix: string }) => ({ objects: [...kept.entries()].filter(([k]) => k.startsWith(o.prefix)).map(([key, v]) => ({ key, size: v.bytes.length })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
    get: async (k: string, opt?: { range?: Headers }) => {
      const o = kept.get(k);
      if (!o) return null;
      const m = /bytes=(\d+)-(\d*)/.exec(opt?.range?.get('range') ?? '');
      const offset = m ? Number(m[1]) : 0, end = m && m[2] ? Number(m[2]) + 1 : o.bytes.length;
      const part = o.bytes.slice(offset, end);
      return { size: o.bytes.length, uploaded: new Date(o.at), httpEtag: `"${md5(o.bytes)}"`, ...(m ? { range: { offset, length: part.length } } : {}), body: new Blob([part]).stream(), text: async () => new TextDecoder().decode(part), arrayBuffer: async () => part.slice().buffer, httpMetadata: { contentType: o.type } };
    },
  };
  return { r2: r2 as unknown as R2Bucket, kept };
}

async function world() {
  const shared = d1(), { r2, kept } = bucket();
  const env = { DB: shared.db, R2: r2, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase', VAULT_SECRET: btoa(String.fromCharCode(...new Uint8Array(32).fill(9))) };
  const jar = new Map<string, string>();
  const go = async (path: string, init: { method?: string; body?: BodyInit; json?: unknown; headers?: Record<string, string> } = {}): Promise<Response> => {
    const headers = new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '), ...init.headers });
    if (init.method && init.method !== 'GET') headers.set('x-tiffin', '1');
    const req = new Request(ORIGIN + path, { method: init.method ?? 'GET', headers, ...(init.json !== undefined ? { body: JSON.stringify(init.json) } : init.body !== undefined ? { body: init.body } : {}) });
    const r = (await account(req, env as never)) ?? (await pages(req, env, async () => new Response('no', { status: 404 })))!;
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
    return r;
  };
  await go('/api/me'); await go('/auth/test', { method: 'POST' }); await go('/api/age', { method: 'POST', json: { year: 1990 } }); await go('/api/join', { method: 'POST', json: {} });
  const anon = async (path: string, headers: Record<string, string> = {}): Promise<Response> => (await pages(new Request(ORIGIN + path, { headers }), env, async () => new Response('no', { status: 404 })))!;
  return { go, kept, anon, raw: shared.raw, env };
}

const PAGE = '<!doctype html><html><head><title>t</title></head><body><canvas></canvas><script src="app.js"></script></body></html>';

async function published(w: Awaited<ReturnType<typeof world>>): Promise<string> {
  const pub = await w.go('/api/pages', { method: 'POST', json: { subject: 'Files', title: 'Files', html: PAGE, assets: [{ name: 'app.js', base64: Buffer.from('console.log(1)').toString('base64') }, { name: 'data/secret.json', base64: Buffer.from('{"salary":1}').toString('base64') }] } });
  expect(pub.status).toBe(200);
  return ((await pub.json()) as { id: string }).id;
}
const baseOf = async (w: Awaited<ReturnType<typeof world>>, id: string): Promise<string> => (await (await w.go(`/play/${id}`)).text()).match(/<base href="([^"]+)">/)![1]!;

describe('a private page\'s files', () => {
  it('are not there for someone who knows only the page\'s id', async () => {
    const w = await world(), id = await published(w);
    expect((await w.anon(`/play/${id}/assets/data/secret.json`)).status).toBe(404);
    expect((await w.anon(`/play/${id}/app.js`)).status).toBe(404);
    expect((await w.anon(`/play/${id}/~AAAAAAAAAAAAAAAAAAAAAA/assets/app.js`)).status).toBe(404);
  });
  it('are there for their owner, privately, and for the page as it plays under its files key', async () => {
    const w = await world(), id = await published(w);
    const own = await w.go(`/play/${id}/assets/app.js`);
    expect(own.status).toBe(200);
    expect(own.headers.get('cache-control')).toBe('private, max-age=600');
    const base = await baseOf(w, id);
    expect(base).toMatch(new RegExp(`^/play/${id}/~[A-Za-z0-9_-]{22}/~v[0-9a-f]{10}/$`));
    // The sandboxed page sends no cookie: its own files come by the key in its base.
    const played = await w.anon(base + 'assets/data/secret.json');
    expect(played.status).toBe(200);
    expect(played.headers.get('content-security-policy')).toContain('sandbox');
  });
  it('are there by the live link\'s key, and shut with the link when it is stopped', async () => {
    const w = await world(), id = await published(w);
    const { key } = (await (await w.go(`/api/pages/${id}/link`, { method: 'POST', json: {} })).json()) as { key: string };
    const base = await baseOf(w, id);
    expect((await w.anon(`/play/${id}/assets/app.js?k=${encodeURIComponent(key)}`)).status).toBe(200);
    expect((await w.anon(base + 'assets/app.js')).status).toBe(200);
    expect((await w.go(`/api/pages/${id}/link`, { method: 'POST', json: { stop: true } })).status).toBe(200);
    later();
    expect((await w.anon(`/play/${id}/assets/app.js?k=${encodeURIComponent(key)}`)).status).toBe(404);
    expect((await w.anon(base + 'assets/app.js')).status).toBe(404);
    // The owner still plays it, under a new files key.
    expect(await baseOf(w, id)).not.toBe(base);
    expect((await w.go(`/play/${id}/assets/app.js`)).status).toBe(200);
  });
  it('of a page in the Lounge stay open to anyone, kept a year at the address the page plays them from', async () => {
    const w = await world(), id = await published(w);
    await lounge(w, id);
    const base = await baseOf(w, id);
    expect(base).toMatch(new RegExp(`^/play/${id}/~v[0-9a-f]{10}/$`));
    const r = await w.anon(base + 'assets/app.js');
    expect(r.status).toBe(200);
    expect(r.headers.get('cache-control')).toBe(YEAR);
    // By its plain address (a cover in a feed) the file may be another tomorrow: a short while, then asked again.
    const plain = await w.anon(`/play/${id}/assets/app.js`);
    expect(plain.status).toBe(200);
    expect(plain.headers.get('cache-control')).toBe(SHORT);
    expect(plain.headers.get('etag')).toBe(r.headers.get('etag'));
  });
});

/*
 * A file replaced under its own name plays at once (owner 12-22): the page's base names its files as they are now
 * (~v<stamp>), so a browser that kept the old bytes a year asks for the new ones at another address.
 */
const YEAR = 'public, max-age=31536000, immutable', SHORT = 'public, max-age=600';
type World = Awaited<ReturnType<typeof world>>;
const lounge = async (w: World, id: string): Promise<void> => { expect((await w.go(`/api/pages/${id}/lounge`, { method: 'POST', json: { on: true } })).status).toBe(200); };
const ownerOf = (w: World, id: string): string => (w.raw.prepare('SELECT made_by FROM pages WHERE id = ?').get(id) as { made_by: string }).made_by;
const replace = async (w: World, id: string, code: string): Promise<void> => {
  const [out, status] = await updatePage(w.env as never, ownerOf(w, id), id, { html: PAGE, assets: [{ name: 'app.js', base64: Buffer.from(code).toString('base64') }] });
  expect(status, JSON.stringify(out)).toBe(200);
};
const text = async (r: Response): Promise<string> => { expect(r.status).toBe(200); return r.text(); };

describe('a page\'s file replaced under the same name', () => {
  it('is asked for at a new address, and new data alone keeps the old one', async () => {
    const w = await world(), id = await published(w), before = await baseOf(w, id);
    expect((await patchData(w.env as never, ownerOf(w, id), id, { n: 1 }))[1]).toBe(200);
    expect(await baseOf(w, id)).toBe(before);
    await replace(w, id, 'console.log(2)');
    const after = await baseOf(w, id);
    expect(after).not.toBe(before);
    expect(await text(await w.anon(after + 'app.js'))).toBe('console.log(2)');
  });
  it('is asked for at a new address when it was put on its own', async () => {
    const w = await world(), id = await published(w), before = await baseOf(w, id);
    const put = await w.go(`/api/pages/${id}/assets/app.js`, { method: 'PUT', body: 'console.log(3)', headers: { 'content-length': '14' } });
    expect(put.status).toBe(200);
    expect(await baseOf(w, id)).not.toBe(before);
  });
  it('is never kept a year under a stamp that is not the page\'s now, which a revert would bring back', async () => {
    const w = await world(), id = await published(w);
    await lounge(w, id);
    const before = await baseOf(w, id);
    await replace(w, id, 'console.log(2)');
    // A page opened before the change asks late, under its old base: it gets what is there, for a short while.
    const late = await w.anon(before + 'app.js');
    expect(late.headers.get('cache-control')).toBe(SHORT);
    expect((await w.anon(`/play/${id}/~v0123456789/app.js`)).headers.get('cache-control')).toBe(SHORT);
    expect((await revertPage(w.env as never, ownerOf(w, id), id, 1))[1]).toBe(200);
    later();
    expect(await baseOf(w, id)).toBe(before);
    const back = await w.anon(before + 'app.js');
    expect(back.headers.get('cache-control')).toBe(YEAR);
    expect(await text(back)).toBe('console.log(1)');
  });
  it('changes the base of the page\'s Lounge copy when it is shared again, not before', async () => {
    const w = await world(), id = await published(w);
    const share = async (): Promise<string> => { const r = await w.go(`/api/pages/${id}/share`, { method: 'POST', json: {} }); expect(r.status).toBe(200); return ((await r.json()) as { id: string }).id; };
    const copy = await share(), before = await baseOf(w, copy);
    expect(before).toMatch(new RegExp(`^/play/${copy}/~v[0-9a-f]{10}/$`));
    expect((await patchData(w.env as never, ownerOf(w, id), id, { n: 1 }))[1]).toBe(200);
    await share();
    expect(await baseOf(w, copy)).toBe(before);
    await replace(w, id, 'console.log(2)');
    expect(await baseOf(w, copy)).toBe(before);
    expect(await text(await w.anon(before + 'app.js'))).toBe('console.log(1)');
    await share();
    later();
    const after = await baseOf(w, copy);
    expect(after).not.toBe(before);
    const r = await w.anon(after + 'app.js');
    expect(r.headers.get('cache-control')).toBe(YEAR);
    expect(await text(r)).toBe('console.log(2)');
  });
  it('of a private page stays private and short, and shuts with the link', async () => {
    const w = await world(), id = await published(w), base = await baseOf(w, id);
    expect((await w.anon(base + 'app.js')).headers.get('cache-control')).toBe('private, max-age=600');
    // The stamp opens nothing by itself.
    expect((await w.anon(`/play/${id}/${base.split('/')[4]}/app.js`)).status).toBe(404);
    expect((await w.go(`/api/pages/${id}/link`, { method: 'POST', json: { stop: true } })).status).toBe(200);
    later();
    expect((await w.anon(base + 'app.js')).status).toBe(404);
  });
  it('has its cover, shot again by tiffin, never kept a year: no version names it', async () => {
    const w = await world(), id = await published(w);
    await lounge(w, id);
    await w.env.R2.put(`pages/${id}/assets/tiffin-front.jpg`, new Uint8Array([1, 2]));
    expect((await w.anon((await baseOf(w, id)) + 'assets/tiffin-front.jpg')).headers.get('cache-control')).toBe(SHORT);
  });
});

describe('a page\'s file asked for again', () => {
  it('is 304 while it is the same, whole once it is not', async () => {
    const w = await world(), id = await published(w);
    await lounge(w, id);
    const at = `/play/${id}/assets/app.js`, etag = (await w.anon(at)).headers.get('etag')!;
    expect(etag).toMatch(/^"[0-9a-f]{32}"$/);
    // The edge weakens an ETag where it compresses.
    for (const asked of [etag, `W/${etag}`, `"x", ${etag}`]) {
      const r = await w.anon(at, { 'if-none-match': asked });
      expect(r.status).toBe(304);
      expect(await r.text()).toBe('');
      expect(r.headers.get('etag')).toBe(etag);
      expect(r.headers.get('cache-control')).toBe(SHORT);
      expect(r.headers.get('access-control-allow-origin')).toBe('*');
    }
    await replace(w, id, 'console.log(2)');
    expect(await text(await w.anon(at, { 'if-none-match': etag }))).toBe('console.log(2)');
  });
  it('comes in ranges under the stamp, and whole where the range is of bytes it no longer has', async () => {
    const w = await world(), id = await published(w), base = await baseOf(w, id);
    const part = await w.anon(base + 'app.js', { range: 'bytes=0-6' }), etag = part.headers.get('etag')!;
    expect(part.status).toBe(206);
    expect(part.headers.get('content-range')).toBe('bytes 0-6/14');
    expect(await part.text()).toBe('console');
    expect((await w.anon(base + 'app.js', { range: 'bytes=0-6', 'if-range': etag })).status).toBe(206);
    await replace(w, id, 'console.log(22)');
    const whole = await w.anon(base + 'app.js', { range: 'bytes=7-', 'if-range': etag });
    expect(await text(whole)).toBe('console.log(22)');
    expect(whole.headers.get('content-range')).toBeNull();
  });
  it('gives the page\'s source under the stamp to its key alone, and its import() calls the stamped files', async () => {
    const w = await world(), id = await published(w), base = await baseOf(w, id);
    expect((await w.anon(base + 'source.html')).status).toBe(404);
    expect(await text(await w.anon(`${base}source.html?s=${await sourceKey(w.env, { id, link_gen: 1 })}`))).toContain('<canvas>');
    const html = withOwnImports('<script type="module">import("./fx.js")</script>', base);
    expect(JSON.parse(/importmap">(.*?)<\/script>/.exec(html)![1]!)).toEqual({ imports: { '/play/': base, [`/play/${id}/`]: base, [base]: base } });
  });
});
