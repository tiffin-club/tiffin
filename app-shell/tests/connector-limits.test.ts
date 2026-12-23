import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { connector } from '../src/connector/routes.js';
import { startUpload } from '../src/connector/uploads.js';
import { d1 } from './d1.js';

/*
 * The two doors of the connector that ask for no sign-in are held to a rate (security audit 12-23): registering an app
 * keeps a row, and a file sent to a put_url may publish and play a page.
 */
const ORIGIN = 'https://staging.tiffin.club';
/** Cloudflare's rate limit binding: `most` a key. */
const limited = (most: number) => { const n = new Map<string, number>(); return { n, limit: async ({ key }: { key: string }) => { n.set(key, (n.get(key) ?? 0) + 1); return { success: n.get(key)! <= most }; } }; };
function bucket(): R2Bucket {
  const kept = new Map<string, Uint8Array>();
  return {
    put: async (k: string, v: unknown) => { kept.set(k, v instanceof Uint8Array ? v : new TextEncoder().encode(String(v))); return {}; },
    get: async (k: string) => { const o = kept.get(k); return o ? { text: async () => new TextDecoder().decode(o), arrayBuffer: async () => o.slice().buffer } : null; },
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key, size: kept.get(key)!.length })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  } as unknown as R2Bucket;
}

describe('the connector\'s open doors', () => {
  it('registers so many apps a minute from one address, and says so to an app in a browser too', async () => {
    const { db, raw } = d1(), REGISTER_LIMIT = limited(2);
    const register = async (ip: string) => (await connector(new Request(ORIGIN + '/oauth/register', { method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip }, body: JSON.stringify({ client_name: 'App', redirect_uris: ['https://app.example/cb'] }) }), { DB: db, APP_ORIGIN: ORIGIN, REGISTER_LIMIT } as never))!;
    expect([(await register('1.1.1.1')).status, (await register('1.1.1.1')).status]).toEqual([201, 201]);
    const over = await register('1.1.1.1');
    expect([over.status, over.headers.get('retry-after'), over.headers.get('access-control-allow-origin')]).toEqual([429, '60', '*']);
    expect((await register('2.2.2.2')).status).toBe(201);
    expect(raw.prepare('SELECT COUNT(*) AS n FROM apps').get()).toEqual({ n: 3 });
  });

  it('takes one upload\'s file so many times a minute, whoever else is sending; looking at it is not counted', async () => {
    const R2 = bucket(), UPLOAD_LIMIT = limited(2);
    const start = async (): Promise<string> => { const s = await startUpload(R2, 'p1', { kind: 'html' }); if ('error' in s) throw new Error(s.error); return `${ORIGIN}/mcp/upload/${s.id}?k=${s.key}`; };
    const send = async (url: string, method = 'PUT') => (await connector(new Request(url, { method, ...(method === 'PUT' ? { body: '<html></html>' } : { headers: { accept: 'application/json' } }) }), { R2, APP_ORIGIN: ORIGIN, UPLOAD_LIMIT } as never))!.status;
    const one = await start(), two = await start();
    // A wrong key is refused before it is counted: nobody uses up another's turn.
    expect([await send(one.replace(/k=./, 'k=z')), await send(one.replace(/k=./, 'k=z')), await send(one.replace(/k=./, 'k=z'))]).toEqual([403, 403, 403]);
    expect([await send(one, 'GET'), await send(one, 'GET'), await send(one, 'GET')]).toEqual([200, 200, 200]);
    expect([await send(one), await send(one), await send(one)]).toEqual([200, 200, 429]);
    expect(await send(two)).toBe(200);
  });

  it('has both limits on production and Hermes, each counting its own, and neither on staging', () => {
    const toml = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
    for (const name of ['UPLOAD_LIMIT', 'REGISTER_LIMIT']) {
      for (const at of ['ratelimits', 'env.hermes.ratelimits']) expect(toml, `${at} ${name}`).toContain(`[[${at}]]\nname = "${name}"`);
      expect(toml, `staging ${name}`).not.toContain(`[[env.staging.ratelimits]]\nname = "${name}"`);
    }
    const ids = [...toml.matchAll(/^namespace_id = "(\d+)"/gm)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
