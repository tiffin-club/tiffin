import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { pages, publishPage } from '../src/page/bundle.js';
import { canSee, LINK_DAYS, linkKey, linkOpens } from '../src/page/link.js';
import { sharedShell } from '../src/page/share.js';
import { stores } from '../src/store/routes.js';
import { d1 } from './d1.js';

/*
 * Owner 12-17: a page's id is not its key. A page in Mine plays for its owner, signed in, and for anyone else only by
 * the link its owner shared (/?p=<id>&k=<key>, signed, LINK_DAYS days). A page sent to the Lounge plays for anyone.
 */
const ORIGIN = 'https://staging.tiffin.club', SECRET = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));
const HTML = '<!doctype html><html><head><title>t</title></head><body><h1>Banff</h1></body></html>';

function r2() {
  const kept = new Map<string, string>();
  return { put: async (k: string, v: unknown) => { kept.set(k, typeof v === 'string' ? v : ''); return {}; }, get: async (k: string) => (kept.has(k) ? { text: async () => kept.get(k)!, body: kept.get(k), size: kept.get(k)!.length } : null), head: async () => null, list: async () => ({ objects: [], truncated: false }), delete: async () => undefined } as unknown as R2Bucket;
}

async function world() {
  const shared = d1(), env = { DB: shared.db, R2: r2(), APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase', VAULT_SECRET: SECRET };
  const visitor = () => {
    const jar = new Map<string, string>();
    const go = async (path: string, init: { method?: string; body?: unknown; dest?: string } = {}): Promise<Response> => {
      const headers = new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') });
      if (init.method && init.method !== 'GET') headers.set('x-tiffin', '1');
      if (init.dest) headers.set('sec-fetch-dest', init.dest);
      const req = new Request(ORIGIN + path, { method: init.method ?? 'GET', headers, ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}) });
      const r = (await account(req, env as never)) ?? (await pages(req, env)) ?? (await stores(req, env, []))!;
      for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
      return r;
    };
    const join = async () => { await go('/api/me'); await go('/auth/test', { method: 'POST' }); await go('/api/age', { method: 'POST', body: { year: 1990 } }); await go('/api/join', { method: 'POST', body: {} }); };
    return { go, join };
  };
  const owner = visitor(), stranger = visitor(), nobody = visitor();
  await owner.join();
  const person = (shared.raw.prepare('SELECT id FROM people').get() as { id: string }).id;
  await stranger.join();
  const [made] = await publishPage(env, person, { subject: 'Banff', title: 'Mine only', html: HTML });
  return { env, owner, stranger, nobody, id: (made as { id: string }).id, raw: shared.raw, db: shared.db };
}

