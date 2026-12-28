import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keepTiffin } from '../src/keep/keeper.js';
import { ANSWER_MS, maintainDue, maintainers } from '../src/page/maintainer.js';
import worker, { type Env } from '../src/worker.js';
import { floorPage } from './floor.js';
import { seat, twinWorld, type At, type TwinWorld } from './twin-world.js';
import { pressKeep } from './press-keep.js';

/*
 * Owner 2026-12-22: a page is kept alive in place. Its pipe moves its data with no model; its owner's own agent changes the
 * page itself, woken when its source moved, on a schedule or by hand. tiffin holds what that may cost: one open wake a page,
 * a rest after a rewrite, so many a day, a day to answer, and after three unanswered it is left alone.
 */
const A = 'https://api.example/a', HOUR = 3600_000;
const keep = { url: A, gives: ['the price'], pick: ['price'], into: { 'now.price': 'price' } };
const data = { now: { price: 0 } };
let price = 1, asked = 0;
beforeEach(() => { price = 1; asked = 0; vi.useFakeTimers({ toFake: ['Date'], now: Date.UTC(2026, 11, 22, 1) }); vi.stubGlobal('fetch', async (u: string | Request) => { const url = String(typeof u === 'string' ? u : u.url); if (!url.startsWith('https://api.example/')) return new Response('', { status: 404 }); asked++; return Response.json({ price }); }); });
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
/** Signed in for longer than a test's days. */
const world = async (): Promise<TwinWorld> => { const w = await twinWorld(); for (const t of ['sessions', 'app_tokens']) w.raw.prepare(`UPDATE ${t} SET expires_at = expires_at * 2`).run(); return w; };
const wait = (ms: number) => vi.setSystemTime(Date.now() + ms);

type Policy = { mode: string | null; trigger: string; state: string; rewrites_day: number; fail_streak: number; last_error: string | null; last_rewrite_at: number | null; last_rewrite_by: string | null; next_at: number | null; keep: unknown; latest_change: { via: string } | null; error?: string; why?: string; retry_after_s?: number; id?: number };
const set = async (w: TwinWorld, id: string, body?: object, at: At = 'staging', what = '', method = body ? 'POST' : 'GET', person = 'p1'): Promise<[number, Policy]> => { const r = await w.go(at, `/api/pages/${id}/maintainer${what}`, method, body, person); return [r.status, await r.json() as Policy]; };
const wakeUp = (w: TwinWorld, id: string, at: At = 'staging') => set(w, id, {}, at, '/trigger');
const bearer = (at: At, person: string) => ({ authorization: 'Bearer ' + `tok-${at}-${person}`.padEnd(32, '0') });
type Wake = { id: number; page_id: string; reason: string; detail: unknown; page: { id: string; version: number; place: string }; brief: string } | null;
const next = async (w: TwinWorld, at: At = 'staging', headers: Record<string, string> = bearer(at, 'p1')): Promise<Wake> => ((await (await w.send(at, '/api/maintainer/next', { headers })).json()) as { trigger: Wake }).trigger;
const ack = async (w: TwinWorld, id: number, body: object, at: At = 'staging', headers: Record<string, string> = bearer(at, 'p1')): Promise<[number, unknown]> => { const r = await w.send(at, `/api/maintainer/triggers/${id}/ack`, { method: 'POST', headers, body: JSON.stringify(body) }); return [r.status, await r.json()]; };
const wakes = (w: TwinWorld) => w.raw.prepare('SELECT page_id, reason, state FROM page_maintainer_triggers ORDER BY id').all();
const tick = (w: TwinWorld, tiffin: string) => keepTiffin({ ...w.envOf('staging'), DB: w.db, R2: w.store.r2 }, { id: tiffin, person: 'p1' }, {}, fetch, Date.now());
const update = (w: TwinWorld, id: string, at: At = 'staging') => w.tool(at, 'update_page', { id, html: floorPage('<p>two</p>'), change_description: 'Redrawn' });

