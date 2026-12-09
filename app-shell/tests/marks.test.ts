import { describe, expect, it } from 'vitest';
import { marks } from '../src/marks/marks.js';
import { d1 } from './d1.js';
import { account } from '../src/account/auth.js';
import { stores } from '../src/store/routes.js';

const ORIGIN = 'https://staging.tiffin.club';
/** A person signed in through the test sign-in; their cookies, as a header. */
async function signedIn(db: D1Database): Promise<string> {
  const env = { DB: db, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase' }, jar = new Map<string, string>();
  for (const [path, body] of [['/api/me'], ['/auth/test', {}], ['/api/age', { year: 1990 }], ['/api/join', {}]] as const) {
    const r = (await account(new Request(ORIGIN + path, { method: body ? 'POST' : 'GET', headers: { 'x-tiffin': '1', cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') }, ...(body ? { body: JSON.stringify(body) } : {}) }), env))!;
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); }
  }
  return [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
}
const ask = (db: D1Database, path: string, cookie: string | null, body?: unknown) => marks(new Request(ORIGIN + path, {
  method: body ? 'POST' : 'GET', headers: { 'x-tiffin': '1', ...(cookie ? { cookie } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}),
}), { DB: db });

describe('what a person marks on a page', () => {
  it('a like and a favorite are kept and taken back; a report stays; each counts once', async () => {
    const { db } = d1(), sid = await signedIn(db);
    expect((await ask(db, '/api/mark', sid, { page: 'weather', kind: 'like', on: true }))!.status).toBe(200);
    await ask(db, '/api/mark', sid, { page: 'weather', kind: 'like', on: true });
    await ask(db, '/api/mark', sid, { page: 't-yarn-a.2', kind: 'favorite', on: true });
    await ask(db, '/api/mark', sid, { page: 't-yarn-a', kind: 'report', on: true });
    expect(await (await ask(db, '/api/marks', sid))!.json()).toEqual({ like: ['weather'], favorite: ['t-yarn-a.2'], report: ['t-yarn-a'] });
    await ask(db, '/api/mark', sid, { page: 'weather', kind: 'like', on: false });
    await ask(db, '/api/mark', sid, { page: 't-yarn-a', kind: 'report', on: false });
    expect(await (await ask(db, '/api/marks', sid))!.json()).toEqual({ like: [], favorite: ['t-yarn-a.2'], report: ['t-yarn-a'] });
  });
  it('only a signed-in person marks, only pages tiffin can name, only the three kinds', async () => {
    const { db } = d1(), sid = await signedIn(db);
    expect((await ask(db, '/api/mark', null, { page: 'weather', kind: 'like', on: true }))!.status).toBe(401);
    expect((await ask(db, '/api/mark', sid, { page: '../x', kind: 'like', on: true }))!.status).toBe(400);
    expect((await ask(db, '/api/mark', sid, { page: 'weather', kind: 'boost', on: true }))!.status).toBe(400);
    expect(await ask(db, '/api/other', sid)).toBeNull();
  });
  it('the feed counts each page\'s likes from everyone but the one asking, whose own the app adds', async () => {
    const shared = d1(), a = await signedIn(shared.db);
    await ask(shared.db, '/api/mark', a, { page: 'weather', kind: 'like', on: true });
    shared.raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_2', 'b@x.example', 'B', '', 1)").run();
    shared.raw.prepare("INSERT INTO marks (page_id, person_id, kind, at) VALUES ('weather', 'g_2', 'like', 1)").run();
    const feed = async (cookie: string | null) => ((await (await stores(new Request(ORIGIN + '/api/feed', { headers: cookie ? { cookie } : {} }), { DB: shared.db }, [{ id: 'weather', title: 'Seoul', tiffin: 'From tiffin', color: '#000', likes: 0 }]))!.json()) as { pages: { likes: number }[] }).pages[0]!.likes;
    expect(await feed(a)).toBe(1);
    expect(await feed(null)).toBe(2);
  });
});
