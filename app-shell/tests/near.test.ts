import { describe, expect, it } from 'vitest';
import { feed, type FeedEnv } from '../src/page/feed.js';
import { near, wrote } from '../src/page/near.js';
import { d1 } from './d1.js';
import { counted } from './rounds.js';

/* What everyone sees alike is read from the copy of the database nearest the asker; the rest, and all of it for someone who
 * just changed something, from the original (src/page/near.ts). */
const ORIGIN = 'https://app.example';
const get = (path: string, cookie = ''): Request => new Request(ORIGIN + path, { headers: cookie ? { cookie } : {} });
/** A database that says where each statement was read. */
function world(): { env: FeedEnv; copy: string[]; original: string[] } {
  const { db } = d1(), copy: string[] = [], original: string[] = [];
  const from = (said: string[]): D1Database => ({ prepare: (q: string) => { said.push(q); return db.prepare(q); }, batch: db.batch }) as unknown as D1Database;
  return { env: { DB: { ...from(original), withSession: (at: string) => { expect(at).toBe('first-unconstrained'); return from(copy); } } as unknown as D1Database }, copy, original };
}

describe('the lists are read near the asker', () => {
  it('the Lounge and a maker\'s page: from the copy, and who is asking from the original', async () => {
    const w = world(), session = 'tf_sess=' + 'a'.repeat(43);
    expect((await feed(get('/api/feed?tab=lounge', session), w.env))!.status).toBe(200);
    expect(w.copy.length).toBeGreaterThan(0);
    expect(w.original.every((q) => /sessions/.test(q)), w.original.join('\n')).toBe(true); expect(w.original).toHaveLength(1);
    const m = world(); await feed(get('/api/maker?page=pg_a', session), m.env);
    expect(m.copy.length).toBeGreaterThan(0); expect(m.copy.some((q) => /sessions/.test(q))).toBe(false);
  });
  it('the Lounge in five rounds at most: what does not wait for another\'s answer is asked for together', async () => {
    const { db, raw } = d1(), c = counted(db), place = '';
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
    raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_a', 'p1', 's', 'S', 0, 0)").run();
    for (const [id, from] of [['pg_a', null], ['pg_b', 'pg_a'], ['pg_c', 'pg_b']] as const) raw.prepare("INSERT INTO pages (id, track_id, made_by, title, made_at, updated_at, lounge_at, place, origin, remixed_from) VALUES (?, 'tr_a', 'p1', 'T', 1, 1, 1, ?, 'person', ?)").run(id, place, from);
    let pages: unknown[] = [];
    const rounds = await c.of(async () => { const r = (await feed(get('/api/feed?tab=lounge&hl=ko'), { DB: c.db }))!; pages = ((await r.clone().json()) as { pages: unknown[] }).pages; return r; });
    expect(pages.length).toBeGreaterThan(0); expect(rounds).toBeLessThanOrEqual(5);
  });
  it('a person\'s own pages and marks: from the original', async () => {
    for (const path of ['/api/feed?tab=mine', '/api/feed?tab=like', '/api/mine/tiffins']) { const w = world(); await feed(get(path), w.env); expect(w.copy, path).toEqual([]); }
  });
  it('for someone who just changed something, all of it from the original', async () => {
    const w = world(); await feed(get('/api/feed?tab=lounge', 'x=1; tf_wrote=1'), w.env);
    expect(w.copy).toEqual([]);
  });
  it('from the one database there is, where it has no copies', () => { const { db } = d1(); expect(near(get('/'), db)).toBe(db); });
});

describe('a change is marked', () => {
  const said = (path: string, method = 'POST', status = 200): string | null => { const r = Response.json({}, { status }); wrote(new Request(ORIGIN + path, { method }), r); return r.headers.get('set-cookie'); };
  it('when a person made it and it was made', () => {
    for (const p of ['/api/mark', '/api/pages/pg_a/lounge', '/api/maker/follow', '/api/comment']) expect(said(p), p).toMatch(/^tf_wrote=1; Path=\/api\/; Max-Age=60; HttpOnly; Secure; SameSite=Lax$/);
    expect(said('/api/pages/pg_a', 'DELETE')).not.toBeNull();
  });
  it('not when the app only tells, reads, or was refused', () => {
    for (const p of ['/api/signals', '/api/pages/pg_a/seen', '/api/pages/pg_a/view', '/mcp']) expect(said(p), p).toBeNull();
    expect(said('/api/feed', 'GET')).toBeNull(); expect(said('/api/mark', 'POST', 401)).toBeNull();
  });
  it('and no one is shown the Lounge as it was before', () => { expect(near(get('/api/feed', 'tf_wrote=1'), { withSession: () => { throw new Error('a copy was read'); } } as never)).toBeTruthy(); });
});