describe('a page kept by its pipe and its owner\'s agent', () => {
  it('is woken on the read that moved its data, handed to one asker, and the update is its answer', async () => {
    const w = await world(), p = await w.page('staging', 'Brent', 'Brent', { data, keep });
    expect((await set(w, p.id))[1]).toMatchObject({ mode: 'keep', keep: { url: A }, latest_change: { via: 'pipe' } });
    // Said of no trigger, its pipe's source is what wakes it.
    expect(await set(w, p.id, { mode: 'both' })).toMatchObject([200, { mode: 'both', trigger: 'source_changed', state: 'active', rewrites_day: 0 }]);
    expect(await next(w)).toBeNull();
    price = 2; asked = 0;
    expect(await tick(w, p.tiffin)).toMatchObject({ outcome: 'kept', piped: 1 });
    expect(asked).toBe(1);
    expect(wakes(w)).toEqual([{ page_id: p.id, reason: 'source_changed', state: 'pending' }]);
    // Its source moves again while the wake waits: one wake.
    price = 3; await tick(w, p.tiffin);
    expect(wakes(w)).toHaveLength(1);
    const got = (await next(w))!;
    expect(got).toMatchObject({ page_id: p.id, reason: 'source_changed', detail: { url: A, gives: ['the price'], keys: ['now'] }, page: { id: p.id, title: 'Brent', tr: p.tiffin, version: 1, place: '' }, brief: expect.stringContaining('update_page the same id') });
    expect(w.raw.prepare('SELECT state, tries, delivered_to FROM page_maintainer_triggers').get()).toEqual({ state: 'delivered', tries: 1, delivered_to: 'app:Claude' });
    expect(await next(w)).toBeNull();
    expect((await update(w, p.id)).error).toBe(false);
    expect(wakes(w)).toMatchObject([{ state: 'done' }]);
    expect((await set(w, p.id))[1]).toMatchObject({ rewrites_day: 1, last_rewrite_at: Date.now(), last_rewrite_by: 'app:Claude', latest_change: { via: 'update' } });
    // The ack that follows is no second rewrite, and a different word is refused.
    expect(await ack(w, got.id, { state: 'done' })).toEqual([200, { ok: true }]);
    expect(await ack(w, got.id, { state: 'skipped' })).toEqual([409, { error: 'BAD_STATE', state: 'done' }]);
    expect((await set(w, p.id))[1].rewrites_day).toBe(1);
    // Nothing moved: nobody is woken.
    wait(7 * HOUR); await tick(w, p.tiffin);
    expect(wakes(w)).toHaveLength(1);
  });

  it('rests after a rewrite and stops at the day\'s count, by hand too, until midnight UTC', async () => {
    const w = await world(), p = await w.page('staging', 'Brent', 'Brent', { data, keep });
    await set(w, p.id, { mode: 'both', cooldown_s: 600, max_daily: 2 });
    const [status, first] = await wakeUp(w, p.id);
    expect([status, first]).toEqual([202, { triggered: true, id: first.id }]);
    // Asked again while it waits, it is the same wake.
    expect((await wakeUp(w, p.id))).toEqual([202, { triggered: true, id: first.id }]);
    await update(w, p.id);
    expect(await wakeUp(w, p.id)).toEqual([429, { error: 'COOLDOWN', retry_after_s: 600 }]);
    price = 9; await tick(w, p.tiffin);
    expect(wakes(w)).toHaveLength(1);
    wait(601_000);
    expect((await wakeUp(w, p.id))[0]).toBe(202);
    expect(await ack(w, (await next(w))!.id, { state: 'done', note: 'By hand' })).toEqual([200, { ok: true }]);
    wait(601_000);
    expect(await wakeUp(w, p.id)).toEqual([429, { error: 'DAILY_CAP', retry_after_s: 23 * 3600 - 1202 }]);
    wait(23 * HOUR);
    expect((await wakeUp(w, p.id))[0]).toBe(202);
    // Passed over, it is no rewrite.
    await ack(w, (await next(w))!.id, { state: 'skipped' });
    expect((await set(w, p.id))[1].rewrites_day).toBe(0);
    expect(w.raw.prepare("SELECT action, target, actor FROM audit_log WHERE action LIKE 'maintainer.%' ORDER BY id").all()).toEqual(['set', 'trigger', 'trigger', 'trigger'].map((a) => ({ action: 'maintainer.' + a, target: p.id, actor: 'p1' })));
  });

  it('two updates at once count once', async () => {
    const w = await world(), p = await w.page('staging', 'Brent', 'Brent', { data, keep });
    await set(w, p.id, { mode: 'both' }); await wakeUp(w, p.id);
    const id = (await next(w))!.id;
    await Promise.all([ack(w, id, { state: 'done' }), ack(w, id, { state: 'done' }), update(w, p.id)]);
    expect((await set(w, p.id))[1].rewrites_day).toBe(1);
  });

  it('nobody answering for a day, three times, leaves it alone until its owner says to go on', async () => {
    const w = await world(), p = await w.page('staging', 'Brent', 'Brent', { data });
    await set(w, p.id, { mode: 'agent', trigger: 'schedule', every_s: 86_400 });
    for (let i = 0; i < 4; i++) { wait(ANSWER_MS + 1); await maintainDue({ DB: w.db }); if (i === 0) expect(await next(w)).toMatchObject({ reason: 'schedule' }); }
    expect((await set(w, p.id))[1]).toMatchObject({ state: 'breaker', fail_streak: 3, last_error: 'NO_ANSWER' });
    expect(wakes(w)).toMatchObject([{ state: 'expired' }, { state: 'expired' }, { state: 'expired' }]);
    expect(await wakeUp(w, p.id)).toMatchObject([409, { error: 'BREAKER' }]);
    wait(ANSWER_MS * 2); expect(await maintainDue({ DB: w.db })).toEqual({ woken: [], expired: 0, broken: [] });
    expect(await set(w, p.id, { state: 'active' })).toMatchObject([200, { mode: 'agent', trigger: 'schedule', state: 'active', fail_streak: 0, last_error: null }]);
    expect((await wakeUp(w, p.id))[0]).toBe(202);
  });

  it('a wake whose asker died is handed out again after an hour, three times at most', async () => {
    const w = await world(), p = await w.page('staging', 'Brent', 'Brent', { data });
    await set(w, p.id, { mode: 'agent' }); await wakeUp(w, p.id);
    const ids: (number | undefined)[] = [];
    for (let i = 0; i < 4; i++) { ids.push((await next(w))?.id); expect(await next(w)).toBeNull(); wait(HOUR); }
    expect(ids).toEqual([ids[0], ids[0], ids[0], undefined]);
  });
});

