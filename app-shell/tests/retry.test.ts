import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from '../src/worker.js';
import { backoff, MAX_RETRIES } from '../src/run/retry.js';
import { LEASE_MS, once } from '../src/run/lease.js';
import { STALE_MS } from '../src/run/runs.js';
import { d1 } from './d1.js';

/*
 * The runs queue and the tick do not loop and do not lose work (docs/ERD.md, wrangler.toml): a run whose work throws
 * is tried again a bounded number of times, later each time, and then kept in a dead-letter queue with its row closed;
 * a run that had begun is not made twice; and a tick's job still running is not started beside itself.
 */
type Sent = { acked: number; retried: Array<{ delaySeconds?: number } | undefined> };
const message = (run: string, attempts: number, s: Sent) => ({ body: { run, kind: 'make' }, attempts, ack() { s.acked++; }, retry(o?: { delaySeconds?: number }) { s.retried.push(o); } });

/** D1 whose read of one run throws, as when D1 is down for that moment; writes still go through. */
function flaky(): ReturnType<typeof d1> {
  const w = d1(), prepare = w.db.prepare.bind(w.db);
  (w.db as unknown as { prepare: (q: string) => unknown }).prepare = (q: string) => {
    if (q === 'SELECT * FROM runs WHERE id = ?') return { bind: () => ({ first: async () => { throw new Error('D1_ERROR: overloaded'); } }) };
    return prepare(q);
  };
  return w;
}
const open = (w: ReturnType<typeof d1>, id: string, steps = '[]'): void => {
  w.raw.prepare("INSERT OR IGNORE INTO people (id, email, created_at) VALUES ('p1', 'p1@example.com', 0)").run();
  w.raw.prepare("INSERT INTO runs (id, person_id, kind, lock, asked, rules, state, steps, started_at) VALUES (?, 'p1', 'make', 'make:p1', '{}', 'x', 'making', ?, ?)").run(id, steps, Date.now());
};
const state = (w: ReturnType<typeof d1>, id: string) => w.raw.prepare('SELECT state, code FROM runs WHERE id = ?').get(id);

afterEach(() => { vi.restoreAllMocks(); });

describe('a run whose work throws', () => {
  it('is tried again later each time, then goes to the dead-letter queue with its run closed as failed', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const w = flaky();
    open(w, 'run_x');
    const s: Sent = { acked: 0, retried: [] };
    for (let a = 1; a <= MAX_RETRIES + 1; a++) await worker.queue({ messages: [message('run_x', a, s)] } as never, { DB: w.db } as never);
    expect(s.acked).toBe(0);
    expect(s.retried).toEqual([{ delaySeconds: 30 }, { delaySeconds: 120 }, { delaySeconds: 480 }, undefined]);
    expect(state(w, 'run_x')).toEqual({ state: 'failed', code: 'RETRIES' });
  });
  it('waits in all less than a run may stay open, so a retried run is still open when it comes back', () => {
    let total = 0;
    for (let a = 1; a <= MAX_RETRIES; a++) total += backoff(a);
    expect(total * 1000).toBeLessThan(STALE_MS);
  });
  it('is closed, not made again, when it comes back after it had begun', async () => {
    const w = d1();
    open(w, 'run_b', JSON.stringify([{ step: 'stage', stage: 'build' }]));
    const s: Sent = { acked: 0, retried: [] };
    await worker.queue({ messages: [message('run_b', 2, s)] } as never, { DB: w.db } as never);
    expect(s).toEqual({ acked: 1, retried: [] });
    expect(state(w, 'run_b')).toEqual({ state: 'failed', code: 'RETRIED' });
  });
  it('is acked once when its work goes through', async () => {
    const w = d1();
    const s: Sent = { acked: 0, retried: [] };
    await worker.queue({ messages: [message('run_gone', 1, s)] } as never, { DB: w.db } as never);
    expect(s).toEqual({ acked: 1, retried: [] });
  });
  it('is configured the same way on every queue: bounded retries and a dead-letter queue the release makes', () => {
    const toml = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
    const consumers = [...toml.matchAll(/queues\.consumers\]\]\nqueue = "([^"]+)"[\s\S]*?max_retries = (\d+)\ndead_letter_queue = "([^"]+)"/g)];
    expect(consumers.map((c) => c[1])).toEqual(['', '-staging', '-hermes'].flatMap((s) => ['tiffin-runs' + s, 'tiffin-looks' + s, 'tiffin-views' + s, 'tiffin-words' + s]));
    for (const c of consumers) { expect(Number(c[2])).toBe(MAX_RETRIES); expect(c[3]).toBe(c[1] + '-dlq'); }
    const release = readFileSync(new URL('../../.github/workflows/release.yml', import.meta.url), 'utf8');
    expect(release).toContain('for q in "tiffin-runs$Q" "tiffin-runs$Q-dlq" "tiffin-looks$Q" "tiffin-looks$Q-dlq" "tiffin-views$Q" "tiffin-views$Q-dlq" "tiffin-words$Q" "tiffin-words$Q-dlq"');
    expect(release).toContain('for q in tiffin-runs-hermes tiffin-runs-hermes-dlq tiffin-looks-hermes tiffin-looks-hermes-dlq tiffin-views-hermes tiffin-views-hermes-dlq tiffin-words-hermes tiffin-words-hermes-dlq');
    // After each release, the queues are read back from Cloudflare (scripts/queues.mjs).
    expect(release).toContain("node scripts/queues.mjs ${{ env.TARGET == 'staging' && 'tiffin-runs-staging tiffin-runs-hermes tiffin-looks-staging tiffin-looks-hermes tiffin-views-staging tiffin-views-hermes tiffin-words-staging tiffin-words-hermes' || 'tiffin-runs tiffin-looks tiffin-views tiffin-words' }}");
  });
});

