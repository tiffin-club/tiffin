import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { marks } from '../src/marks/marks.js';
import { pages, publishPage } from '../src/page/bundle.js';
import { nest } from '../src/page/takes.js';
import { stores } from '../src/store/routes.js';
import { d1 } from './d1.js';

/*
 * Owner 12-17: one subject, other takes of it (the Sagrada Família in 1926, today, complete, in plaster), seen by a sweep
 * sideways on the page. A take is a page of its own (its own html, data, likes and link) that names the page it is a take of
 * (pages.take_of); the feed lists the subject once, its takes under it, so the turn up and down stays one page a subject.
 */
const ORIGIN = 'https://staging.tiffin.club';
const HTML = (h: string) => `<!doctype html><html><head><title>t</title></head><body><h1>${h}</h1></body></html>`;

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
    const r = (await account(req, env as never)) ?? (await pages(req, env)) ?? (await marks(req, env as never)) ?? (await stores(req, env, []))!;
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
    return r;
  };
  const join = async () => { jar.clear(); await go('/api/me'); await go('/auth/test', { method: 'POST' }); await go('/api/age', { method: 'POST', body: { year: 1990 } }); await go('/api/join', { method: 'POST', body: {} }); };
  await join();
  const person = (shared.raw.prepare('SELECT id FROM people').get() as { id: string }).id;
  return { go, join, env, raw: shared.raw, person };
}
type Listed = { id: string; title: string; likes: number; takes?: Listed[] };
const feed = async (w: Awaited<ReturnType<typeof world>>, tab: string) => ((await (await w.go(`/api/feed?tab=${tab}`)).json()) as { pages: Listed[] }).pages;
const publish = async (w: Awaited<ReturnType<typeof world>>, b: Record<string, unknown>) => {
  const [out, status] = await publishPage(w.env, w.person, { html: HTML(String(b.title)), ...b }, fetch, 'tiffin');
  return { status, id: (out as { id?: string }).id!, out: out as { error?: string; tiffin?: string } };
};

describe('a page has takes', () => {
  it('a take goes into the tiffin of the page it is a take of, and a take of a take is a take of the first', async () => {
    const w = await world();
    const root = await publish(w, { subject: 'Sagrada Família', title: '1926' });
    const today = await publish(w, { take_of: root.id, title: 'Today' });
    const plaster = await publish(w, { take_of: today.id, title: 'Plaster' });
    expect([root.status, today.status, plaster.status]).toEqual([200, 200, 200]);
    expect(today.out.tiffin).toBe(root.out.tiffin);
    const rows = w.raw.prepare('SELECT title, take_of FROM pages ORDER BY rowid').all() as { title: string; take_of: string | null }[];
    expect(rows).toEqual([{ title: '1926', take_of: null }, { title: 'Today', take_of: root.id }, { title: 'Plaster', take_of: root.id }]);
  });

  it('only of a page of one\'s own: another person\'s page, or none, is refused and nothing is kept', async () => {
    const w = await world();
    expect((await publish(w, { take_of: 'pg_nothere', title: 'X' })).out.error).toBe('BAD_TAKE');
    const theirs = await publish(w, { subject: 'Sagrada Família', title: '1926' });
    w.raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_other', 'o@x', 'O', '', 0)").run();
    const [out, status] = await publishPage(w.env, 'g_other', { take_of: theirs.id, title: 'Mine now', html: HTML('m') }, fetch, 'tiffin');
    expect([status, (out as { error: string }).error]).toEqual([400, 'BAD_TAKE']);
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM pages').get()).toEqual({ n: 1 });
  });

  it('Mine and the Lounge list the subject once, its takes under it oldest first, each with its own likes', async () => {
    const w = await world();
    const root = await publish(w, { subject: 'Sagrada Família', title: '1926' });
    const a = await publish(w, { take_of: root.id, title: 'Today' });
    const b = await publish(w, { take_of: root.id, title: 'Complete' });
    const other = await publish(w, { subject: 'Banff trip', title: 'Banff' });
    const mine = await feed(w, 'mine');
    expect(mine.map((p) => p.id)).toEqual([other.id, root.id]);
    expect(mine[1]!.takes!.map((t) => t.title)).toEqual(['Today', 'Complete']);
    expect(mine[0]).not.toHaveProperty('takes');
    await w.go(`/api/pages/${root.id}/lounge`, { method: 'POST', body: { on: true } });
    await w.join();
    await w.go('/api/mark', { method: 'POST', body: { page: a.id, kind: 'like', on: true } });
    const lounge = await feed(w, 'lounge');
    const sent = lounge.find((p) => p.id === root.id)!;
    expect(sent.takes!.map((t) => t.id)).toEqual([a.id, b.id]);
    expect(sent.takes!.every((t) => typeof t.likes === 'number')).toBe(true);
    expect(lounge.some((p) => p.id === a.id)).toBe(false);
    // Liked lists the take that was liked, as it is: no takes beside it.
    const liked = await feed(w, 'like');
    expect(liked.map((p) => [p.id, p.takes])).toEqual([[a.id, undefined]]);
  });

  it('the subject\'s first page deleted, its next take stands first and the others are takes of it', async () => {
    const w = await world();
    const root = await publish(w, { subject: 'Sagrada Família', title: '1926' });
    const a = await publish(w, { take_of: root.id, title: 'Today' });
    await publish(w, { take_of: root.id, title: 'Complete' });
    expect((await w.go(`/api/pages/${root.id}`, { method: 'DELETE' })).status).toBe(200);
    const mine = await feed(w, 'mine');
    expect(mine.map((p) => [p.title, (p.takes ?? []).map((t) => t.title)])).toEqual([['Today', ['Complete']]]);
    expect(mine[0]!.id).toBe(a.id);
  });

  it('a take hidden or taken down is not listed under its subject', () => {
    const list = nest([{ id: 'r', take_of: null }, { id: 'x', take_of: null }], [{ id: 't1', take_of: 'r' }, { id: 't2', take_of: 'r' }, { id: 't3', take_of: 'gone' }]);
    expect(list).toEqual([{ id: 'r', takes: [{ id: 't1' }, { id: 't2' }] }, { id: 'x' }]);
  });

  it('the column is additive, and the ERD names it', () => {
    const sql = readFileSync(new URL('../migrations/0036_page_take.sql', import.meta.url), 'utf8');
    expect(sql).toMatch(/ALTER TABLE pages ADD COLUMN take_of TEXT/);
    expect(readFileSync(new URL('../../docs/ERD.md', import.meta.url), 'utf8')).toMatch(/`take_of`/);
    expect(readFileSync(new URL('../../CONTEXT.md', import.meta.url), 'utf8')).toMatch(/^\*\*Take\*\*:/m);
  });
});