describe('the clock', () => {
  it('wakes what is due by its schedule, ten a tick, and counts the next time from now', async () => {
    const w = await world(), ids: string[] = [], one = await w.page('staging', 'A', 'A', { data });
    for (let i = 0; i < 12; i++) { const id = 'pg_' + String(i).padStart(16, 'a'); ids.push(id); w.raw.prepare("INSERT INTO pages (id, track_id, made_by, title, color, made_at, updated_at) VALUES (?, ?, 'p1', 'T', '#000000', 0, 0)").run(id, one.tiffin); await set(w, id, { mode: 'agent', trigger: 'schedule', every_s: 1800 }); }
    expect((await set(w, ids[0]!))[1].next_at).toBe(Date.now() + 1800_000);
    expect((await maintainDue({ DB: w.db }))!.woken).toHaveLength(0);
    wait(1800_000);
    expect((await maintainDue({ DB: w.db }))!.woken).toHaveLength(10);
    expect((await maintainDue({ DB: w.db }))!.woken).toHaveLength(2);
    expect((await maintainDue({ DB: w.db }))!.woken).toHaveLength(0);
    // Still waiting a turn later: no second wake, and its next turn is still set.
    wait(1800_000); expect((await maintainDue({ DB: w.db }))!.woken).toHaveLength(0);
    expect((await set(w, ids[0]!))[1].next_at).toBe(Date.now() + 1800_000);
  });
  it('is one Worker\'s: staging\'s tick keeps Hermes\'s pages too, and Hermes never runs it', async () => {
    const w = await world(), p = await w.page('hermes', 'H', 'H', { data });
    await set(w, p.id, { mode: 'agent', trigger: 'schedule', every_s: 1800 }, 'hermes'); wait(1800_000);
    expect(await maintainDue({ DB: w.db, PLACE: 'hermes' })).toBeNull();
    const jobs: Promise<unknown>[] = [];
    await worker.scheduled!({} as ScheduledController, { ...w.envOf('staging'), CSIDE: undefined } as Env, { waitUntil: (j: Promise<unknown>) => { jobs.push(j.catch(() => undefined)); } } as unknown as ExecutionContext);
    await Promise.all(jobs);
    expect(w.raw.prepare('SELECT page_id, place FROM page_maintainer_triggers').all()).toEqual([{ page_id: p.id, place: 'hermes' }]);
    expect(await next(w, 'staging')).toBeNull();
    expect(await next(w, 'hermes')).toMatchObject({ page_id: p.id });
  });
  it('says a page meant to move by a pipe has none left', async () => {
    const w = await world(), p = await w.page('staging', 'Brent', 'Brent', { data, keep });
    await maintainDue({ DB: w.db }); expect((await set(w, p.id))[1].last_error).toBeNull();
    await set(w, p.id, { mode: 'both' });
    await w.tool('staging', 'update_page', { id: p.id, html: floorPage('<p>x</p>'), change_description: 'x', keep: { off: true } }); await pressKeep(w.envOf('staging'), p.id);
    await maintainDue({ DB: w.db });
    expect((await set(w, p.id))[1]).toMatchObject({ mode: 'both', keep: null, last_error: 'NO_PIPE' });
    await w.tool('staging', 'update_page', { id: p.id, html: floorPage('<p>y</p>'), change_description: 'y', keep }); await pressKeep(w.envOf('staging'), p.id);
    expect((await set(w, p.id))[1]).toMatchObject({ keep: { url: A }, last_error: null });
  });
});

