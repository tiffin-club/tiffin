import { describe, expect, it } from 'vitest';
import { handle } from '../src/worker.js';
import { d1 } from './d1.js';
import { r2 } from './squirrel-world.js';

/*
 * A person follows a maker from their @name page (owner 12-21, after the profile benchmark: Figma, itch.io, YouTube,
 * TikTok): the maker sees how many follow, and the Lounge brings a followed maker's unread works first.
 */
const STG = 'https://staging.tiffin.club';
const ASSETS = { fetch: async () => new Response('shell', { headers: { 'content-type': 'text/html' } }) } as unknown as Fetcher;
type Shared = ReturnType<typeof d1>;
const R2 = r2();
const envOf = (s: Shared) => ({ DB: s.db, R2, APP_ORIGIN: STG, STAGING_PASS: 'phrase', ASSETS }) as never;
const call = (s: Shared, cookie: string | null, method: string, path: string, body?: unknown) =>
  handle(new Request(STG + path, { method, headers: { 'x-tiffin': '1', ...(cookie ? { cookie } : {}) }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) }), envOf(s));

async function person(s: Shared): Promise<{ cookie: string; id: string }> {
  const jar = new Map<string, string>();
  for (const [path, body] of [['/api/me'], ['/auth/test', {}], ['/api/age', { year: 1990 }], ['/api/join', {}]] as const) {
    const r = await handle(new Request(STG + path, { method: body ? 'POST' : 'GET', headers: { 'x-tiffin': '1', cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') }, ...(body ? { body: JSON.stringify(body) } : {}) }), envOf(s));
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); }
  }
  return { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '), id: (s.raw.prepare('SELECT id FROM people ORDER BY rowid DESC LIMIT 1').get() as { id: string }).id };
}
const ids = ['pg_aaaaaaaaaaaaaaaa1', 'pg_aaaaaaaaaaaaaaaa2', 'pg_aaaaaaaaaaaaaaaa3', 'pg_aaaaaaaaaaaaaaaa4', 'pg_aaaaaaaaaaaaaaaa5'];
async function setup() {
  const s = d1(), A = await person(s), B = await person(s);
  s.raw.exec(`UPDATE people SET name = 'Ada' WHERE id = '${A.id}'`);
  s.raw.exec(`INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_aaaaaaaaaaaaaaaaaa', '${A.id}', 'k', 'Knits', 1, 1)`);
  ids.forEach((id, i) => s.raw.exec(`INSERT INTO pages (id, track_id, made_by, title, color, made_at, updated_at, lounge_at, origin, place) VALUES ('${id}', 'tr_aaaaaaaaaaaaaaaaaa', '${A.id}', 'W${i + 1}', '#000', 1, 1, ${1_800_000_000_000 + i}, 'person', '')`));
  const maker = async (cookie: string | null) => (await (await call(s, cookie, 'GET', `/api/maker?page=${ids[0]}`)).json()) as { following?: boolean; followers: number; pages: { id: string }[] };
  const follow = (cookie: string | null, on = true) => call(s, cookie, 'POST', '/api/maker/follow', { page: ids[0], on });
  const feed = async (cookie: string | null) => ((await (await call(s, cookie, 'GET', '/api/feed')).json()) as { pages: { id: string; followed?: true }[] }).pages;
  return { s, A, B, maker, follow, feed };
}

describe('following a maker', () => {
  it('counts who follows, tells only the follower they do, and lets them stop', async () => {
    const { A, B, maker, follow } = await setup();
    expect((await maker(null)).followers).toBe(0);
    expect((await follow(B.cookie)).status).toBe(200);
    expect(await maker(B.cookie)).toMatchObject({ following: true, followers: 1 });
    expect((await maker(null)).following).toBeFalsy();
    expect((await maker(A.cookie)).following).toBeFalsy();
    expect((await follow(B.cookie, false)).status).toBe(200);
    expect(await maker(B.cookie)).toMatchObject({ followers: 0 });
    expect((await maker(B.cookie)).following).toBeFalsy();
  });
  it('lets nobody follow themself, and asks a visitor to sign in', async () => {
    const { A, follow, maker } = await setup();
    expect((await follow(A.cookie)).status).toBe(409);
    expect((await follow(null)).status).toBe(401);
    expect((await maker(null)).followers).toBe(0);
  });
  it("marks a followed maker's Lounge works in the follower's feed, and nobody else's", async () => {
    const { B, follow, feed } = await setup();
    await follow(B.cookie);
    expect((await feed(B.cookie)).filter((p) => ids.includes(p.id)).every((p) => p.followed)).toBe(true);
    expect((await feed(null)).some((p) => p.followed)).toBe(false);
  });
});