describe('a tick\'s job', () => {
  it('runs once when two ticks come together, and again once the first is done', async () => {
    const { db } = d1();
    let runs = 0, let_go: () => void = () => undefined;
    const slow = () => new Promise<number>((r) => { runs++; let_go = () => r(runs); });
    const first = once(db, 'covers', slow, 1000);
    const second = await once(db, 'covers', slow, 1000);
    expect(second).toBeNull();
    let_go();
    expect(await first).toBe(1);
    expect(await once(db, 'covers', async () => 'again', 2000)).toBe('again');
  });
  it('is taken over when the lease of a worker that died has lapsed', async () => {
    const w = d1();
    w.raw.prepare("INSERT INTO held (key, value, expires_at) VALUES ('tick:keep', '\"dead\"', ?)").run(1000 + LEASE_MS);
    expect(await once(w.db, 'keep', async () => 'ran', 2000)).toBeNull();
    expect(await once(w.db, 'keep', async () => 'ran', 1000 + LEASE_MS + 1)).toBe('ran');
    expect(w.raw.prepare('SELECT key FROM held').all()).toEqual([]);
  });
  it('is skipped, not run unguarded, when no lease can be taken', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const down = { prepare: () => ({ bind: () => ({ first: async () => { throw new Error('D1_ERROR'); } }) }) } as unknown as D1Database;
    let ran = false;
    expect(await once(down, 'forks', async () => { ran = true; }, 1000)).toBeNull();
    expect(ran).toBe(false);
  });
  it('is skipped by the worker\'s tick while another tick holds it, and says so', async () => {
    const w = d1(), logs: string[] = [];
    vi.spyOn(console, 'log').mockImplementation((l: string) => { logs.push(l); });
    w.raw.prepare("INSERT INTO held (key, value, expires_at) VALUES ('tick:keep', '\"other\"', ?)").run(Date.now() + LEASE_MS);
    const sent: unknown[] = [], waits: Promise<unknown>[] = [];
    vi.stubGlobal('fetch', async () => new Response('', { status: 503 }));
    try {
      await worker.scheduled({} as ScheduledController, { DB: w.db, ANTHROPIC_API_KEY: 'x', RUNS: { send: async (m: unknown) => { sent.push(m); } }, ASSETS: {} as Fetcher } as never, { waitUntil: (p: Promise<unknown>) => waits.push(p) } as never);
      await Promise.all(waits);
    } finally { vi.unstubAllGlobals(); }
    expect(logs).toContain(JSON.stringify({ event: 'tick.skipped', job: 'keep' }));
    expect(w.raw.prepare("SELECT value FROM held WHERE key = 'tick:keep'").get()).toEqual({ value: '"other"' });
    expect(w.raw.prepare("SELECT key FROM held WHERE key LIKE 'tick:%'").all()).toEqual([{ key: 'tick:keep' }]);
  });
});