describe('setting how a page is kept', () => {
  it('refuses what cannot be, and changes nothing', async () => {
    const w = await world(), p = await w.page('staging', 'Brent', 'Brent', { data });
    expect((await set(w, p.id))[1]).toMatchObject({ page_id: p.id, mode: null, keep: null });
    const bad: [object, string][] = [[{}, 'BAD_MODE'], [{ mode: 'x' }, 'BAD_MODE'], [{ mode: 'agent', trigger: 'x' }, 'BAD_TRIGGER'], [{ mode: 'agent', every_s: 1799 }, 'BAD_EVERY'], [{ mode: 'agent', every_s: 1800.5 }, 'BAD_EVERY'], [{ mode: 'agent', cooldown_s: 299 }, 'BAD_EVERY'], [{ mode: 'agent', max_daily: 49 }, 'BAD_EVERY'],
      [{ mode: 'agent', trigger: 'source_changed' }, 'NO_SOURCE'], [{ mode: 'keep' }, 'NO_PIPE'], [{ mode: 'both' }, 'NO_PIPE'], [{ mode: 'both', keep: { ...keep, url: 'http://api.example' } }, 'BAD_KEEP'], [{ mode: 'both', keep, every_s: 1 }, 'BAD_EVERY'], [{ mode: 'agent', state: 'breaker' }, 'BAD_STATE']];
    for (const [body, error] of bad) expect([body, await set(w, p.id, body)]).toMatchObject([body, [400, { error }]]);
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM page_maintainers').get()).toEqual({ n: 0 });
    expect(w.raw.prepare('SELECT upkeep FROM tracks').get()).toEqual({ upkeep: null });
  });
  it('takes its pipe with it, pauses it with its pipe kept, and lands what was missed when it goes on', async () => {
    const w = await world(), p = await w.page('staging', 'Brent', 'Brent', { data });
    const now = () => JSON.parse(w.store.text(`pages/${p.id}/data.json`)) as unknown;
    expect(await set(w, p.id, { mode: 'both', keep })).toMatchObject([200, { mode: 'both', trigger: 'source_changed', keep: { url: A } }]);
    expect(now()).toEqual({ now: { price: 1 } });
    await wakeUp(w, p.id);
    expect(await set(w, p.id, { mode: 'paused' })).toMatchObject([200, { mode: 'paused', keep: { url: A } }]);
    expect(wakes(w)).toMatchObject([{ state: 'skipped' }]);
    price = 5; await tick(w, p.tiffin);
    expect([now(), wakes(w).length]).toEqual([{ now: { price: 1 } }, 1]);
    await set(w, p.id, { mode: 'both' });
    expect(now()).toEqual({ now: { price: 5 } });
    expect(await set(w, p.id, { mode: 'keep', keep: { off: true } })).toMatchObject([400, { error: 'NO_PIPE' }]);
    await set(w, p.id, { mode: 'keep' });
    expect(await set(w, p.id, { keep: { off: true } })).toMatchObject([200, { mode: null, keep: null }]);
  });
  it('is its owner\'s alone, on the page\'s own place, and goes when they take it off', async () => {
    const w = await world(), p = await w.page('staging', 'Brent', 'Brent', { data, keep });
    expect(await set(w, p.id, undefined, 'staging', '', 'GET', '')).toMatchObject([401, { error: 'SIGN_IN' }]);
    for (const what of ['', '/trigger']) expect(await set(w, p.id, { mode: 'paused' }, 'staging', what, 'POST', 'p2')).toMatchObject([403, { error: 'NOT_YOURS' }]);
    expect(await set(w, p.id, { mode: 'paused' }, 'hermes')).toMatchObject([404, { error: 'NOT_FOUND' }]);
    expect((await w.go('staging', `/api/pages/${p.id}/maintainer`, 'POST', { mode: 'paused' }, 'p1', { 'x-tiffin': '' })).status).toBe(403);
    expect(await wakeUp(w, p.id)).toMatchObject([400, { error: 'BAD_MODE' }]);
    await set(w, p.id, { mode: 'both' }); await wakeUp(w, p.id);
    expect((await set(w, p.id, undefined, 'staging', '', 'DELETE'))).toEqual([200, { ok: true }]);
    expect(wakes(w)).toMatchObject([{ state: 'skipped' }]);
    // Its pipe is let go of by keep alone.
    expect((await set(w, p.id))[1]).toMatchObject({ mode: null, keep: { url: A } });
    expect((await set(w, p.id, undefined, 'staging', '', 'DELETE'))[0]).toBe(404);
  });
});

