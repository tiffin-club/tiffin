import { describe, expect, it, vi } from 'vitest';
import type { Rail, Rails } from '../src/model/ask.js';
import { patchData, publishPage } from '../src/page/bundle.js';
import { align, tiffinFor } from '../src/track/align.js';
import { KEEP, dueTiffins, queueDue, runKeep } from '../src/keep/keeper.js';
import { actsOf, costOf, logActs, metered, openRun, rulesOf, runOf, teller, type Row } from '../src/run/runs.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';

/*
 * Runs for the keeper and what a run keeps (src/run/runs.ts). With the runs queue, a tick hands each tiffin due to it
 * as a keep run, so each keeping has its own invocation; a run writes what each model call cost tiffin; and a page's
 * data keeps every version by its content hash, so what the keeper changed while the person was away is never lost.
 */
const H = 3600_000;

function bucket() {
  const kept = new Map<string, string>();
  return { kept, r2: {
    put: async (k: string, v: unknown) => { kept.set(k, typeof v === 'string' ? v : new TextDecoder().decode(v as Uint8Array)); return {}; },
    get: async (k: string) => (kept.has(k) ? { text: async () => kept.get(k)! } : null),
  } as unknown as R2Bucket };
}

async function world() {
  const shared = d1(), { r2, kept } = bucket(), queued: { run: string }[] = [];
  shared.raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
  const env = { DB: shared.db, R2: r2, APP_ORIGIN: 'https://staging.tiffin.club', RUNS: { send: async (m: { run: string }) => { queued.push(m); } } as unknown as Queue<{ run: string }> };
  const t = (await tiffinFor(shared.db, 'p1', { subject: 'FC Seoul' }, '')) as { id: string };
  const [page] = await publishPage(env, 'p1', { tiffin: t.id, title: 'Match hub', html: floorPage('hub'), data: { last: 'Seoul 1–0 Jeonbuk' } }, async () => new Response('no', { status: 404 }), 'app:Claude');
  await align(shared.db, 'p1', { tiffin: t.id, upkeep: { grows: 'one', watch: ['results'], note: 'Keep the hub.', sources: ['https://club.example/fixtures'] } }, '');
  shared.raw.prepare('UPDATE tracks SET kept_at = ? WHERE id = ?').run(Date.now() - 25 * H, t.id);
  return { env, raw: shared.raw, kept, queued, tiffin: t.id, page: (page as { id: string }).id };
}

describe('the keeper’s runs', () => {
  it('a tick hands each tiffin due to the queue as a keep run, once, and not one still waiting after a failure', async () => {
    const w = await world();
    const sent = await queueDue(w.env);
    expect(w.queued).toEqual(sent.map((run) => ({ run, kind: 'keep' })));
    expect(w.raw.prepare('SELECT kind, lock, track_id, state, rules FROM runs').all()).toEqual([{ kind: 'keep', lock: 'keep:' + w.tiffin, track_id: w.tiffin, state: 'making', rules: await rulesOf(KEEP) }]);
    expect(await queueDue(w.env)).toEqual([]);
    const held = await world();
    held.raw.prepare("INSERT INTO held (key, value, expires_at) VALUES (?, '1', ?)").run('keep:' + held.tiffin, Date.now() + H);
    expect(await queueDue(held.env)).toEqual([]);
  });

  it('a keep run keeps its tiffin on rails whose every call is written to its cost', async () => {
    const w = await world();
    const [id] = await queueDue(w.env);
    const answer = JSON.stringify({ pages: [{ id: w.page, data: { last: 'Seoul 2–1 Ulsan' } }], add: null, ask: null });
    const house: Rail = { chat: async () => ({ text: answer, model: 'claude-opus-5-5', tokens: { in: 1000, out: 200 }, firstMs: 640 }) };
    const k = await runKeep({ ...w.env, ANTHROPIC_API_KEY: undefined }, (await runOf(w.env.DB, id!))!, async () => new Response('<p>Sat: Seoul 2–1 Ulsan</p>', { headers: { 'content-type': 'text/html' } }));
    // No rail on this deployment: the keeping failed and the run says so.
    expect(k?.outcome).toBe('failed');
    expect(w.raw.prepare('SELECT state FROM runs').get()).toEqual({ state: 'failed' });

    const again = await world();
    const run = (await openRun(again.env.DB, { person: 'p1', kind: 'keep', lock: 'keep:' + again.tiffin, track: again.tiffin, asked: {}, rules: 'x', place: '' })).row;
    const rails: Rails = metered(again.env.DB, run.id, { house });
    const got = await rails.house!.chat({ tier: 'top', system: '', user: '', maxTokens: 1 });
    expect(got.text).toBe(answer);
    expect(again.raw.prepare('SELECT rail, tokens_in, tokens_out, cost_micros FROM run_cost').all()).toEqual([{ rail: 'house', tokens_in: 1000, tokens_out: 200, cost_micros: 8000 }]);
    // Its speed is on the ledger beside its cost: how long the call took, and how long to its first word.
    const speed = again.raw.prepare('SELECT ms, first_ms FROM run_cost').get() as { ms: number; first_ms: number };
    expect(speed.first_ms).toBe(640);
    expect(speed.ms).toBeGreaterThanOrEqual(0);
  });

  it('a turn on the person’s own plan costs tiffin nothing', () => {
    expect(costOf('plan', { text: 'x', tokens: { in: 1_000_000, out: 1_000_000 }, searches: 4 })).toBe(0);
    expect(costOf('house', { text: 'x', tokens: { in: 1_000_000, out: 0 } })).toBe(4_000_000);
    // Read from the prompt cache at a twentieth of input; written to it at 1.25 times.
    expect(costOf('house', { text: 'x', tokens: { in: 0, out: 0, cacheRead: 1_000_000, cacheWrite: 1_000_000 } })).toBe(200_000 + 5_000_000);
  });
});

