import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { forgetPages, pages, publishPage } from '../src/page/bundle.js';
import { linkKey } from '../src/page/link.js';
import { stores } from '../src/store/routes.js';
import { keepViews, type ViewMsg } from '../src/page/views.js';
import worker from '../src/worker.js';
import { d1 } from './d1.js';

/*
 * The upload pivot (D6): a view is the page played two seconds or more (the app tells it), once a person a day, never its
 * owner's own; someone signed out is one visitor by a cookie. Its owner alone sees views; saves, likes and files are anyone's.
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


type D = { views?: number; people?: number; byLink?: number; byLounge?: number; saved: number; likes: number; files: { n: number }; link?: { on: boolean } };
const details = async (go: (p: string) => Promise<Response>, path: string): Promise<D> => (await go(path)).json() as Promise<D>;

describe('views are counted once a person a day, and only its owner sees them', () => {
  it('counts a signed-out visitor and a signed-in person by the link, once a day each, and never the owner', async () => {
    const w = await world();
    const k = (await linkKey(w.env, w.id))!;
    // Without the key it plays for nobody, so it is seen by nobody.
    expect((await w.nobody.go(`/api/pages/${w.id}/view`, { method: 'POST', body: {} })).status).toBe(404);
    const first = await w.nobody.go(`/api/pages/${w.id}/view?k=${k}`, { method: 'POST', body: {} });
    expect(first.status).toBe(200);
    expect(first.headers.get('set-cookie')).toMatch(/^tf_v=[0-9a-f]{32}; Path=\/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax$/);
    await w.nobody.go(`/api/pages/${w.id}/view?k=${k}`, { method: 'POST', body: {} });
    await w.stranger.go(`/api/pages/${w.id}/view?k=${k}`, { method: 'POST', body: {} });
    await w.owner.go(`/api/pages/${w.id}/view`, { method: 'POST', body: {} });
    const mine = await details(w.owner.go, `/api/pages/${w.id}/details`);
    expect([mine.views, mine.people, mine.byLink, mine.byLounge, mine.link]).toEqual([2, 2, 2, 0, { on: true, key: k }]);
    // Anyone it plays for sees what is not the owner's alone.
    const theirs = await details(w.stranger.go, `/api/pages/${w.id}/details?k=${k}`);
    expect(theirs).toMatchObject({ saved: 0, likes: 0, comments: 0, files: { n: 0, bytes: 0 } }); // this R2 stand-in lists nothing
    expect(theirs.views).toBeUndefined();
    expect(theirs.link).toBeUndefined();
    expect((await w.nobody.go(`/api/pages/${w.id}/details`)).status).toBe(404);
  });

  it('a view from the Lounge is told apart from one by the link, and a deleted page takes its views with it', async () => {
    const w = await world();
    await w.owner.go(`/api/pages/${w.id}/lounge`, { method: 'POST', body: { on: true } });
    await w.stranger.go(`/api/pages/${w.id}/view`, { method: 'POST', body: {} });
    expect(await details(w.owner.go, `/api/pages/${w.id}/details`)).toMatchObject({ views: 1, byLink: 0, byLounge: 1 });
    await w.owner.go(`/api/pages/${w.id}`, { method: 'DELETE' });
    await w.owner.go(`/api/pages/${w.id}/forever`, { method: 'DELETE' });
    expect((w.raw.prepare('SELECT COUNT(*) AS n FROM page_views').get() as { n: number }).n).toBe(0);
  });
});

describe('views go when a person leaves', () => {
  it('a person who deletes their account takes the views of their pages, and the views they made, with them', async () => {
    const w = await world();
    const k = (await linkKey(w.env, w.id))!;
    await w.stranger.go(`/api/pages/${w.id}/view?k=${k}`, { method: 'POST', body: {} });
    const stranger = (w.raw.prepare("SELECT viewer FROM page_views").get() as { viewer: string }).viewer;
    const owner = (w.raw.prepare('SELECT made_by FROM pages').get() as { made_by: string }).made_by;
    const [other] = await publishPage(w.env, owner, { subject: 'Moon', title: 'Moon', html: HTML });
    w.raw.prepare("INSERT INTO page_views (page_id, viewer, day, via, at) VALUES (?, 'v:someone', 1, 'link', 1)").run((other as { id: string }).id);
    await forgetPages(w.env, stranger);
    expect((w.raw.prepare('SELECT COUNT(*) AS n FROM page_views').get() as { n: number }).n).toBe(1);
    await forgetPages(w.env, owner);
    expect((w.raw.prepare('SELECT COUNT(*) AS n FROM page_views').get() as { n: number }).n).toBe(0);
  });
});

describe('its maker\'s own openings of a page are kept apart from its views', () => {
  const rows = (w: Awaited<ReturnType<typeof world>>): unknown[] => w.raw.prepare('SELECT page_id, home FROM own_opens').all().map((x) => ({ ...(x as object) }));
  const open = (go: (p: string, i?: object) => Promise<Response>, id: string, how = 'app', k = ''): Promise<Response> => go(`/api/pages/${id}/view?own=${how}${k}`, { method: 'POST', body: {} });
  it('once a day, from the Home Screen where any that day was, and adds nothing to its views', async () => {
    const w = await world();
    for (const how of ['app', 'home', 'app']) expect((await open(w.owner.go, w.id, how)).status).toBe(200);
    expect(rows(w)).toEqual([{ page_id: w.id, home: 1 }]);
    const { opened } = await import('../src/page/views.js');
    await opened(w.db, w.id, false, Date.now() + 86_400_000);
    expect(rows(w)).toEqual([{ page_id: w.id, home: 1 }, { page_id: w.id, home: 0 }]);
    expect(await details(w.owner.go, `/api/pages/${w.id}/details`)).toMatchObject({ views: 0, people: 0 });
    expect((w.raw.prepare('SELECT COUNT(*) AS n FROM page_views').get() as { n: number }).n).toBe(0);
  });
  it('of nobody else: someone it plays for is not its maker, and one it does not play for hears nothing', async () => {
    const w = await world(), k = await linkKey(w.env, w.id);
    expect((await open(w.stranger.go, w.id, 'home', `&k=${k}`)).status).toBe(200);
    expect((await open(w.nobody.go, w.id)).status).toBe(404);
    expect(rows(w)).toEqual([]);
  });
  it('go with the page, and with the account', async () => {
    const w = await world();
    await open(w.owner.go, w.id);
    const { erasePage } = await import('../src/page/bundle.js'), person = (w.raw.prepare('SELECT made_by FROM pages WHERE id = ?').get(w.id) as { made_by: string }).made_by;
    await erasePage({ ...w.env, R2: { ...w.env.R2, delete: async () => undefined } } as never, person, w.id);
    expect(rows(w)).toEqual([]);
    const v = await world(); await open(v.owner.go, v.id);
    await forgetPages({ ...v.env, R2: { ...v.env.R2, delete: async () => undefined } } as never, (v.raw.prepare('SELECT made_by FROM pages').get() as { made_by: string }).made_by);
    expect(rows(v)).toEqual([]);
  });
});

describe('the app counts a view', () => {
  it('counts a page two seconds on stage, the same two seconds the server names', async () => {
    const { VIEWED_AFTER } = await import('../src/page/views.js');
    const { readFileSync } = await import('node:fs');
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    expect(app).toContain(`export const VIEWED_AFTER = ${VIEWED_AFTER};`);
    expect(app).toMatch(/if \(!page\?\.id\.startsWith\('pg_'\)\) return;[\s\S]{0,200}setTimeout\(\(\) => \{ if \(!document\.hidden\) void api\.view\(id, key\); \}, VIEWED_AFTER\)/);
  });

});

describe('Mine says when someone else played the person\'s page (owner 2026-12-19, the strip)', () => {
  it('gives the owner when it was last played by someone else, never by the owner, and the Mine of someone with nothing is empty', async () => {
    const w = await world();
    const mineOf = async (go: (p: string) => Promise<Response>): Promise<{ id: string; used?: number }[]> => ((await (await go('/api/feed?tab=mine')).json()) as { pages: { id: string; used?: number }[] }).pages;
    await w.owner.go(`/api/pages/${w.id}/view`, { method: 'POST', body: {} });
    expect((await mineOf(w.owner.go)).find((p) => p.id === w.id)?.used).toBeUndefined();
    const k = (await linkKey(w.env, w.id))!;
    await w.stranger.go(`/api/pages/${w.id}/view?k=${k}`, { method: 'POST', body: {} });
    expect((await mineOf(w.owner.go)).find((p) => p.id === w.id)?.used).toEqual(expect.any(Number));
    expect(await mineOf(w.stranger.go)).toEqual([]);
    expect(await mineOf(w.nobody.go)).toEqual([]);
  });
});

describe('views wait in a queue and are written together', () => {
  const rows = (w: Awaited<ReturnType<typeof world>>) => w.raw.prepare('SELECT page_id, viewer, day, via FROM page_views ORDER BY viewer, day').all();
  /** The same plays, sent through the queue or not. */
  const played = async (queued: boolean) => {
    const w = await world(), waits: ViewMsg[] = [], k = (await linkKey(w.env, w.id))!;
    if (queued) Object.assign(w.env, { VIEWS: { send: async (m: ViewMsg) => { waits.push(m); } } });
    for (const who of [w.nobody, w.stranger, w.owner, w.stranger, w.nobody]) await who.go(`/api/pages/${w.id}/view?k=${k}`, { method: 'POST', body: {} });
    return { w, waits };
  };
  const batch = (views: ViewMsg[], attempts = 1) => {
    const said = { acked: 0, retried: 0 };
    return { said, messages: views.map((body) => ({ body, attempts })), ackAll: () => { said.acked++; }, retryAll: () => { said.retried++; } };
  };

  it('to the same numbers as written one by one, and no more when a message comes twice', async () => {
    const now = await played(false), later = await played(true);
    expect(rows(later.w)).toHaveLength(0);
    expect(later.waits).toHaveLength(4); // the owner's own is never one
    const b = batch(later.waits);
    await worker.queue(b as never, later.w.env as never);
    await worker.queue(batch(later.waits) as never, later.w.env as never);
    expect(b.said).toEqual({ acked: 1, retried: 0 });
    const shape = (w: typeof now.w) => rows(w).map((r) => [r.viewer === null ? null : String(r.viewer).slice(0, 2) === 'v:', r.day, r.via]);
    expect(shape(later.w)).toEqual(shape(now.w));
    expect(rows(later.w)).toHaveLength(2);
  });
  it('on the day they were played, however late they are written', async () => {
    const { w, waits } = await played(true);
    await keepViews(w.db, waits.map((m) => ({ ...m, at: 5 * 86_400_000 - 1 })));
    expect(rows(w).map((r) => r.day)).toEqual([4, 4]);
  });
  it('at once where the queue takes nothing', async () => {
    const w = await world(), k = (await linkKey(w.env, w.id))!;
    Object.assign(w.env, { VIEWS: { send: async () => { throw new Error('full'); } } });
    expect((await w.nobody.go(`/api/pages/${w.id}/view?k=${k}`, { method: 'POST', body: {} })).status).toBe(200);
    expect(rows(w)).toHaveLength(1);
  });
  it('again later when the database does not answer, and nothing for a page or a person gone meanwhile', async () => {
    const { w, waits } = await played(true), b = batch(waits), db = w.env.DB;
    w.env.DB = { ...db, batch: async () => { throw new Error('busy'); } } as never;
    await worker.queue(b as never, w.env as never);
    expect(b.said).toEqual({ acked: 0, retried: 1 });
    w.env.DB = db;
    const person = waits.find((m) => !m.viewer.startsWith('v:'))!.viewer;
    w.raw.exec('PRAGMA foreign_keys = OFF'); w.raw.prepare('DELETE FROM people WHERE id = ?').run(person);
    await keepViews(w.db, waits);
    expect(rows(w).map((r) => String(r.viewer).startsWith('v:'))).toEqual([true]);
    w.raw.exec('DELETE FROM page_views; DELETE FROM pages');
    await keepViews(w.db, waits);
    expect(rows(w)).toHaveLength(0);
  });
});

