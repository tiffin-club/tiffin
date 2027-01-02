import { beforeEach, describe, expect, it } from 'vitest';
import { legal, pageIn, REQUESTS_A_NETWORK, SOON_MS, TIME_MS } from '../src/page/legal.js';
import { KNOBS } from '../src/admin/settings.js';
import { d1 } from './d1.js';

/* What the law gives a time for is asked by anyone, with no account and no script, and answered by a person (src/page/legal.ts). */
const ORIGIN = 'https://app.example', PG = 'pg_aaaaaaaaaaaa', NOW = 1_800_000_000_000;
let w: ReturnType<typeof d1>, env: { DB: D1Database; LEGAL_DESK?: string };
beforeEach(() => {
  w = d1(); env = { DB: w.db, LEGAL_DESK: 'open' };
  w.raw.exec(`INSERT INTO people (id, email, name, created_at) VALUES ('g_a', 'a@x.test', 'A', 1); INSERT INTO tracks (id, person_id, key, subject, cadence, asked, made_at, asked_at) VALUES ('tr_a', 'g_a', 's', 'S', 'daily', 1, 1, 1);
    INSERT INTO pages (id, track_id, made_by, title, color, made_at, updated_at) VALUES ('${PG}', 'tr_a', 'g_a', 'T', '#000', 1, 1);`);
});
const get = (path: string, e = env, now = NOW) => legal(new Request(ORIGIN + path), e, now) as Promise<Response>;
const FULL = { kind: 'intimate', url: `${ORIGIN}/?p=${PG}&k=abc`, says: 'The second picture.\nIt is me.', acting: 'self', name: 'Jo Doe', email: 'jo@x.test', sworn: 'yes' };
const send = (f: Record<string, string>, e = env, ip = '1.1.1.1', now = NOW) => legal(new Request(ORIGIN + '/report/request', { method: 'POST', body: new URLSearchParams(f), headers: { 'cf-connecting-ip': ip } }), e, now) as Promise<Response>;
const rows = () => w.raw.prepare('SELECT * FROM legal_requests').all() as Record<string, unknown>[];

