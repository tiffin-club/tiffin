import { describe, expect, it } from 'vitest';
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
const report = (db: D1Database, reason: string) => reports(new Request(ORIGIN + '/api/report', { method: 'POST', headers: { 'x-tiffin': '1' }, body: JSON.stringify({ page: 'pg_childchild01', reason }) }), { DB: db });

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
    expect(await decide(db, 'pg_childchild01', 'keep', undefined, 'mod@x.example', Date.now() + 1)).toEqual({ ok: true });
    expect(await childHeld(db, 'pg_childchild01')).toBe(false);
    expect(raw.prepare('SELECT deleted_at, disabled_at FROM pages').get()).toEqual({ deleted_at: null, disabled_at: null });
  });
});
