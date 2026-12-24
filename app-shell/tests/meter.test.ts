import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { d1 } from './d1.js';
import { BOX_HOLD_S, METER_KEY, meterOf, metered, SHARES, SLEEP_S, useOf } from '../src/make/meter.js';
import { coverMissing, SETTLED_MS } from '../src/page/covers.js';

/* C-Side's box time has a day's cap for the house (issue #546), as speech has HEAR_DAY_SECONDS. */
const T = Date.UTC(2026, 11, 15, 10);

function world(perDay = '100') {
  const { db, raw } = d1();
  let clock = T, calls = 0;
  const box = { fetch: async () => { calls++; clock += 30_000; return Response.json({ outs: [] }); } } as unknown as Fetcher;
  const env = metered({ DB: db, CSIDE: box, CSIDE_DAY_SECONDS: perDay }, () => clock);
  const spent = (d = '2026-12-15') => (raw.prepare('SELECT n FROM spend WHERE key = ? AND day = ?').get(METER_KEY, d) as { n: number } | undefined)?.n ?? 0;
  return { db, raw, env, spent, calls: () => calls, at: (t: number) => { clock = t; } };
}

describe('C-Side box time is counted and capped a day for the house (CSIDE_DAY_SECONDS)', () => {
  it('counts each call: its seconds and the box\'s sleep after it', async () => {
    const w = world('7200');
    await w.env.CSIDE!.fetch('https://cside/load', { method: 'POST' });
    expect(w.spent()).toBe(30 + SLEEP_S);
    await w.env.CSIDE!.fetch('https://cside/load', { method: 'POST' });
    expect(w.spent()).toBe(2 * (30 + SLEEP_S));
  });

  it('a call to the same box inside its sleep is charged no second sleep: only the gap between them (an upload\'s phone, then its other screens)', async () => {
    const w = world('7200');
    const asBox = { method: 'POST', headers: { 'x-box': 'publish-g_1' } };
    await w.env.CSIDE!.fetch('https://cside/load', asBox);
    await w.env.CSIDE!.fetch('https://cside/load', asBox);
    expect(w.spent()).toBe(2 * 30 + SLEEP_S);
    // Past its sleep the box slept and woke: the sleep is charged again.
    w.at(T + 10 * 60_000);
    await w.env.CSIDE!.fetch('https://cside/load', asBox);
    expect(w.spent()).toBe(3 * 30 + 2 * SLEEP_S);
  });

  it('refuses without reaching the box once the day cannot hold one more call, and a new day starts again', async () => {
    // Each call holds BOX_HOLD_S (140 s) before it starts and gives back what it did not use: 40 s a call here.
    const w = world('250');
    await w.env.CSIDE!.fetch('https://cside/load');
    await w.env.CSIDE!.fetch('https://cside/load');
    await w.env.CSIDE!.fetch('https://cside/load');
    expect(w.spent()).toBe(120);
    await expect(w.env.CSIDE!.fetch('https://cside/load')).rejects.toThrow(/C-Side limit: make 120 of 250/);
    expect(w.calls()).toBe(3);
    w.at(T + 24 * 3600_000);
    await w.env.CSIDE!.fetch('https://cside/load');
    expect(w.calls()).toBe(4);
    expect(w.spent('2026-12-16')).toBe(40);
  });

  it('a box that throws is counted too', async () => {
    const { db, raw } = d1();
    let clock = T;
    const env = metered({ DB: db, CSIDE: { fetch: async () => { clock += 90_000; throw new Error('timeout'); } } as unknown as Fetcher, CSIDE_DAY_SECONDS: '1000' }, () => clock);
    await expect(env.CSIDE!.fetch('https://cside/load')).rejects.toThrow('timeout');
    expect((raw.prepare('SELECT n FROM spend WHERE key = ?').get(METER_KEY) as { n: number }).n).toBe(90 + SLEEP_S);
  });

  it('leaves the box as it is where no cap is set', () => {
    const box = { fetch: async () => new Response() } as unknown as Fetcher;
    const { db } = d1();
    expect(metered({ DB: db, CSIDE: box }).CSIDE).toBe(box);
  });

  it('a capped day holds no page against its cover: the tick stops and the page waits (no circuit breaker trips)', async () => {
    const w = world('10');
    w.raw.prepare("INSERT INTO spend (key, day, n) VALUES (?, '2026-12-15', 10)").run(METER_KEY);
    w.raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_1', 'a@x.example', 'A', '', 1)").run();
    w.raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_1', 'g_1', 'tides', 'Tides', 1, 1)").run();
    w.raw.prepare('INSERT INTO pages (id, track_id, made_by, title, cover, made_at, updated_at) VALUES (?, ?, ?, ?, NULL, ?, ?)').run('pg_1', 'tr_1', 'g_1', 'pg_1', T - SETTLED_MS - 1, T - SETTLED_MS - 1);
    const r2 = { get: async () => ({ text: async () => '<html><body>pg_1</body></html>' }), list: async () => ({ objects: [] }) } as unknown as R2Bucket;
    const c = await coverMissing({ ...w.env, R2: r2 }, 12, T);
    expect(c).toMatchObject({ shot: [], failed: [], left: 1 });
    expect(c.down).toMatch(/C-Side limit/);
    expect(w.calls()).toBe(0);
  });

  it('is on every way into the worker, and set on staging and hermes', () => {
    const worker = readFileSync(new URL('../src/worker.ts', import.meta.url), 'utf8');
    // The owner's knobs (src/admin/settings.ts) are laid over the env first, so a C-Side day set on /admin is the one metered.
    expect(worker.match(/env = metered\(await tuned\(env\)\);/g)).toHaveLength(3);
    const toml = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
    expect(toml.match(/CSIDE_DAY_SECONDS = "\d+"/g)).toHaveLength(2);
  });
});

