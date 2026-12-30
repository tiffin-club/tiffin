import { describe, expect, it } from 'vitest';
import { handle } from '../src/worker.js';
import { d1 } from './d1.js';
import { r2 } from './squirrel-world.js';

/*
 * A maker's page is never a dead end for its own maker: pressed from any work of theirs, one that nobody else can open too, it is
 * their page as everybody sees it, with nothing on it where they have nothing in the Lounge. Of a work that is not in the Lounge, the
 * server says who made it to nobody else.
 */
const STG = 'https://staging.tiffin.club';
const ASSETS = { fetch: async () => new Response('shell', { headers: { 'content-type': 'text/html' } }) } as unknown as Fetcher;
type Shared = ReturnType<typeof d1>;
const R2 = r2();
const call = (s: Shared, cookie: string | null, path: string) => handle(new Request(STG + path, { headers: { 'x-tiffin': '1', ...(cookie ? { cookie } : {}) } }), { DB: s.db, R2, APP_ORIGIN: STG, STAGING_PASS: 'phrase', ASSETS } as never);
async function person(s: Shared): Promise<{ cookie: string; id: string }> {
  const jar = new Map<string, string>();
  for (const [path, body] of [['/api/me'], ['/auth/test', {}], ['/api/age', { year: 1990 }], ['/api/join', {}]] as const) {
    const r = await handle(new Request(STG + path, { method: body ? 'POST' : 'GET', headers: { 'x-tiffin': '1', cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') }, ...(body ? { body: JSON.stringify(body) } : {}) }), { DB: s.db, R2, APP_ORIGIN: STG, STAGING_PASS: 'phrase', ASSETS } as never);
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); }
  }
  return { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '), id: (s.raw.prepare('SELECT id FROM people ORDER BY rowid DESC LIMIT 1').get() as { id: string }).id };
}
const KEPT = 'pg_aaaaaaaaaaaaaaaa1', OPEN = 'pg_aaaaaaaaaaaaaaaa2', GONE = 'pg_aaaaaaaaaaaaaaaa3';
async function setup() {
  const s = d1(), ada = await person(s), ben = await person(s);
  s.raw.exec(`UPDATE people SET name = 'Ada' WHERE id = '${ada.id}'; INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_aaaaaaaaaaaaaaaaaa', '${ada.id}', 'k', 'Knits', 1, 1)`);
  const put = (id: string, lounge: number | null, gone: number | null = null): void => { s.raw.exec(`INSERT INTO pages (id, track_id, made_by, title, color, made_at, updated_at, lounge_at, deleted_at, origin, place) VALUES ('${id}', 'tr_aaaaaaaaaaaaaaaaaa', '${ada.id}', 'W', '#000', 1, 1, ${lounge}, ${gone}, 'app:Claude', '')`); };
  return { s, ada, ben, put };
}
type Page = { name: string; own?: boolean; pages: { id: string }[] };

describe("a maker's own page", () => {
  it('opens for its maker from a work of theirs that is not in the Lounge', async () => {
    const { s, ada, put } = await setup(); put(KEPT, null); put(OPEN, 1_800_000_000_000);
    const r = await call(s, ada.cookie, `/api/maker?page=${KEPT}`); expect(r.status).toBe(200);
    const m = await r.json() as Page; expect(m.name).toBe('Ada'); expect(m.own).toBe(true); expect(m.pages.map((p) => p.id)).toEqual([OPEN]);
  });
  it('opens for them with nothing on it where none of theirs is in the Lounge', async () => {
    const { s, ada, put } = await setup(); put(KEPT, null);
    const m = await (await call(s, ada.cookie, `/api/maker?page=${KEPT}`)).json() as Page; expect(m.own).toBe(true); expect(m.pages).toEqual([]);
  });
  it('says nothing of who made it to anybody else, nor of one that is gone', async () => {
    const { s, ada, ben, put } = await setup(); put(KEPT, null); put(GONE, null, 5);
    for (const c of [ben.cookie, null]) expect((await call(s, c, `/api/maker?page=${KEPT}`)).status).toBe(404);
    expect((await call(s, ada.cookie, `/api/maker?page=${GONE}`)).status).toBe(404);
  });
});
