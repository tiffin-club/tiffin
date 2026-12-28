import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { pages } from '../src/page/bundle.js';
import { childHeld, decide, reports } from '../src/page/report.js';
import { d1 } from './d1.js';

/*
 * S10 (security review 12-21): a page reported as endangering a child was only held out of the Lounge and still played by
 * its link. It now stops at once, on every route and for everyone, its owner too, until a person decides; nothing of it
 * is deleted. The legal report and matching against known material wait on the owner's legal review (not built).
 */
const ORIGIN = 'https://staging.tiffin.club';
const r2 = { get: async () => null, head: async () => null, list: async () => ({ objects: [], truncated: false }) } as unknown as R2Bucket;
function world() {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_own', 'own@x.example', 'Own', '', 1)").run();
  raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_1', 'g_own', 'k', 'Probes', 1, 1)").run();
  raw.prepare("INSERT INTO pages (id, track_id, made_by, title, made_at, updated_at, lounge_at) VALUES ('pg_childchild01', 'tr_1', 'g_own', 'T', 1, 1, 10)").run();
  return { db, raw };
}
const play = async (db: D1Database, path: string) => (await pages(new Request(ORIGIN + path), { DB: db, R2: r2, APP_ORIGIN: ORIGIN }))!;
/** A new person, signed in: only a signed-in person's report stops a page before someone decides (tests/report-anon.test.ts). */
async function signedIn(db: D1Database): Promise<string> {
  const env = { DB: db, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase' }, jar = new Map<string, string>();
  for (const [path, body] of [['/api/me'], ['/auth/test', {}], ['/api/age', { year: 1990 }], ['/api/join', {}]] as const) {
    const r = (await account(new Request(ORIGIN + path, { method: body ? 'POST' : 'GET', headers: { 'x-tiffin': '1', cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') }, ...(body ? { body: JSON.stringify(body) } : {}) }), env))!;
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); }
  }
  return [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
}
const report = async (db: D1Database, reason: string) => reports(new Request(ORIGIN + '/api/report', { method: 'POST', headers: { 'x-tiffin': '1', cookie: await signedIn(db) }, body: JSON.stringify({ page: 'pg_childchild01', reason }) }), { DB: db });

describe('a report that a child is endangered', () => {
  it('stops the page at once: its html says it is under review, its files are not there', async () => {
    const { db } = world();
    expect(await childHeld(db, 'pg_childchild01')).toBe(false);
    expect((await report(db, 'child'))!.status).toBe(200);
    expect(await childHeld(db, 'pg_childchild01')).toBe(true);
    const page = await play(db, '/play/pg_childchild01');
    expect(page.status).toBe(451);
    expect(await page.text()).toContain('under review');
    expect(page.headers.get('cache-control')).toBe('no-store');
    expect((await play(db, '/play/pg_childchild01/assets/a.jpg')).status).toBe(404);
  });
  it('one report of another reason does not stop it', async () => {
    const { db } = world();
    await report(db, 'hate');
    expect(await childHeld(db, 'pg_childchild01')).toBe(false);
  });
  it('a person\'s decision to keep it plays it again; nothing of it was deleted', async () => {
    const { db, raw } = world();
    await report(db, 'child');
    expect(await childHeld(db, 'pg_childchild01')).toBe(true);
    expect(await decide(db, 'pg_childchild01', 'keep', undefined, 'mod@x.example', Date.now() + 1)).toEqual({ ok: true });
    expect(await childHeld(db, 'pg_childchild01')).toBe(false);
    expect(raw.prepare('SELECT deleted_at, disabled_at FROM pages').get()).toEqual({ deleted_at: null, disabled_at: null });
  });
});
