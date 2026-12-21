import { describe, expect, it } from 'vitest';
import { handle } from '../src/worker.js';
import { d1 } from './d1.js';

const STG = 'https://staging.tiffin.club', HRM = 'https://hermes.tiffin.club';
const ASSETS = { fetch: async () => new Response('shell', { headers: { 'content-type': 'text/html' } }) } as unknown as Fetcher;
type Shared = ReturnType<typeof d1>;
const envOf = (s: Shared, origin = STG, extra: Record<string, unknown> = {}) => ({ DB: s.db, APP_ORIGIN: origin, STAGING_PASS: 'phrase', ASSETS, ...(origin === HRM ? { PLACE: 'hermes' } : {}), ...extra }) as never;

async function person(s: Shared, origin = STG): Promise<{ cookie: string; id: string }> {
  const jar = new Map<string, string>();
  for (const [path, body] of [['/api/me'], ['/auth/test', {}], ['/api/age', { year: 1990 }], ['/api/join', {}]] as const) {
    const r = await handle(new Request(origin + path, { method: body ? 'POST' : 'GET', headers: { 'x-tiffin': '1', cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') }, ...(body ? { body: JSON.stringify(body) } : {}) }), envOf(s, origin));
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); }
  }
  const cookie = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
  const id = (s.raw.prepare('SELECT id FROM people ORDER BY rowid DESC LIMIT 1').get() as { id: string }).id;
  return { cookie, id };
}
const call = (s: Shared, cookie: string | null, method: string, path: string, body?: unknown, origin = STG, headers: Record<string, string> = {}) =>
  handle(new Request(origin + path, { method, headers: { 'x-tiffin': '1', ...(cookie ? { cookie } : {}), ...headers }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) }), envOf(s, origin));

/*
 * How a person is shown to others (red-team review 12-21, src/account/shown.ts): a pen name and a removed photo hold on
 * their public page, in the Lounge and under a comment, and the full Google name never leaves the server.
 */
async function maker(s: Shared) {
  const A = await person(s);
  s.raw.exec(`UPDATE people SET name = 'Ada Augusta Lovelace', picture = 'https://lh3.googleusercontent.com/a/ADA' WHERE id = '${A.id}'`);
  s.raw.exec(`INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_aaaaaaaaaaaaaaaaaa', '${A.id}', 'k', 'Knits', 1, 1)`);
  s.raw.exec(`INSERT INTO pages (id, track_id, made_by, title, color, made_at, updated_at, lounge_at, origin, place) VALUES ('pg_aaaaaaaaaaaaaaaaaa', 'tr_aaaaaaaaaaaaaaaaaa', '${A.id}', 'Knit', '#000', 1, 1, ${Date.now()}, 'person', '')`);
  await call(s, A.cookie, 'POST', '/api/comment', { page: 'weather', text: 'hi' });
  const seen = async () => ({
    maker: await (await call(s, null, 'GET', '/api/maker?page=pg_aaaaaaaaaaaaaaaaaa')).json() as { name: string; picture: string },
    feed: JSON.parse((await (await call(s, null, 'GET', '/api/feed')).text()).match(/"maker":(\{[^}]*\})/)![1]!) as { name: string; picture: string },
    comment: ((await (await call(s, null, 'GET', '/api/comments?page=weather')).json()) as { items: { name: string; picture: string }[] }).items[0]!,
  });
  return { A, seen };
}

describe('a person as others see them', () => {
  it('with no pen name: only the first word of the Google name, never the whole', async () => {
    const s = d1(), { seen } = await maker(s), all = await seen();
    for (const v of [all.maker, all.feed, all.comment]) expect(v).toMatchObject({ name: 'Ada', picture: 'https://lh3.googleusercontent.com/a/ADA' });
    expect(JSON.stringify(all)).not.toContain('Lovelace');
  });
  it('a pen name and a removed photo hold everywhere', async () => {
    const s = d1(), { A, seen } = await maker(s);
    expect((await call(s, A.cookie, 'POST', '/api/name', { name: 'Pen' })).status).toBe(200);
    expect((await call(s, A.cookie, 'POST', '/api/photo/remove')).status).toBe(200);
    const all = await seen();
    for (const v of [all.maker, all.feed, all.comment]) expect(v).toMatchObject({ name: 'Pen', picture: '' });
    expect(JSON.stringify(all)).not.toContain('Ada');
    expect(JSON.stringify(all)).not.toContain('googleusercontent');
  });
});
