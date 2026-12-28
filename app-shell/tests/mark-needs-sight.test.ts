import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { pages, publishPage } from '../src/page/bundle.js';
import { linkKey } from '../src/page/link.js';
import { marks } from '../src/marks/marks.js';
import { stores } from '../src/store/routes.js';
import { d1 } from './d1.js';

/*
 * A mark, a seen and an action are kept only for a page that exists and plays for the one asking: its owner, anyone once
 * it is in the Lounge, a holder of its live link's key, or someone who saved it by that link (src/page/link.ts playsFor).
 * Before, a stranger's like on a private page was counted in its owner's Details, a like on an id tiffin never made was
 * kept, and seen/action answered 200 and wrote rows for a page the asker could not see.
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
    const go = async (path: string, init: { method?: string; body?: unknown } = {}): Promise<Response> => {
      const headers = new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') });
      if (init.method && init.method !== 'GET') headers.set('x-tiffin', '1');
      const req = new Request(ORIGIN + path, { method: init.method ?? 'GET', headers, ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}) });
      const r = (await account(req, env as never)) ?? (await marks(req, env)) ?? (await pages(req, env)) ?? (await stores(req, env, []))!;
      for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
      return r;
    };
    const join = async () => { await go('/api/me'); await go('/auth/test', { method: 'POST' }); await go('/api/age', { method: 'POST', body: { year: 1990 } }); await go('/api/join', { method: 'POST', body: {} }); };
    return { go, join };
  };
  const owner = visitor(), stranger = visitor();
  await owner.join();
  const person = (shared.raw.prepare('SELECT id FROM people').get() as { id: string }).id;
  await stranger.join();
  const [made] = await publishPage(env, person, { subject: 'Banff', title: 'Mine only', html: HTML });
  const id = (made as { id: string }).id;
  const count = (table: string): number => (shared.raw.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE page_id = ?`).get(id) as { n: number }).n;
  return { env, owner, stranger, id, raw: shared.raw, count, key: (await linkKey(env, id, 1))! };
}
const post = (body?: unknown) => ({ method: 'POST', body: body ?? {} });

describe('a mark, a seen and an action need a page that plays for the one asking', () => {
  it('a stranger marks nothing on a private page, and hears what an id tiffin never made would hear', async () => {
    const w = await world();
    for (const kind of ['like', 'favorite', 'report']) {
      const shut = await w.stranger.go('/api/mark', post({ page: w.id, kind, on: true }));
      const none = await w.stranger.go('/api/mark', post({ page: 'pg_zzzzzzzzzzzzzzzzzz', kind, on: true }));
      expect([shut.status, await shut.json()]).toEqual([404, { error: 'NOT_FOUND' }]);
      expect([none.status, await none.json()]).toEqual([404, { error: 'NOT_FOUND' }]);
    }
    expect((w.raw.prepare('SELECT COUNT(*) AS n FROM marks').get() as { n: number }).n).toBe(0);
  });
  it('its owner marks it; so does a holder of its live link, and whoever it plays for once it is in the Lounge', async () => {
    const w = await world();
    expect((await w.owner.go('/api/mark', post({ page: w.id, kind: 'like', on: true }))).status).toBe(200);
    expect((await w.stranger.go('/api/mark', post({ page: w.id, kind: 'like', on: true, k: w.key }))).status).toBe(200);
    expect(w.count('marks')).toBe(2);
    // The link stopped: its key marks nothing more.
    w.raw.prepare('UPDATE pages SET link_gen = -1 WHERE id = ?').run(w.id);
    expect((await w.stranger.go('/api/mark', post({ page: w.id, kind: 'favorite', on: true, k: w.key }))).status).toBe(404);
    w.raw.prepare('UPDATE pages SET lounge_at = 1 WHERE id = ?').run(w.id);
    expect((await w.stranger.go('/api/mark', post({ page: w.id, kind: 'favorite', on: true }))).status).toBe(200);
  });
  it('someone who saved it by its live link marks it without the key', async () => {
    const w = await world();
    const saver = (w.raw.prepare('SELECT id FROM people ORDER BY rowid DESC').get() as { id: string }).id;
    w.raw.prepare('INSERT INTO kept_pages (person_id, page_id, at, gen) VALUES (?, ?, 1, 1)').run(saver, w.id);
    expect((await w.stranger.go('/api/mark', post({ page: w.id, kind: 'like', on: true }))).status).toBe(200);
  });
  it('a like is taken back whatever became of the page, and tiffin\'s own pages are marked as before', async () => {
    const w = await world();
    w.raw.prepare('UPDATE pages SET lounge_at = 1 WHERE id = ?').run(w.id);
    await w.stranger.go('/api/mark', post({ page: w.id, kind: 'like', on: true }));
    w.raw.prepare('UPDATE pages SET lounge_at = NULL WHERE id = ?').run(w.id);
    expect((await w.stranger.go('/api/mark', post({ page: w.id, kind: 'like', on: false }))).status).toBe(200);
    expect(w.count('marks')).toBe(0);
    expect((await w.stranger.go('/api/mark', post({ page: 'weather', kind: 'like', on: true }))).status).toBe(200);
    expect((await w.stranger.go('/api/mark', post({ page: 't-yarn-a.2', kind: 'favorite', on: true }))).status).toBe(200);
  });
  it('seen and action answer a stranger as a page that is not there, and keep nothing', async () => {
    const w = await world();
    for (const [what, body] of [['seen', {}], ['action', { set: { a: 1 } }]] as const) {
      const shut = await w.stranger.go(`/api/pages/${w.id}/${what}`, post(body));
      expect([shut.status, await shut.json()]).toEqual([404, { error: 'NOT_FOUND' }]);
    }
    expect(w.count('page_state')).toBe(0);
    expect(w.count('page_seen')).toBe(0);
    // Its owner's are kept, and a link holder's by the key.
    expect((await w.owner.go(`/api/pages/${w.id}/seen`, post())).status).toBe(200);
    expect((await w.owner.go(`/api/pages/${w.id}/action`, post({ set: { a: 1 } }))).status).toBe(200);
    expect((await w.stranger.go(`/api/pages/${w.id}/action?k=${w.key}`, post({ set: { a: 2 } }))).status).toBe(200);
    expect(w.count('page_state')).toBe(2);
  });
  it('a signed-in holder of the live link, who has not saved the page, has their action and seen kept, and loads it, by the key; without it, or once the link is stopped, the page is not there', async () => {
    const w = await world();
    expect((await w.stranger.go(`/api/pages/${w.id}/action?k=${w.key}`, post({ set: { level: 3 } }))).status).toBe(200);
    expect((await w.stranger.go(`/api/pages/${w.id}/seen?k=${w.key}`, post())).status).toBe(200);
    const load = await w.stranger.go(`/api/pages/${w.id}/load?k=${w.key}`);
    expect([load.status, (await load.json() as { mine: unknown }).mine]).toEqual([200, { level: 3 }]);
    expect([w.count('page_state'), w.count('page_seen')]).toEqual([1, 1]);
    for (const tail of ['action', 'seen']) expect((await w.stranger.go(`/api/pages/${w.id}/${tail}`, post({ set: { level: 4 } }))).status).toBe(404);
    expect((await w.stranger.go(`/api/pages/${w.id}/action?k=${w.key.slice(0, -2)}xx`, post({ set: { level: 4 } }))).status).toBe(404);
    w.raw.prepare('UPDATE pages SET link_gen = -1 WHERE id = ?').run(w.id);
    for (const tail of ['action', 'seen']) expect((await w.stranger.go(`/api/pages/${w.id}/${tail}?k=${w.key}`, post({ set: { level: 5 } }))).status).toBe(404);
    expect((w.raw.prepare('SELECT state FROM page_state WHERE page_id = ?').get(w.id) as { state: string }).state).toBe('{"level":3}');
  });
  it('the app asks for a page opened by its link with that link\'s key: load, action, seen and asks, and nothing else', async () => {
    const { askPath } = await import('../web/src/inplace.js');
    const { readFileSync } = await import('node:fs');
    for (const op of ['load', 'action', 'seen', 'asks']) expect(askPath('pg_abc', op, 'g1.a+b')).toBe(`/api/pages/pg_abc/${op}?k=g1.a%2Bb`);
    for (const op of ['load', 'action', 'seen', 'asks']) expect(askPath('pg_abc', op, null)).toBe(`/api/pages/pg_abc/${op}`);
    for (const op of ['feedback', 'command']) expect(askPath('pg_abc', op, 'g1.ab')).toBe(`/api/pages/pg_abc/${op}`);
    const src = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
    // The page's own asks, the ones a turn held back, and the seen the app sends as a page leaves the stage.
    expect(src).toMatch(/void answer\(id, m, e\.source as Window, keys\.current\[id\]\)/);
    expect(src).toMatch(/void answer\(id, a\.m, a\.to, keys\.current\[id\]\)/);
    expect(src).toMatch(/fetch\(askPath\(id, 'seen', key\)/);
    expect(src).toMatch(/keys\.current = Object\.fromEntries\(pages\.map\(\(p\) => \[p\.id, p\.key\]\)\)/);
  });
  it('the app sends the key of the link a page was opened by with its mark', async () => {
    const { readFileSync } = await import('node:fs');
    const api = readFileSync(new URL('../web/src/api.ts', import.meta.url), 'utf8'), app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    expect(api).toMatch(/mark: \(page: string, kind: keyof Marks, on: boolean, key: string \| null = null\)/);
    expect(app).toMatch(/api\.mark\(id, kind, yes, page\.key \?\? \(id === sharedPage \? sharedKey : null\)\)/);
  });
});
