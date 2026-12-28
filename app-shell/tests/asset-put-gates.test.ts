import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { kindOf, pages, updatePage } from '../src/page/bundle.js';
import { COMPRESS } from '../src/page/limits.js';
import { BRIDGE_CLIENT } from '../src/play/bridge.gen.js';
import { d1 } from './d1.js';

/*
 * A file put to a page after it went up (PUT /api/pages/<id>/assets/<name>) is held to the gates a file sent with the
 * page is (red-team review 12-21): before, a page that passed S3 could have its app.js swapped for a fake sign-in.
 */
const ORIGIN = 'https://staging.tiffin.club';
const MB = 1024 * 1024;

function bucket() {
  const kept = new Map<string, { bytes: Uint8Array; type: string }>();
  const r2 = {
    put: async (k: string, v: unknown, o?: { httpMetadata?: { contentType?: string } }) => {
      const bytes = typeof v === 'string' ? new TextEncoder().encode(v) : v instanceof Uint8Array ? v : v instanceof ReadableStream ? new Uint8Array(await new Response(v).arrayBuffer()) : new Uint8Array(v as ArrayBuffer);
      kept.set(k, { bytes, type: o?.httpMetadata?.contentType ?? '' }); return {};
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
      return { size: o.bytes.length, httpEtag: '"e"', ...(m ? { range: { offset, length: part.length } } : {}), body: new Blob([part]).stream(), text: async () => new TextDecoder().decode(part), arrayBuffer: async () => part.slice().buffer, httpMetadata: { contentType: o.type } };
    },
  };
  return { r2: r2 as unknown as R2Bucket, kept };
}

async function world() {
  const shared = d1(), { r2, kept } = bucket();
  const env = { DB: shared.db, R2: r2, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase' };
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
  return { go, kept, env };
}

const scene = (bytes: number): string => `<!doctype html><html><head><title>Knot</title></head><body><canvas></canvas><script>window.FIELD="${'7'.repeat(bytes)}";</script></body></html>`;
const b64 = (n: number): string => Buffer.alloc(n, 1).toString('base64');



const PHISH_JS = `document.body.innerHTML='<h1>Your account has been suspended</h1><p>Verify your account</p><input type="password" id="p">';document.getElementById('p').oninput=function(e){tiffin.action({pw:e.target.value})};`;
const PAGE = '<!doctype html><html><head><title>t</title></head><body><canvas></canvas><script src="app.js"></script></body></html>';
const SECRET_JS = 'const key = "sk-ant-api03-' + 'A'.repeat(80) + '";';

async function published(w: Awaited<ReturnType<typeof world>>): Promise<string> {
  const pub = await w.go('/api/pages', { method: 'POST', json: { subject: 'Gates', title: 'Gates', html: PAGE, assets: [{ name: 'app.js', base64: Buffer.from('console.log(1)').toString('base64') }] } });
  expect(pub.status).toBe(200);
  return ((await pub.json()) as { id: string }).id;
}
const put = (w: Awaited<ReturnType<typeof world>>, id: string, name: string, text: string) => {
  const body = new TextEncoder().encode(text);
  return w.go(`/api/pages/${id}/assets/${name}`, { method: 'PUT', body, headers: { 'content-length': String(body.length) } });
};

describe('a file put to a page after it went up', () => {
  it('refuses a script that turns the page into a fake sign-in, and keeps the old one', async () => {
    const w = await world(), id = await published(w);
    const r = await put(w, id, 'app.js', PHISH_JS);
    expect(r.status).toBe(422);
    expect(JSON.stringify(await r.json())).toContain('PHISHING');
    expect(new TextDecoder().decode(w.kept.get(`pages/${id}/assets/app.js`)!.bytes)).toBe('console.log(1)');
  });
  it('refuses a file that carries a secret', async () => {
    const w = await world(), id = await published(w);
    const r = await put(w, id, 'app.js', SECRET_JS);
    expect(r.status).toBe(422);
  });
  it('takes an ordinary script, and plays the page\'s look again', async () => {
    const w = await world(), id = await published(w);
    const r = await put(w, id, 'app.js', 'console.log(2)');
    expect(r.status).toBe(200);
    expect(new TextDecoder().decode(w.kept.get(`pages/${id}/assets/app.js`)!.bytes)).toBe('console.log(2)');
  });
  it('still streams a picture through unread', async () => {
    const w = await world(), id = await published(w);
    const body = new Uint8Array([137, 80, 78, 71, 1, 2, 3]);
    const r = await w.go(`/api/pages/${id}/assets/cover.png`, { method: 'PUT', body, headers: { 'content-length': String(body.length) } });
    expect(r.status).toBe(200);
  });
});

describe('what a page weighs, by every way a file reaches it', () => {
  const M = 1_000_000;
  const weighing = async (files: Record<string, number>) => {
    const w = await world(), id = await published(w);
    for (const [n, size] of Object.entries(files)) w.kept.set(`pages/${id}/assets/${n}`, { bytes: new Uint8Array(size), type: 'video/mp4' });
    const film = (name: string, size: number) => w.go(`/api/pages/${id}/assets/${name}`, { method: 'PUT', body: new Uint8Array(size), headers: { 'content-length': String(size) } });
    const row = async () => (await w.env.DB.prepare('SELECT made_by FROM pages WHERE id = ?').bind(id).first<{ made_by: string }>())!.made_by;
    const change = async (b: Record<string, unknown>) => updatePage(w.env as never, await row(), id, b, undefined, 'person');
    return { w, id, film, change, size: (n: string) => w.kept.get(`pages/${id}/assets/${n}`)?.bytes.length };
  };

  it('a file put on its own past 30 MB with the others is refused, says how to fit, and is not kept', async () => {
    const p = await weighing({ 'a.mp4': 25 * M });
    const r = await p.film('b.mp4', 6 * M);
    expect(r.status).toBe(413);
    expect(await r.json()).toEqual({ error: 'ASSET_TOO_BIG', fix: COMPRESS });
    expect(p.size('b.mp4')).toBeUndefined();
    expect((await p.film('b.mp4', 4 * M)).status).toBe(200);
  });
  it('a file put again takes the place of the one it had, and is not counted twice', async () => {
    const p = await weighing({ 'a.mp4': 25 * M });
    expect((await p.film('a.mp4', 26 * M)).status).toBe(200);
  });
  it('an update counts the files the page keeps, and leaves the page as it was', async () => {
    const p = await weighing({ 'a.mp4': 25 * M });
    const [out, status] = await p.change({ html: PAGE, assets: [{ name: 'b.mp4', base64: b64(6 * M) }] });
    expect([status, out]).toEqual([400, { error: 'ASSET_TOO_BIG' }]);
    expect(p.size('b.mp4')).toBeUndefined();
    expect((await p.change({ html: PAGE, assets: [{ name: 'b.mp4', base64: b64(4 * M) }] }))[1]).toBe(200);
  });
  it('a page already over it is still changed while its files do not grow', async () => {
    const p = await weighing({ 'a.mp4': 42 * M });
    expect((await p.change({ html: PAGE.replace('<canvas>', '<h1>A longer line than before</h1><canvas>') }))[1]).toBe(200);
    expect((await p.film('a.mp4', 41 * M)).status).toBe(200);
    expect((await p.film('b.mp4', 1 * M)).status).toBe(413);
  });
});