describe('who may ask for the next', () => {
  it('the owner\'s own agent alone, that may change pages, with a token of this host', async () => {
    const w = await world(), p = await w.page('staging', 'Brent', 'Brent', { data });
    await set(w, p.id, { mode: 'agent' }); const id = (await wakeUp(w, p.id))[1].id!;
    for (const headers of [{}, bearer('hermes', 'p1'), { authorization: 'Bearer ' + seat('p1') }]) expect((await w.send('staging', '/api/maintainer/next', { headers })).status).toBe(401);
    expect(await next(w, 'staging', bearer('staging', 'p2'))).toBeNull();
    for (const [at, person] of [['staging', 'p2'], ['hermes', 'p1']] as const) expect(await ack(w, id, { state: 'done' }, at, bearer(at, person))).toEqual([404, { error: 'NOT_FOUND' }]);
    expect(await ack(w, id, { state: 'expired' })).toMatchObject([400, { error: 'BAD_STATE' }]);
    w.raw.prepare("UPDATE app_tokens SET scope = 'pages:read'").run();
    expect((await w.send('staging', '/api/maintainer/next', { headers: bearer('staging', 'p1') })).status).toBe(403);
    expect(wakes(w)).toMatchObject([{ state: 'pending' }]);
    // A page in the Trash wakes nobody.
    w.raw.prepare('UPDATE app_tokens SET scope = NULL').run(); w.raw.prepare('UPDATE pages SET deleted_at = 1').run();
    expect(await next(w)).toBeNull();
  });
  it('waits for one as long as it asked, 25 seconds at the most', async () => {
    const w = await world(), p = await w.page('staging', 'Brent', 'Brent', { data });
    await set(w, p.id, { mode: 'agent' });
    const ask = (q: string, sleep: (ms: number) => Promise<void>) => maintainers(new Request('https://staging.tiffin.club/api/maintainer/next' + q, { headers: bearer('staging', 'p1') }), w.envOf('staging') as never, sleep);
    let slept = 0; const still = async (ms: number) => { slept += ms; wait(ms); };
    expect(await (await ask('?wait=900', still))!.json()).toEqual({ trigger: null });
    expect(slept).toBe(24_000);
    const got = await (await ask('?wait=10', async (ms) => { wait(ms); await wakeUp(w, p.id); }))!.json() as { trigger: Wake };
    expect(got.trigger).toMatchObject({ page_id: p.id, reason: 'manual', detail: null });
  });
});

