import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { originOf, pages, publishPage } from '../src/page/bundle.js';
import { stores } from '../src/store/routes.js';
import { linkedOf } from '../web/src/reach.js';
import { d1 } from './d1.js';

/*
 * Spec 12-16: a page the person uploaded as it is was shown like one the curator made. Each page now says where it came
 * from (pages.origin: tiffin, hermes, app or person), and a page the person uploaded carries "Uploaded" at its foot,
 * in the Lounge, in Mine and opened from a shared link.
 */
const ORIGIN = 'https://staging.tiffin.club';
const HTML = '<!doctype html><html><head><title>t</title></head><body><h1>Banff</h1><a href="https://example.com/x">source</a></body></html>';
const { Info } = (await import(/* @vite-ignore */ new URL('../web/src/Rail.tsx', import.meta.url).href)) as { Info: (p: Record<string, unknown>) => null };

function r2() {
  const kept = new Map<string, string>();
  return { put: async (k: string, v: unknown) => { kept.set(k, typeof v === 'string' ? v : ''); return {}; }, get: async (k: string) => (kept.has(k) ? { text: async () => kept.get(k)!, body: kept.get(k) } : null), head: async () => null, list: async () => ({ objects: [], truncated: false }), delete: async () => undefined } as unknown as R2Bucket;
}

async function world() {
  const shared = d1(), env = { DB: shared.db, R2: r2(), APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase' };
  const jar = new Map<string, string>();
  const go = async (path: string, init: { method?: string; body?: unknown } = {}): Promise<Response> => {
    const headers = new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') });
    if (init.method && init.method !== 'GET') headers.set('x-tiffin', '1');
    const req = new Request(ORIGIN + path, { method: init.method ?? 'GET', headers, ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}) });
    const r = (await account(req, env as never)) ?? (await pages(req, env)) ?? (await stores(req, env, []))!;
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
    return r;
  };
  await go('/api/me'); await go('/auth/test', { method: 'POST' }); await go('/api/age', { method: 'POST', body: { year: 1990 } }); await go('/api/join', { method: 'POST', body: {} });
  const person = (shared.raw.prepare('SELECT id FROM people').get() as { id: string }).id;
  return { go, env, raw: shared.raw, person };
}

describe('a page says where it came from', () => {
  it('each maker is kept as the page\'s origin: the person, the curator, Hermes or a connected app', async () => {
    const w = await world();
    const page = { subject: 'Banff trip', title: 'Banff', html: HTML };
    for (const by of ['person', 'tiffin']) expect((await publishPage(w.env, w.person, page, fetch, by))[1]).toBe(200);
    expect(w.raw.prepare('SELECT origin FROM pages ORDER BY rowid').all().map((r) => (r as { origin: string }).origin)).toEqual(['person', 'tiffin']);
    expect(['person', 'tiffin', 'hermes', 'app:Claude', 'app:'].map(originOf)).toEqual(['person', 'tiffin', 'hermes', 'app', 'app']);
  });

  it('a page the person uploaded is marked uploaded in Mine, in the Lounge and opened from its link; the curator\'s is not', async () => {
    const w = await world();
    const [mine] = await publishPage(w.env, w.person, { subject: 'Banff trip', title: 'Their own', html: HTML }, fetch, 'person');
    const [made] = await publishPage(w.env, w.person, { subject: 'Banff trip', title: 'Curated', html: HTML }, fetch, 'tiffin');
    const own = (mine as { id: string }).id, cur = (made as { id: string }).id;
    for (const id of [own, cur]) await w.go(`/api/pages/${id}/lounge`, { method: 'POST', body: { on: true } });
    const feed = async (tab: string) => ((await (await w.go(`/api/feed?tab=${tab}`)).json()) as { pages: { id: string; uploaded?: true }[] }).pages;
    for (const tab of ['mine', 'lounge']) {
      const ps = await feed(tab);
      expect(ps.find((p) => p.id === own)?.uploaded).toBe(true);
      expect(ps.find((p) => p.id === cur)).not.toHaveProperty('uploaded');
    }
    const linked = async (id: string) => linkedOf(id, await (await w.go(`/api/pages/${id}`)).json() as never)!.page;
    expect(await linked(own)).toMatchObject({ uploaded: true });
    expect(await linked(cur)).not.toHaveProperty('uploaded');
  });

  it('its foot says Uploaded beside its tiffin, and only for such a page', () => {
    const at = (uploaded?: true) => renderToStaticMarkup(createElement(Info, { pages: [{ id: 'pg_1', title: 'T', tiffin: 'Sea', color: '#123', likes: 0, ...(uploaded ? { uploaded } : {}) }], at: 0 }));
    expect(at(true)).toContain('<span class="uploaded">Uploaded</span>');
    expect(at()).not.toContain('Uploaded');
  });

  it('pages made before it are given their origin from their first revision', () => {
    const sql = readFileSync(new URL('../migrations/0033_page_origin.sql', import.meta.url), 'utf8');
    expect(sql).toMatch(/ADD COLUMN origin TEXT NOT NULL DEFAULT 'tiffin'/);
    expect(sql).toMatch(/page_revisions/);
  });
});
