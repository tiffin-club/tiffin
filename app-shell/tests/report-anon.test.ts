import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { loungePages, pages } from '../src/page/bundle.js';
import { childHeld, queueOf, reports } from '../src/page/report.js';
import { d1 } from './d1.js';

/*
 * A report sent by nobody signed in is kept for the people who review, and by itself changes nothing a visitor sees
 * (attack test 12-24): one request with no cookie and no account stopped any Lounge page for everyone, its owner too, and
 * three held it out of the Lounge. What stops or holds a page before a person decides is counted in signed-in people.
 */
const ORIGIN = 'https://staging.tiffin.club', PAGE = 'pg_anonanonanon1';
const r2 = { get: async () => null, head: async () => null, list: async () => ({ objects: [], truncated: false }) } as unknown as R2Bucket;
async function signedIn(db: D1Database): Promise<string> {
  const env = { DB: db, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase' }, jar = new Map<string, string>();
  for (const [path, body] of [['/api/me'], ['/auth/test', {}], ['/api/age', { year: 1990 }], ['/api/join', {}]] as const) {
    const r = (await account(new Request(ORIGIN + path, { method: body ? 'POST' : 'GET', headers: { 'x-tiffin': '1', cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') }, ...(body ? { body: JSON.stringify(body) } : {}) }), env))!;
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); }
  }
  return [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
}
function world() {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_own', 'own@x.example', 'Own', '', 1)").run();
  raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_1', 'g_own', 'k', 'Probes', 1, 1)").run();
  raw.prepare("INSERT INTO pages (id, track_id, made_by, title, made_at, updated_at, lounge_at) VALUES (?, 'tr_1', 'g_own', 'T', 1, 1, 10)").run(PAGE);
  return { db, raw };
}
const send = (db: D1Database, reason: string, cookie?: string) => reports(new Request(ORIGIN + '/api/report', { method: 'POST', headers: { 'x-tiffin': '1', ...(cookie ? { cookie } : {}) }, body: JSON.stringify({ page: PAGE, reason }) }), { DB: db });
const play = async (db: D1Database) => (await pages(new Request(`${ORIGIN}/play/${PAGE}`), { DB: db, R2: r2, APP_ORIGIN: ORIGIN }))!.status;

describe('a report by nobody signed in', () => {
  it('about a child: kept for review, first in the queue, and the page goes on playing and stays in the Lounge', async () => {
    const { db, raw } = world();
    expect((await send(db, 'child'))!.status).toBe(200);
    expect(raw.prepare('SELECT COUNT(*) AS n FROM page_reports').get()).toEqual({ n: 1 });
    expect(await childHeld(db, PAGE)).toBe(false);
    expect(await play(db)).not.toBe(451);
    expect((await loungePages(db)).map((p) => p.id)).toEqual([PAGE]);
    expect((await queueOf(db)).map((q) => [q.page, q.reports, q.reasons, q.held])).toEqual([[PAGE, 1, { child: 1 }, false]]);
    expect(raw.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'report.child_held'").get()).toEqual({ n: 0 });
  });
  it('any number of them holds no page out of the Lounge', async () => {
    const { db } = world();
    for (const v of ['aaaaaaaaaaaaaaa1', 'aaaaaaaaaaaaaaa2', 'aaaaaaaaaaaaaaa3', 'aaaaaaaaaaaaaaa4']) await send(db, 'phishing', `tf_v=${v}`);
    expect((await loungePages(db)).map((p) => p.id)).toEqual([PAGE]);
    expect((await queueOf(db))[0]).toMatchObject({ reports: 4, held: false });
  });
});

describe('a report by a signed-in person', () => {
  it('about a child still stops the page at once', async () => {
    const { db } = world();
    await send(db, 'child', await signedIn(db));
    expect(await childHeld(db, PAGE)).toBe(true);
    expect(await play(db)).toBe(451);
    expect(await loungePages(db)).toEqual([]);
  });
  it('three people hold a page out of the Lounge; two people and any number signed out do not', async () => {
    const { db } = world();
    await send(db, 'hate', await signedIn(db)); await send(db, 'hate', await signedIn(db));
    for (const v of ['aaaaaaaaaaaaaaa1', 'aaaaaaaaaaaaaaa2']) await send(db, 'hate', `tf_v=${v}`);
    expect((await loungePages(db)).map((p) => p.id)).toEqual([PAGE]);
    await send(db, 'hate', await signedIn(db));
    expect(await loungePages(db)).toEqual([]);
    expect((await queueOf(db))[0]).toMatchObject({ reports: 5, held: true });
  });
});