describe('the desk', () => {
  it('is closed until its setting opens it, and leaves every other address alone', async () => {
    for (const e of [{ DB: w.db }, { DB: w.db, LEGAL_DESK: 'closed' }]) { expect((await get('/report/request', e)).status).toBe(404); expect((await send(FULL, e)).status).toBe(404); }
    expect(rows()).toEqual([]); expect(KNOBS.find((k) => k.key === 'legal_desk')).toMatchObject({ env: 'LEGAL_DESK', choices: ['closed', 'open'] });
    expect(await legal(new Request(ORIGIN + '/report/requests'), env)).toBeNull();
  });
  it('takes a request from anyone, by a page with no script, and gives a receipt that says how it stands', async () => {
    const one = await get('/report/request?kind=intimate'), html = await one.text();
    expect(html).not.toMatch(/<script/); expect(one.headers.get('content-security-policy')).toMatch(/default-src 'none'/);
    const r = await send(FULL), to = r.headers.get('location')!;
    expect(r.status).toBe(303); expect(to).toMatch(/^\/report\/request\/lr_[a-z0-9]{24}$/);
    expect(rows()[0]).toMatchObject({ kind: 'intimate', page_id: PG, says: FULL.says, acting: 'self', name: 'Jo Doe', email: 'jo@x.test', state: 'open', at: NOW, due_at: NOW + TIME_MS, work: null });
    const said = await (await get(to)).text(); expect(said).toMatch(/was received/); expect(said).not.toMatch(/Jo Doe|jo@x|second picture|pg_a/);
    w.raw.exec(`UPDATE legal_requests SET state = 'removed', decided_at = ${NOW}`); expect(await (await get(to)).text()).toMatch(/The page was removed/);
    w.raw.exec("UPDATE legal_requests SET state = 'refused', why = 'It <b>shows</b> no one.'"); expect(await (await get(to)).text()).toMatch(/was not removed[\s\S]*It &#60;b&#62;shows/);
    expect((await get('/report/request/lr_' + 'a'.repeat(24))).status).toBe(404);
  });
  it('says that the page stops before its time where nobody has answered, and that it has once it did', async () => {
    const to = (await send(FULL)).headers.get('location')!;
    expect(await (await get(to)).text()).toMatch(/If nobody has shortly before that, the page stops playing until somebody does/);
    w.raw.exec(`UPDATE pages SET disabled_at = ${NOW} WHERE id = '${PG}'`); const said = await (await get(to)).text();
    expect(said).toMatch(/The page does not play while it waits/); expect(said).not.toMatch(/If nobody/);
  });
  it('says what is missing beside it, keeps what was written, and keeps no half request', async () => {
    const r = await send({ kind: 'copyright', url: 'https://example.com/x', says: '"><script>1</script>', email: 'no' }), html = await r.text();
    expect(r.status).toBe(400); for (const n of ['url', 'work', 'name', 'email', 'acting', 'sworn']) expect(html, n).toContain(`id="bad-${n}"`);
    expect(html).not.toContain('<script>'); expect(html).toContain('&#60;script&#62;'); expect(rows()).toEqual([]);
    expect(await (await send({ ...FULL, url: 'pg_bbbbbbbbbbbb' })).text()).toMatch(/no tiffin page at this link/);
  });
  it('asks for no name where a child is at risk', async () => {
    expect((await send({ kind: 'child', url: PG, says: 'A child is shown.' })).status).toBe(303);
    expect(rows()[0]).toMatchObject({ kind: 'child', name: null, email: null, acting: null });
  });
  it('takes a bounded number from one network a day', async () => {
    for (let i = 0; i < REQUESTS_A_NETWORK; i++) expect((await send(FULL)).status).toBe(303);
    expect((await send(FULL)).status).toBe(429); expect((await send(FULL, env, '2.2.2.2')).status).toBe(303);
  });
  it('finds the page in the links tiffin gives', () => {
    for (const l of [PG, `${ORIGIN}/?p=${PG}`, `${ORIGIN}/play/${PG}/a.png?k=1`]) expect(pageIn(l)).toBe(PG);
    for (const l of ['', 'pg_x', `${ORIGIN}/?q=${PG}`, "pg_aaaaaaaaaaaa' OR 1"]) expect(pageIn(l)).toBeNull();
  });
});

describe('a person is wanted', () => {
  const ok = async (now: number) => ((await (await get('/api/desk', env, now)).json()) as { ok: boolean }).ok;
  it('from a day before a request is due until it is answered, and at once for a child', async () => {
    expect(await ok(NOW)).toBe(true);
    await send(FULL); expect(await ok(NOW)).toBe(true); expect(await ok(NOW + TIME_MS - SOON_MS)).toBe(false); expect(await ok(NOW + 9 * TIME_MS)).toBe(false);
    w.raw.exec("UPDATE legal_requests SET state = 'refused'"); expect(await ok(NOW + TIME_MS)).toBe(true);
    await send({ kind: 'child', url: PG, says: 'A child.' }); expect(await ok(NOW)).toBe(false);
  });
  it('for what somebody signed in reports of the same: a day after it, and at once for a child', async () => {
    const report = (by: string, reason: string, at = NOW, page = PG) => w.raw.prepare('INSERT INTO page_reports (page_id, reporter, reason, note, at) VALUES (?, ?, ?, NULL, ?)').run(page, by, reason, at);
    report('v:1', 'sexual'); report('v:2', 'child'); report('g_z', 'harm'); report('g_y', 'child', NOW, 'pg_gonegonegone'); expect(await ok(NOW + 9 * TIME_MS)).toBe(true);
    report('g_b', 'copyright'); expect(await ok(NOW)).toBe(true); expect(await ok(NOW + TIME_MS - SOON_MS)).toBe(false);
    w.raw.exec(`INSERT INTO page_decisions (page_id, at, decision, reason, by) VALUES ('${PG}', ${NOW + 1}, 'keep', 'kept', 'a')`); expect(await ok(NOW + 9 * TIME_MS)).toBe(true);
    report('g_c', 'child', NOW + 2); expect(await ok(NOW + 3)).toBe(false);
  });
});