/*
 * The meter's own gaps (owner 12-15, "C side 안전망"; the backend incident survey's R1): a count that failed to be written
 * let the call through and counted nothing; calls at once all read the same seconds left and all went through; and one
 * count for every use, so the covers' clock could spend the day the making needs.
 */
describe('C-Side\'s meter holds when D1 fails, when calls come at once, and per use', () => {
  const head = (box: string): RequestInit => ({ method: 'POST', headers: { 'content-type': 'application/json', 'x-box': box } });
  const row = (raw: ReturnType<typeof d1>['raw'], key: string): number => (raw.prepare("SELECT n FROM spend WHERE key = ? AND day = '2026-12-15'").get(key) as { n: number } | undefined)?.n ?? 0;

  it('a count that cannot be written stops the call: the box is not reached on credit', async () => {
    let calls = 0;
    const broken = { prepare: () => { throw new Error('D1_ERROR: database is unavailable'); } } as unknown as D1Database;
    const env = metered({ DB: broken, CSIDE: { fetch: async () => { calls++; return Response.json({}); } } as unknown as Fetcher, CSIDE_DAY_SECONDS: '7200' }, () => T);
    await expect(env.CSIDE!.fetch('https://cside/load', head('run_1'))).rejects.toThrow(/C-Side meter/);
    expect(calls).toBe(0);
  });

  it('calls at once never take the day past its cap: each holds the longest a call may run before it starts', async () => {
    const { db, raw } = d1();
    let calls = 0, release: () => void = () => undefined;
    const gate = new Promise<void>((r) => { release = r; });
    const box = { fetch: async () => { calls++; await gate; return Response.json({}); } } as unknown as Fetcher;
    const env = metered({ DB: db, CSIDE: box, CSIDE_DAY_SECONDS: String(3 * BOX_HOLD_S) }, () => T);
    const all = Array.from({ length: 10 }, (_, i) => env.CSIDE!.fetch('https://cside/load', head(`run_${i}`)).then(() => 'ok', (e: Error) => e.message));
    await new Promise((r) => setTimeout(r, 10));
    release();
    const out = await Promise.all(all);
    expect(calls).toBe(3);
    expect(out.filter((o) => o === 'ok')).toHaveLength(3);
    expect(row(raw, METER_KEY)).toBeLessThanOrEqual(3 * BOX_HOLD_S);
  });

  it('gives back what a call did not use: the day counts the seconds the box ran and its sleep', async () => {
    const w = world('7200');
    await w.env.CSIDE!.fetch('https://cside/load', head('run_1'));
    expect(w.spent()).toBe(30 + SLEEP_S);
    expect(row(w.raw, 'cside:make')).toBe(30 + SLEEP_S);
  });

  it('counts each use on its own: the covers\' clock stops at its share and the making still runs', async () => {
    const w = world('10000');
    expect(useOf('covers')).toBe('covers');
    expect(useOf('run_ab12')).toBe('make');
    expect(useOf('look-run_ab12')).toBe('make');
    expect(useOf('make-tr_1-1797000000')).toBe('keep');
    expect(useOf('mcp-g_1')).toBe('eyes');
    expect(useOf('hermes-g_1')).toBe('eyes');
    const covers = Math.floor(10000 * SHARES.covers);
    let n = 0;
    while (n < 500) { try { await w.env.CSIDE!.fetch('https://cside/load', head('covers')); n++; } catch { break; } }
    expect(row(w.raw, 'cside:covers')).toBeLessThanOrEqual(covers);
    await expect(w.env.CSIDE!.fetch('https://cside/load', head('covers'))).rejects.toThrow(/C-Side limit: covers/);
    await w.env.CSIDE!.fetch('https://cside/load', head('run_1'));
    expect(row(w.raw, 'cside:make')).toBe(30 + SLEEP_S);
  });

  it('every use but making has a share; the preview draws on the eighth the others leave, with the making, and never on an upload\'s look', () => {
    // The spend rows are shared by staging and Hermes, whose maker draws on the same day: making keeps a floor.
    const others = Object.entries(SHARES).filter(([k]) => k !== 'make' && k !== 'preview').reduce((s, [, v]) => s + v, 0);
    expect(SHARES.make).toBe(1);
    expect(others).toBeLessThanOrEqual(0.88);
    expect(others + SHARES.preview).toBeLessThanOrEqual(1 + 1e-9);
    expect(useOf('preview-g_1')).toBe('preview');
  });

  it('gives an upload\'s look most of the day on staging and Hermes, the covers room for every page in Mine, and the keeping under a tenth', () => {
    const toml = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
    const days = [...toml.matchAll(/CSIDE_DAY_SECONDS = "(\d+)"/g)].map((m) => Number(m[1]));
    for (const day of days) {
      expect(Math.floor(day * SHARES.eyes) / BOX_HOLD_S).toBeGreaterThanOrEqual(75);
      // The covers' clock: at least 3600 s a day, and no more than a fifth of it (owner 12-21).
      expect(day * SHARES.covers).toBeGreaterThanOrEqual(3600);
      expect(SHARES.covers).toBeLessThanOrEqual(0.2);
      expect(SHARES.keep).toBeLessThanOrEqual(0.1);
      // The house's day is what the boxes can really run (cside/src/pool.ts: POOL boxes of BOX_DAY_S), no more and no less.
      expect(day).toBe(3 * 28_800);
      // Making's floor: since the upload pivot tiffin's own maker is one uploader among many.
      expect(day * (1 - SHARES.keep - SHARES.covers - SHARES.eyes)).toBeGreaterThanOrEqual(2000);
    }
  });

  it('says so when it stops a call or cannot count: a line a log alert can match, and the day on /admin', async () => {
    const logged: string[] = [];
    const was = console.error;
    console.error = (s: string) => { logged.push(String(s)); };
    try {
      const w = world('10');
      await expect(w.env.CSIDE!.fetch('https://cside/load', head('run_1'))).rejects.toThrow(/C-Side limit/);
      const broken = { prepare: () => { throw new Error('D1_ERROR'); } } as unknown as D1Database;
      await expect(metered({ DB: broken, CSIDE: { fetch: async () => Response.json({}) } as unknown as Fetcher, CSIDE_DAY_SECONDS: '10' }, () => T).CSIDE!.fetch('https://cside/load', head('run_1'))).rejects.toThrow();
    } finally { console.error = was; }
    expect(logged.map((l) => JSON.parse(l).event)).toEqual(['cside.limit', 'cside.meter_down']);
    const w = world('7200');
    await w.env.CSIDE!.fetch('https://cside/load', head('covers'));
    expect(await meterOf(w.db, 7200, T)).toMatchObject({ day: '2026-12-15', perDay: 7200, used: 30 + SLEEP_S, by: { covers: 30 + SLEEP_S, make: 0 }, limited: [] });
    expect(readFileSync(new URL('../src/admin/routes.ts', import.meta.url), 'utf8')).toMatch(/meterOf\(env\.DB/);
  });

  it('holds a call for the longest the box lets one run (cside/src/pool.ts LOAD_MS) and its sleep', () => {
    const pool = readFileSync(new URL('../../cside/src/pool.ts', import.meta.url), 'utf8');
    expect(BOX_HOLD_S).toBe(Number(pool.match(/LOAD_MS = ([\d_]+)/)![1]!.replace(/_/g, '')) / 1000 + SLEEP_S);
  });
});