describe('a page and its Details are asked for in few rounds', () => {
  /** `db`, counting how many times it was waited for one after another: what is asked together is one round. */
  const counted = (db: D1Database) => {
    let rounds = 0, open: Promise<void> | null = null;
    const turn = (): Promise<void> => open ??= new Promise((r) => { setTimeout(() => { rounds++; open = null; r(); }, 8); });
    const slow = (x: object): object => new Proxy(x, { get: (t, k) => {
      const f = (t as Record<PropertyKey, unknown>)[k];
      if (typeof f !== 'function') return f;
      if (k === 'prepare' || k === 'bind') return (...a: unknown[]) => slow(f.apply(t, a) as object);
      return async (...a: unknown[]) => { await turn(); return f.apply(t, a); };
    } });
    return { db: slow(db) as D1Database, of: async (work: () => Promise<Response>) => { rounds = 0; const r = await work(); expect(r.status).toBe(200); return rounds; } };
  };
  it('for its owner and for someone with its link, remixed or not', async () => {
    const w = await world(), k = await linkKey(w.env, w.id, 1), [made] = await publishPage(w.env, (w.raw.prepare('SELECT made_by AS m FROM pages').get() as { m: string }).m, { subject: 'Banff', title: 'After it', html: HTML.replace('Banff', 'Later') });
    const later = (made as { id: string }).id;
    w.raw.prepare('UPDATE pages SET remixed_from = ? WHERE id = ?').run(w.id, later);
    const c = counted(w.db);
    Object.assign(w.env, { DB: c.db });
    for (const id of [w.id, later]) {
      expect(await c.of(() => w.owner.go(`/api/pages/${id}`))).toBeLessThanOrEqual(4);
      expect(await c.of(() => w.owner.go(`/api/pages/${id}/details`))).toBeLessThanOrEqual(5);
      expect(await c.of(() => w.owner.go(`/api/pages/${id}/versions`))).toBeLessThanOrEqual(5);
    }
    expect(await c.of(() => w.stranger.go(`/api/pages/${w.id}/details?k=${k}`))).toBeLessThanOrEqual(5);
  });
});