describe('a Hermes', () => {
  const channel = (w: TwinWorld, at: At, id: string, html: string, person = 'p1') => w.send(at, '/api/channel', { method: 'POST', headers: { authorization: 'Bearer ' + seat(person), 'content-type': 'text/html', 'x-page-id': id, 'x-model': 'claude-opus-5-6', 'x-thinking': 'high' }, body: html });
  it('pulls its person\'s wakes with its seat and changes the page in place by X-Page-Id', async () => {
    const w = await world(), p = await w.page('hermes', 'Brent', 'Brent', { data });
    await set(w, p.id, { mode: 'agent' }, 'hermes'); await wakeUp(w, p.id, 'hermes');
    expect(await next(w, 'hermes', { authorization: 'Bearer ' + seat('p2') })).toBeNull();
    expect(await next(w, 'hermes', { authorization: 'Bearer ' + seat('p1') })).toMatchObject({ page_id: p.id, page: { place: 'hermes' } });
    expect(w.raw.prepare('SELECT seat, result FROM hermes_wakes').all()).toEqual([{ seat: 'mac-p1', result: null }]);
    const bad = await channel(w, 'hermes', p.id, floorPage(`<p>${'sk-ant-' + 'api03-' + 'aB3dE5gH7j'.repeat(9)}</p>`));
    expect([bad.status, await bad.json()]).toMatchObject([422, { ok: false, error: 'CHECK_FAILED' }]);
    const r = await channel(w, 'hermes', p.id, floorPage('<p>by Hermes</p>'));
    expect([r.status, await r.json()]).toEqual([201, { ok: true, page: p.id, version: 2 }]);
    expect(w.store.text(`pages/${p.id}/index.html`)).toContain('by Hermes');
    expect(w.raw.prepare('SELECT title FROM pages').all()).toEqual([{ title: 'Brent' }]);
    const change = w.raw.prepare("SELECT id FROM page_changes WHERE via = 'update'").get() as { id: number };
    expect(w.raw.prepare('SELECT result, change_id FROM hermes_wakes').all()).toEqual([{ result: 'done', change_id: change.id }]);
    expect((await set(w, p.id, undefined, 'hermes'))[1]).toMatchObject({ rewrites_day: 1, last_rewrite_by: 'hermes' });
  });
  it('changes no page of staging\'s, of another\'s, or from staging', async () => {
    const w = await world(), s = await w.page('staging', 'S', 'S'), h = await w.page('hermes', 'H', 'H');
    for (const [at, id, person] of [['hermes', s.id, 'p1'], ['staging', s.id, 'p1'], ['staging', h.id, 'p1'], ['hermes', h.id, 'p2'], ['hermes', '', 'p1']] as const) {
      const r = await channel(w, at, id, floorPage('<p>no</p>'), person);
      expect([at, r.status, await r.json()]).toEqual([at, 404, { error: 'NOT_FOUND' }]);
    }
    expect(w.raw.prepare('SELECT MAX(version) AS v FROM page_versions').get()).toEqual({ v: 1 });
  });
});
