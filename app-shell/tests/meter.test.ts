import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { d1 } from './d1.js';
import { forApp, METER_KEY, metered, SLEEP_S, useOf } from '../src/make/meter.js';

/* C-Side's box time is written down, by day, use and person. It holds back no look (src/make/meter.ts). */
const T = Date.UTC(2026, 11, 15, 10);
const as = (box: string): RequestInit => ({ method: 'POST', headers: { 'content-type': 'application/json', 'x-box': box } });

function world(over: Record<string, unknown> = {}) {
  const { db, raw } = d1();
  let clock = T, calls = 0;
  const box = { fetch: async () => { calls++; clock += 30_000; return Response.json({ outs: [] }); } } as unknown as Fetcher;
  const env = metered({ DB: db, CSIDE: box, ...over }, () => clock);
  const row = (key: string = METER_KEY, d = '2026-12-15') => (raw.prepare('SELECT n FROM spend WHERE key = ? AND day = ?').get(key, d) as { n: number } | undefined)?.n ?? 0;
  return { db, raw, env, row, calls: () => calls, at: (t: number) => { clock = t; } };
}

describe('C-Side box time is counted, and holds nothing back', () => {
  it('counts each call, its seconds and the box\'s sleep after it, for the house, its use and its person', async () => {
    const w = world();
    await w.env.CSIDE!.fetch('https://cside/load', as('publish-g_1'));
    await w.env.CSIDE!.fetch('https://cside/load', as('preview-g_1'));
    await w.env.CSIDE!.fetch('https://cside/load', as('covers'));
    const one = 30 + SLEEP_S;
    expect([w.row(), w.row('cside:eyes'), w.row('cside:preview'), w.row('cside:covers')]).toEqual([3 * one, one, one, one]);
    expect(w.row('cside:by:g_1')).toBe(2 * one);
    expect(w.raw.prepare("SELECT count(*) AS n FROM spend WHERE key LIKE 'cside:by:%'").get()).toEqual({ n: 1 });
  });

  it('counts what an app\'s page took for the app too, by its name as the person knows it', async () => {
    const w = world();
    await forApp(w.env, 'Claude 코드').CSIDE!.fetch('https://cside/load', as('publish-g_1'));
    await forApp(w.env, null).CSIDE!.fetch('https://cside/load', as('covers'));
    const one = 30 + SLEEP_S;
    expect([w.row(), w.row('cside:app:Claude 코드'), w.row('cside:by:g_1')]).toEqual([2 * one, one, one]);
    expect(w.raw.prepare("SELECT count(*) AS n FROM spend WHERE key LIKE 'cside:app:%'").get()).toEqual({ n: 1 });
  });

  it('a call to the same box inside its sleep is charged only the gap (an upload\'s phone, then its other screens)', async () => {
    const w = world();
    await w.env.CSIDE!.fetch('https://cside/load', as('publish-g_1'));
    await w.env.CSIDE!.fetch('https://cside/load', as('publish-g_1'));
    expect(w.row()).toBe(2 * 30 + SLEEP_S);
    w.at(T + 10 * 60_000);
    await w.env.CSIDE!.fetch('https://cside/load', as('publish-g_1'));
    expect(w.row()).toBe(3 * 30 + 2 * SLEEP_S);
  });

  it('refuses no call, however long the boxes ran today', async () => {
    const w = world({ CSIDE_DAY_SECONDS: '60' });
    w.raw.prepare("INSERT INTO spend (key, day, n) VALUES (?, '2026-12-15', 10000000)").run(METER_KEY);
    expect((await w.env.CSIDE!.fetch('https://cside/load', as('publish-g_1'))).status).toBe(200);
    expect(w.calls()).toBe(1);
    for (const f of ['../wrangler.toml', '../src/admin/settings.ts']) expect(readFileSync(new URL(f, import.meta.url), 'utf8')).not.toMatch(/cside_day_seconds/i);
  });

  it('a count that cannot be written is said, and the look stands', async () => {
    const said = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const w = world({ DB: { prepare: () => { throw new Error('D1_ERROR'); } } });
    expect((await w.env.CSIDE!.fetch('https://cside/load', as('publish-g_1'))).status).toBe(200);
    expect(JSON.parse(said.mock.calls[0]![0] as string)).toMatchObject({ event: 'cside.meter_down', box: 'eyes', seconds: 40 });
    said.mockRestore();
  });

  it('a box that throws is counted too', async () => {
    const { db, raw } = d1();
    let clock = T;
    const env = metered({ DB: db, CSIDE: { fetch: async () => { clock += 90_000; throw new Error('timeout'); } } as unknown as Fetcher }, () => clock);
    await expect(env.CSIDE!.fetch('https://cside/load')).rejects.toThrow('timeout');
    expect((raw.prepare('SELECT n FROM spend WHERE key = ?').get(METER_KEY) as { n: number }).n).toBe(90 + SLEEP_S);
  });

  it('reads a call\'s use from the box it names', () => {
    expect(['covers', 'run_ab12', 'look-run_ab12', 'make-tr_1-1797000000', 'mcp-g_1', 'hermes-g_1', 'preview-g_1'].map(useOf)).toEqual(['covers', 'make', 'make', 'keep', 'eyes', 'eyes', 'preview']);
  });

  it('is on every way into the worker', () => {
    expect(readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8').match(/env = metered\(await tuned\(env(?:, wait)?\)\);/g)).toHaveLength(3);
  });
});