describe('a page’s data keeps every version', () => {
  it('by its content hash, from the first publish to each change, and who changed it', async () => {
    const w = await world();
    await patchData(w.env, 'p1', w.page, { last: 'Seoul 2–1 Ulsan' }, 'tiffin');
    const revs = w.raw.prepare('SELECT sha, by FROM page_revisions WHERE page_id = ? ORDER BY id').all(w.page) as { sha: string; by: string }[];
    expect(revs.map((r) => r.by)).toEqual(['app:Claude', 'tiffin']);
    expect(JSON.parse(w.kept.get(`pages/${w.page}/data/${revs[0]!.sha}.json`)!)).toEqual({ last: 'Seoul 1–0 Jeonbuk' });
    expect(JSON.parse(w.kept.get(`pages/${w.page}/data/${revs[1]!.sha}.json`)!)).toEqual({ last: 'Seoul 2–1 Ulsan' });
    expect(JSON.parse(w.kept.get(`pages/${w.page}/data.json`)!)).toEqual({ last: 'Seoul 2–1 Ulsan' });
  });
});

export type { Row };

describe('a run says where its time goes', () => {
  it('stamps each step it tells and remembers when each kind was first told, even past the steps kept', async () => {
    const w = await world();
    const { row } = await openRun(w.env.DB, { person: 'p1', kind: 'make', lock: 'make:p1', asked: {}, rules: 'r', place: '' });
    const t = teller(w.env.DB, row.id);
    t.tell({ step: 'read', title: 'a', url: 'https://a.example/' });
    for (let i = 0; i < 20; i++) t.tell({ step: 'write', chars: i * 2000 });
    await t.flush();
    const steps = JSON.parse((w.raw.prepare('SELECT steps FROM runs WHERE id = ?').get(row.id) as { steps: string }).steps) as { at?: number }[];
    expect(steps.every((x) => typeof x.at === 'number')).toBe(true);
    // The first read was pushed out of the twelve kept steps, but its mark stays.
    expect(Object.keys(t.marks()).sort()).toEqual(['read', 'write']);
    expect(t.marks().write!).toBeGreaterThanOrEqual(t.marks().read!);
  });

  it('writes the last step it was told even when nothing is told after it', async () => {
    // Staging 2026-12-10: a step told within WRITE_MS of the last write waited for the next tell, so the row said
    // "Writing" through minutes of silence after it.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    try {
      const w = await world();
      const { row } = await openRun(w.env.DB, { person: 'p1', kind: 'make', lock: 'make:p1', asked: {}, rules: 'r', place: '' });
      const t = teller(w.env.DB, row.id);
      t.tell({ step: 'write', chars: 2000 });
      await vi.advanceTimersByTimeAsync(100);
      t.tell({ step: 'stage', stage: 'look', round: 1, of: 3 });
      await vi.advanceTimersByTimeAsync(2000);
      const steps = JSON.parse((w.raw.prepare('SELECT steps FROM runs WHERE id = ?').get(row.id) as { steps: string }).steps) as { step: string }[];
      expect(steps.at(-1)).toMatchObject({ step: 'stage', stage: 'look', round: 1, of: 3 });
    } finally { vi.useRealTimers(); }
  });

  it('keeps the first items of a make and the stage it is in, however long the write: a write takes the place of the one before it', async () => {
    const w = await world();
    const { row } = await openRun(w.env.DB, { person: 'p1', kind: 'make', lock: 'make:p1', asked: {}, rules: 'r', place: '' });
    const t = teller(w.env.DB, row.id);
    t.tell({ step: 'item', title: 'HBM4 orders double', url: 'https://a.example/1' });
    t.tell({ step: 'pictures', n: 0 });
    for (let i = 0; i < 20; i++) t.tell({ step: 'read', title: 'r' + i, url: 'https://a.example/' + i });
    t.tell({ step: 'stage', stage: 'build' });
    for (let i = 1; i <= 40; i++) t.tell({ step: 'write', chars: i * 2000 });
    await t.flush();
    const steps = JSON.parse((w.raw.prepare('SELECT steps FROM runs WHERE id = ?').get(row.id) as { steps: string }).steps) as { step: string; chars?: number }[];
    expect(steps.filter((x) => x.step === 'item')).toHaveLength(1);
    // Whether the page had pictures to show stays on the run, even none (staging 12-11: it was pushed out, and why a page
    // had no photograph could not be told).
    expect(steps.filter((x) => x.step === 'pictures')).toMatchObject([{ n: 0 }]);
    expect(steps.slice(-2)).toMatchObject([{ step: 'stage', stage: 'build' }, { step: 'write', chars: 80_000 }]);
    expect(steps.filter((x) => x.step === 'write')).toHaveLength(1);
  });
});

