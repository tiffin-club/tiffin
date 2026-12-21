import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { kindOf, pages } from '../src/page/bundle.js';
import { BRIDGE_CLIENT } from '../src/play/bridge.gen.js';
import { d1 } from './d1.js';

/*
 * A page's files follow the page (owner 12-21, red-team review; src/page/link.ts). Before, /play/<id>/assets/<name> was
 * served to anyone who knew the page's id, kept a year, even after its owner stopped its link.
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
      return { size: o.bytes.length, httpEtag: '"e"', ...(m ? { range: { offset, length: part.length } } : {}), body: new Blob([part]).stream(), text: async () => new TextDecoder().decode(part), httpMetadata: { contentType: o.type } };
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
  return { go, kept, anon, raw: shared.raw };
}

const scene = (bytes: number): string => `<!doctype html><html><head><title>Knot</title></head><body><canvas></canvas><script>window.FIELD="${'7'.repeat(bytes)}";</script></body></html>`;
const b64 = (n: number): string => Buffer.alloc(n, 1).toString('base64');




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
    expect(base).toMatch(new RegExp(`^/play/${id}/~[A-Za-z0-9_-]{22}/$`));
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
    expect((await w.anon(`/play/${id}/assets/app.js?k=${encodeURIComponent(key)}`)).status).toBe(404);
    expect((await w.anon(base + 'assets/app.js')).status).toBe(404);
    // The owner still plays it, under a new files key.
    expect(await baseOf(w, id)).not.toBe(base);
    expect((await w.go(`/play/${id}/assets/app.js`)).status).toBe(200);
  });
  it('of a page in the Lounge stay open to anyone and kept a year', async () => {
    const w = await world(), id = await published(w);
    expect((await w.go(`/api/pages/${id}/lounge`, { method: 'POST', json: { on: true } })).status).toBe(200);
    const r = await w.anon(`/play/${id}/assets/app.js`);
    expect(r.status).toBe(200);
    expect(r.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    expect(await baseOf(w, id)).toBe(`/play/${id}/`);
  });
});