describe('a page in Mine is its owner\'s; its link is not its key', () => {
  it('plays for its owner, and for nobody else by its id alone', async () => {
    const w = await world();
    expect((await w.owner.go(`/play/${w.id}`, { dest: 'iframe' })).status).toBe(200);
    expect((await w.owner.go(`/api/pages/${w.id}`)).status).toBe(200);
    for (const who of [w.stranger, w.nobody]) {
      expect((await who.go(`/play/${w.id}`, { dest: 'iframe' })).status).toBe(404);
      expect((await who.go(`/play/${w.id}`, { dest: 'document' })).status).toBe(404);
      // Owner 12-18: a link to it says why it does not open (it is not public), never that it is gone.
      const r = await who.go(`/api/pages/${w.id}`);
      expect(r.status).toBe(403);
      expect(await r.json()).toEqual({ error: 'NOT_PUBLIC' });
    }
    expect((await w.nobody.go('/api/pages/pg_000000000000000000')).status).toBe(404);
    expect((await w.stranger.go(`/api/pages/${w.id}/load`)).status).toBe(404);
  });

  it('the owner\'s Mine carries each page\'s key, and the link with it plays for anyone until it ends', async () => {
    const w = await world();
    const mine = ((await (await w.owner.go('/api/feed?tab=mine')).json()) as { pages: { id: string; key?: string }[] }).pages;
    const key = mine.find((p) => p.id === w.id)!.key!;
    expect(key).toMatch(/^[0-9a-z]+\.[A-Za-z0-9_-]{43}$/);
    for (const who of [w.stranger, w.nobody]) {
      expect((await who.go(`/play/${w.id}?k=${key}`, { dest: 'iframe' })).status).toBe(200);
      expect((await who.go(`/api/pages/${w.id}?k=${key}`)).status).toBe(200);
    }
    // Opened by itself with its key, it is sent to the app with the key.
    expect((await w.nobody.go(`/play/${w.id}?k=${key}`, { dest: 'document' })).headers.get('location')).toBe(`${ORIGIN}/?p=${w.id}&k=${key}`);
    // A key for one page opens no other; a key past its days, or signed with another secret, opens nothing.
    expect(await linkOpens(w.env, 'pg_other00000000', key)).toBe(false);
    expect(await linkOpens(w.env, w.id, key, Date.now() + (LINK_DAYS + 1) * 86_400_000)).toBe(false);
    expect(await linkOpens({ VAULT_SECRET: btoa(String.fromCharCode(...new Uint8Array(32).fill(8))) }, w.id, key)).toBe(false);
    expect(await linkOpens(w.env, w.id, key.slice(0, -1) + (key.endsWith('A') ? 'B' : 'A'))).toBe(false);
    // Without the secret, no key is given and none opens.
    expect(await linkKey({}, w.id)).toBeNull();
    expect(await linkOpens({}, w.id, key)).toBe(false);
  });

  it('a page in the Lounge plays for anyone; taken back to Mine, it is its owner\'s again', async () => {
    const w = await world();
    await w.owner.go(`/api/pages/${w.id}/lounge`, { method: 'POST', body: { on: true } });
    expect((await w.nobody.go(`/play/${w.id}`, { dest: 'iframe' })).status).toBe(200);
    expect((await w.nobody.go(`/api/pages/${w.id}`)).status).toBe(200);
    await w.owner.go(`/api/pages/${w.id}/lounge`, { method: 'POST', body: { on: false } });
    expect((await w.nobody.go(`/play/${w.id}`, { dest: 'iframe' })).status).toBe(404);
  });

  it('its link tags name it only to whom it plays for', async () => {
    const w = await world();
    const shell = '<html><head></head><body></body></html>';
    const key = (await linkKey(w.env, w.id))!;
    const see = (k: string | null) => (row: { id: string; made_by: string; lounge_at: number | null }) => canSee(w.env, row, null, k);
    expect(await sharedShell(shell, w.db, w.id, ORIGIN, '', see(null))).toBeNull();
    expect(await sharedShell(shell, w.db, w.id, ORIGIN, '', see(key))).toContain('Mine only');
  });

  it('its files stay open by name: a page plays with no origin and sends no cookie', async () => {
    const w = await world();
    expect((await w.nobody.go(`/play/${w.id}/assets/a.png`)).status).toBe(404); // none kept, not refused
  });
});

describe('a take is seen with the page it is a take of', () => {
  it('a take of a page in the Lounge plays for anyone; in Mine, each take carries its key', async () => {
    const w = await world();
    const person = (w.raw.prepare('SELECT made_by FROM pages').get() as { made_by: string }).made_by;
    const [t] = await publishPage(w.env, person, { subject: 'Banff', title: 'Second take', html: HTML, take_of: w.id });
    const take = (t as { id: string }).id;
    expect((await w.nobody.go(`/play/${take}`, { dest: 'iframe' })).status).toBe(404);
    const mine = ((await (await w.owner.go('/api/feed?tab=mine')).json()) as { pages: { id: string; takes?: { id: string; key?: string }[] }[] }).pages;
    expect(mine.find((p) => p.id === w.id)!.takes![0]!.key).toMatch(/\./);
    await w.owner.go(`/api/pages/${w.id}/lounge`, { method: 'POST', body: { on: true } });
    expect((await w.nobody.go(`/play/${take}`, { dest: 'iframe' })).status).toBe(200);
  });
});
