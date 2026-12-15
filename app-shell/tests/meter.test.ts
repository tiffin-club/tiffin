import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { d1 } from './d1.js';
import { METER_KEY, metered, SLEEP_S } from '../src/make/meter.js';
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
    const w = world();
    await w.env.CSIDE!.fetch('https://cside/load', { method: 'POST' });
    expect(w.spent()).toBe(30 + SLEEP_S);
    await w.env.CSIDE!.fetch('https://cside/load', { method: 'POST' });
    expect(w.spent()).toBe(2 * (30 + SLEEP_S));
  });

  it('refuses without reaching the box once the day holds the cap, and a new day starts again', async () => {
    const w = world('100');
    await w.env.CSIDE!.fetch('https://cside/load');
    await w.env.CSIDE!.fetch('https://cside/load');
    expect(w.spent()).toBe(100);
    await expect(w.env.CSIDE!.fetch('https://cside/load')).rejects.toThrow(/C-Side limit: 100 of 100/);
    expect(w.calls()).toBe(2);
    w.at(T + 24 * 3600_000);
    await w.env.CSIDE!.fetch('https://cside/load');
    expect(w.calls()).toBe(3);
    expect(w.spent('2026-12-16')).toBe(50);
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
    expect(worker.match(/env = metered\(env\);/g)).toHaveLength(3);
    const toml = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
    expect(toml.match(/CSIDE_DAY_SECONDS = "\d+"/g)).toHaveLength(2);
  });
});
