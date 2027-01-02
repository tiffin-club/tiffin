import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { loungePages } from '../src/page/bundle.js';
import { childHeld, answerAppeal, answerUploadAppeal, appealDecision, decide, queueOf, reports, REPORTS_A_DAY, statusOf, uploadAppealsOf } from '../src/page/report.js';
import { d1 } from './d1.js';

/*
 * A page can be reported with a reason by whoever it plays for, signed in or not (src/page/report.ts); reports land in one
 * queue worked by people, who keep the page or take it down; its owner appeals once, and another person reads the appeal.
 */
const ORIGIN = 'https://staging.tiffin.club';
async function signedIn(db: D1Database): Promise<{ cookie: string; id: string }> {
  const env = { DB: db, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase' }, jar = new Map<string, string>();
  for (const [path, body] of [['/api/me'], ['/auth/test', {}], ['/api/age', { year: 1990 }], ['/api/join', {}]] as const) {
    const r = (await account(new Request(ORIGIN + path, { method: body ? 'POST' : 'GET', headers: { 'x-tiffin': '1', cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') }, ...(body ? { body: JSON.stringify(body) } : {}) }), env))!;
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); }
  }
  const id = (await db.prepare('SELECT id FROM people ORDER BY rowid DESC LIMIT 1').first<{ id: string }>())!.id;
  return { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '), id };
}
function world() {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_own', 'own@x.example', 'Own', '', 1)").run();
  raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_1', 'g_own', 'k', 'Probes', 1, 1)").run();
  const page = (id: string, lounge: number | null) => raw.prepare("INSERT INTO pages (id, track_id, made_by, title, made_at, updated_at, lounge_at) VALUES (?, 'tr_1', 'g_own', ?, 1, 1, ?)").run(id, 'Title ' + id, lounge);
  page('pg_aaaaaaaaaaaa1', 10); page('pg_aaaaaaaaaaaa2', 20); page('pg_privateprivate', null);
  return { db, raw };
}
const send = (db: D1Database, body: unknown, cookie?: string, ip = '203.0.113.7') => reports(new Request(ORIGIN + '/api/report', {
  method: 'POST', headers: { 'x-tiffin': '1', 'cf-connecting-ip': ip, ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body),
}), { DB: db });

describe('a report, with a reason, by whoever the page plays for', () => {
  it('signed out: kept by a visitor cookie, once a page; a reason is required', async () => {
    const { db, raw } = world();
    expect((await send(db, { page: 'pg_aaaaaaaaaaaa1', reason: 'spam' }))!.status).toBe(400);
    const r = (await send(db, { page: 'pg_aaaaaaaaaaaa1', reason: 'phishing', note: ' asks for a password ' }))!;
    expect(r.status).toBe(200);
    const visitor = /tf_v=([0-9a-f]+)/.exec(r.headers.get('set-cookie') ?? '')![1]!;
    await send(db, { page: 'pg_aaaaaaaaaaaa1', reason: 'harm' }, `tf_v=${visitor}`);
    expect(raw.prepare('SELECT reporter, reason, note FROM page_reports').all()).toEqual([{ reporter: 'v:' + visitor, reason: 'phishing', note: 'asks for a password' }]);
  });
  it('signed in: kept as the person and as their report mark; never on their own page; not on a page that does not play for them', async () => {
    const { db, raw } = world(), me = await signedIn(db);
    expect((await send(db, { page: 'pg_aaaaaaaaaaaa2', reason: 'hate' }, me.cookie))!.status).toBe(200);
    expect(raw.prepare("SELECT kind FROM marks WHERE person_id = ?").all(me.id)).toEqual([{ kind: 'report' }]);
    expect((await send(db, { page: 'pg_privateprivate', reason: 'hate' }, me.cookie))!.status).toBe(404);
    raw.prepare('UPDATE pages SET made_by = ? WHERE id = ?').run(me.id, 'pg_aaaaaaaaaaaa1');
    expect((await send(db, { page: 'pg_aaaaaaaaaaaa1', reason: 'hate' }, me.cookie))!.status).toBe(400);
  });
  it('a few a day: a reporter, and a network', async () => {
    const { db } = world();
    const at = (i: number) => send(db, { page: 'weather', reason: 'other' }, 'tf_v=aaaaaaaaaaaaaaaa', '198.51.100.' + i);
    for (let i = 0; i < REPORTS_A_DAY; i++) expect((await at(i))!.status).toBe(200);
    expect((await at(99))!.status).toBe(429);
    let last = 200;
    for (let i = 0; i < 40 && last === 200; i++) last = (await send(db, { page: 'weather', reason: 'other' }, `tf_v=${String(i).padStart(16, 'b')}`, '192.0.2.1'))!.status;
    expect(last).toBe(429);
    // The network's day is spent; a signed-in person on it still reports, and a child's safety still stops the page.
    expect((await send(db, { page: 'pg_aaaaaaaaaaaa1', reason: 'child' }, (await signedIn(db)).cookie, '192.0.2.1'))!.status).toBe(200);
    expect(await childHeld(db, 'pg_aaaaaaaaaaaa1')).toBe(true);
  });
});

describe('the review queue', () => {
  it('a child\'s safety first, then the most reported; three people\'s open reports or one person\'s about a child hold a page out of the Lounge', async () => {
    const { db } = world();
    // Signed-in people: a report by nobody signed in waits in the queue and holds nothing (tests/report-anon.test.ts).
    for (const ip of ['a', 'b', 'c']) await send(db, { page: 'pg_aaaaaaaaaaaa2', reason: 'phishing' }, (await signedIn(db)).cookie, ip);
    expect((await loungePages(db)).map((p) => p.id)).toEqual(['pg_aaaaaaaaaaaa1']);
    await send(db, { page: 'pg_aaaaaaaaaaaa1', reason: 'child' }, (await signedIn(db)).cookie, 'x');
    expect(await loungePages(db)).toEqual([]);
    const q = await queueOf(db);
    expect(q.map((x) => [x.page, x.reports, x.held])).toEqual([['pg_aaaaaaaaaaaa1', 1, true], ['pg_aaaaaaaaaaaa2', 3, true]]);
    expect(q[1]!.reasons).toEqual({ phishing: 3 });
  });
  it('keep answers the reports before it and puts the page back in the Lounge; a later report opens it again', async () => {
    const { db } = world();
    for (const v of ['aaaaaaaaaaaaaaa1', 'aaaaaaaaaaaaaaa2', 'aaaaaaaaaaaaaaa3']) await send(db, { page: 'pg_aaaaaaaaaaaa2', reason: 'other' }, `tf_v=${v}`, v);
    expect(await decide(db, 'pg_aaaaaaaaaaaa2', 'keep', undefined, 'a@x.example', Date.now() + 1)).toEqual({ ok: true });
    expect(await queueOf(db)).toEqual([]);
    expect((await loungePages(db)).map((p) => p.id)).toContain('pg_aaaaaaaaaaaa2');
  });
});

describe('a take-down and its one appeal', () => {
  it('disable takes the page down with its reason; its owner reads it, appeals once; another person restores it', async () => {
    const { db, raw } = world();
    expect(await decide(db, 'weather', 'disable', 'harm', 'a@x.example')).toEqual({ error: 'NOT_AN_UPLOAD' });
    expect(await decide(db, 'pg_aaaaaaaaaaaa1', 'disable', 'nonsense', 'a@x.example')).toEqual({ error: 'BAD_REASON' });
    await decide(db, 'pg_aaaaaaaaaaaa1', 'disable', 'phishing', 'a@x.example');
    expect(raw.prepare("SELECT disabled_at IS NOT NULL AS down FROM pages WHERE id = 'pg_aaaaaaaaaaaa1'").get()).toEqual({ down: 1 });
    expect(await statusOf(db, 'g_own', 'pg_aaaaaaaaaaaa1')).toMatchObject({ up: false, reason: 'phishing', rule: 'a fake sign-in or payment screen', appeal: 'none' });
    expect(await statusOf(db, 'g_other', 'pg_aaaaaaaaaaaa1')).toEqual({ error: 'NOT_FOUND' });
    expect(await appealDecision(db, 'g_own', 'pg_aaaaaaaaaaaa1', '  ')).toEqual({ error: 'BAD_APPEAL' });
    expect(await appealDecision(db, 'g_own', 'pg_aaaaaaaaaaaa1', 'It is a lesson on spotting fake sign-ins.')).toEqual({ ok: true });
    expect(await appealDecision(db, 'g_own', 'pg_aaaaaaaaaaaa1', 'again')).toEqual({ error: 'APPEALED' });
    expect(await answerAppeal(db, 'pg_aaaaaaaaaaaa1', 'restore', 'a@x.example', 2)).toEqual({ error: 'SAME_REVIEWER' });
    expect(await answerAppeal(db, 'pg_aaaaaaaaaaaa1', 'restore', 'b@x.example', 2)).toEqual({ ok: true });
    expect(await statusOf(db, 'g_own', 'pg_aaaaaaaaaaaa1')).toEqual({ up: true });
  });
  it('with one reviewer, that person reads the appeal; uphold is final and the page stays down', async () => {
    const { db } = world();
    await decide(db, 'pg_aaaaaaaaaaaa2', 'disable', 'harm', 'a@x.example');
    await appealDecision(db, 'g_own', 'pg_aaaaaaaaaaaa2', 'why');
    expect(await answerAppeal(db, 'pg_aaaaaaaaaaaa2', 'uphold', 'a@x.example', 1)).toEqual({ ok: true });
    expect(await statusOf(db, 'g_own', 'pg_aaaaaaaaaaaa2')).toMatchObject({ up: false, appeal: 'upheld' });
  });
  it('an appeal of a refused upload is allowed or upheld once', async () => {
    const { db, raw } = world();
    raw.prepare("INSERT INTO upload_appeals (sha, person_id, code, says, note, at) VALUES ('s1', 'g_own', 'PHISHING', 'says', 'a lesson', 1)").run();
    expect((await uploadAppealsOf(db)).map((u) => u.note)).toEqual(['a lesson']);
    expect(await answerUploadAppeal(db, 's1', 'g_own', 'allow', 'a@x.example')).toEqual({ ok: true });
    expect(await answerUploadAppeal(db, 's1', 'g_own', 'uphold', 'a@x.example')).toEqual({ error: 'NO_APPEAL' });
    expect(await uploadAppealsOf(db)).toEqual([]);
  });
});

describe('a page stopped while a person has not answered', () => {
  const stop = (raw: ReturnType<typeof d1>['raw'], id: string, at: number) => {
    raw.prepare("INSERT INTO audit_log (at, actor, role, action, target, after) VALUES (?, 'clock', 'system', 'clock.hold', ?, '{}')").run(at, id);
    raw.prepare('UPDATE pages SET disabled_at = ? WHERE id = ?').run(at, id);
  };
  it('is told to its maker as waiting, with no rule it broke and nothing to appeal yet', async () => {
    const { db, raw } = world(), id = 'pg_aaaaaaaaaaaa1';
    stop(raw, id, 500);
    expect(await statusOf(db, 'g_own', id)).toEqual({ up: false, waits: true, at: 500 });
    expect(await appealDecision(db, 'g_own', id, 'why')).toEqual({ error: 'WAITS' });
  });
  it('is a take-down once a person has decided, with its one appeal', async () => {
    const { db, raw } = world(), id = 'pg_aaaaaaaaaaaa1';
    stop(raw, id, 500); await decide(db, id, 'disable', 'copyright', 'a@x.example', 900);
    expect(await statusOf(db, 'g_own', id)).toMatchObject({ up: false, reason: 'copyright', appeal: 'none' });
    expect(await appealDecision(db, 'g_own', id, 'It is mine.')).toEqual({ ok: true });
  });
  it('is not spoken of by a take-down that was answered before it', async () => {
    const { db, raw } = world(), id = 'pg_aaaaaaaaaaaa1';
    await decide(db, id, 'disable', 'phishing', 'a@x.example', 100); await appealDecision(db, 'g_own', id, 'why', 110); await answerAppeal(db, id, 'restore', 'b@x.example', 2, 120);
    stop(raw, id, 500);
    expect(await statusOf(db, 'g_own', id)).toEqual({ up: false, waits: true, at: 500 });
  });
});

describe('the Report row in the More menu', () => {
  const more = readFileSync(new URL('../web/src/More.tsx', import.meta.url), 'utf8');
  const report = readFileSync(new URL('../web/src/report.ts', import.meta.url), 'utf8');
  it('opens the reasons in the menu\'s place; a reason sends it, so one stray tap sends nothing', () => {
    expect(more).toMatch(/const report = \(\): void => setReasons\(true\);/);
    expect(more).toMatch(/onClick=\{\(\) => \{ onReport\(k\); onClose\(\); \}\}/);
    for (const k of ['phishing', 'harm', 'illegal', 'hate', 'sexual', 'child', 'copyright', 'other']) expect(report).toContain(`['${k}', `);
  });
});