describe('the keeper’s audit: what it changed while the person was away', () => {
  it('a keeping tells each change it made, and the run keeps them in order', async () => {
    const w = await world();
    const { keepDue } = await import('../src/keep/keeper.js');
    const answer = JSON.stringify({ pages: [{ id: w.page, data: { last: 'Seoul 2–1 Ulsan' } }, { id: 'pg_not_ours', data: {} }], add: null, ask: 'Derbies too?' });
    const get = async () => new Response('<p>Sat: Seoul 2–1 Ulsan</p>', { headers: { 'content-type': 'text/html' } });
    const [k] = await keepDue(w.env, Date.now(), { rails: () => ({ house: { chat: async () => ({ text: answer }) } }), get });
    expect(k!.acts).toEqual([{ what: 'patch', page: w.page }, { what: 'ask' }]);

    const run = (await openRun(w.env.DB, { person: 'p1', kind: 'keep', lock: 'keep:' + w.tiffin, track: w.tiffin, asked: {}, rules: 'x', place: '' })).row;
    await logActs(w.env.DB, run.id, k!.acts!);
    expect(await actsOf(w.env.DB, run.id)).toEqual([{ what: 'patch', page: w.page, code: '' }, { what: 'ask', page: null, code: '' }]);
  });

  it('a change the checks refused is told too, with why', async () => {
    const w = await world();
    const { keepDue } = await import('../src/keep/keeper.js');
    // The page's data had a shape; an answer of another shape is refused (CHECK_FAILED), twice.
    const answer = JSON.stringify({ pages: [{ id: w.page, data: 'not the shape' }], add: null, ask: null });
    const [k] = await keepDue(w.env, Date.now(), { rails: () => ({ house: { chat: async () => ({ text: answer }) } }), get: async () => new Response('<p>x</p>', { headers: { 'content-type': 'text/html' } }) });
    expect(k!.acts).toEqual([{ what: 'refused', page: w.page, code: 'CHECK_FAILED' }]);
  });
});

describe('the keeper’s breaker: a tiffin whose keepings keep failing is left alone', () => {
  const runs = (w: Awaited<ReturnType<typeof world>>, states: string[], endedAt: number) => states.forEach((state, i) =>
    w.raw.prepare("INSERT INTO runs (id, person_id, kind, lock, track_id, state, rules, started_at, ended_at) VALUES (?, 'p1', 'keep', ?, ?, ?, 'x', ?, ?)")
      .run('run_' + i, 'keep:' + w.tiffin + ':' + i, w.tiffin, state, endedAt - (states.length - i) * 1000, endedAt));

  it('after three failed keepings in a row it is not due, until a day has passed', async () => {
    const w = await world(), now = Date.now();
    runs(w, ['failed', 'failed', 'failed'], now - H);
    expect(await dueTiffins(w.env.DB, now)).toEqual([]);
    expect(await queueDue(w.env, now)).toEqual([]);
    expect(await dueTiffins(w.env.DB, now + 24 * H)).toEqual([{ id: w.tiffin, person: 'p1', place: '' }]);
  });

  it('a keeping that worked in between, or only two failures, does not trip it', async () => {
    const a = await world(), b = await world(), now = Date.now();
    runs(a, ['failed', 'made', 'failed', 'failed'], now - H);
    runs(b, ['failed', 'failed'], now - H);
    expect(await dueTiffins(a.env.DB, now)).toHaveLength(1);
    expect(await dueTiffins(b.env.DB, now)).toHaveLength(1);
  });
});
