import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FLOOR_MS, GIVE_UP, IDLE_MS, liveLoop } from '../web/src/live.js';

/*
 * Owner 2026-12-21: live pages, with no endless traffic ("무한 통신 … 사전 차단"). The app asks a page's moving values only
 * for the page on the stage, while the app is seen and the person was here lately, never faster than the server allows,
 * slower after each failure, and never again for a page that is not live.
 */
type Answer = { status: number; body: unknown } | null;
function rig(answers: (id: string) => Answer) {
  let t = 0, seq = 0;
  const timers = new Map<number, { at: number; fn: () => void }>();
  const asked: string[] = [], sent: { id: string; set: unknown }[] = [];
  const loop = liveLoop({
    ask: async (id) => { asked.push(id); return answers(id); },
    send: (id, set) => sent.push({ id, set }),
    now: () => t,
    later: (fn, ms) => { timers.set(++seq, { at: t + ms, fn }); return seq; },
    cancel: (n) => { timers.delete(n); },
  });
  /** Runs the clock to `to`, firing timers in order and letting each ask settle. */
  async function run(to: number) {
    for (;;) {
      const next = [...timers.entries()].sort((a, b) => a[1].at - b[1].at)[0];
      if (!next || next[1].at > to) break;
      timers.delete(next[0]); t = next[1].at; next[1].fn();
      for (let i = 0; i < 5; i++) await Promise.resolve();
    }
    t = to;
  }
  return { loop, asked, sent, run, clock: () => t, at: (ms: number) => { t = ms; } };
}
const ok = (every = 30, set: unknown = { iss: { lat: 1 } }): Answer => ({ status: 200, body: { set, every, at: 0 } });

describe('the app asks a live page only while it is watched', () => {
  it('asks nothing for a page that never said it is live', async () => {
    const r = rig(() => ok());
    r.loop.show({ id: 'pg_a' });
    await r.run(10 * 60_000);
    expect(r.asked).toEqual([]);
  });

  it('asks at once on stage, hands the values to the page, and goes on at the pace the server names, never under the floor', async () => {
    let every = 45;
    const r = rig(() => ok(every));
    r.loop.want('pg_a');
    r.loop.show({ id: 'pg_a' });
    await r.run(0);
    expect(r.asked).toEqual(['pg_a']);
    expect(r.sent).toEqual([{ id: 'pg_a', set: { iss: { lat: 1 } } }]);
    await r.run(44_000);
    expect(r.asked).toHaveLength(1);
    every = 5;
    await r.run(45_000);
    expect(r.asked).toHaveLength(2);
    await r.run(45_000 + FLOOR_MS - 1);
    expect(r.asked).toHaveLength(2);
    await r.run(45_000 + FLOOR_MS);
    expect(r.asked).toHaveLength(3);
  });

  it('stops when the page leaves the stage or the app is hidden', async () => {
    const r = rig(() => ok());
    r.loop.want('pg_a');
    r.loop.show({ id: 'pg_a' });
    await r.run(0);
    r.loop.show(null);
    await r.run(10 * 60_000);
    expect(r.asked).toHaveLength(1);
  });

  it('never asks again for a page that is not live', async () => {
    const r = rig(() => ({ status: 404, body: { error: 'NOT_LIVE' } }));
    r.loop.want('pg_a');
    r.loop.show({ id: 'pg_a' });
    await r.run(0);
    r.loop.show(null); r.loop.want('pg_a'); r.loop.show({ id: 'pg_a' });
    await r.run(60 * 60_000);
    expect(r.asked).toEqual(['pg_a']);
  });

  it('waits twice as long after each failure, five minutes at most, and gives up after GIVE_UP', async () => {
    const r = rig(() => null);
    r.loop.want('pg_a');
    r.loop.show({ id: 'pg_a' });
    await r.run(0);
    const at: number[] = [0];
    for (let i = 0; i < 10; i++) { const n = r.asked.length; while (r.asked.length === n && r.clock() < 3600_000) { r.loop.touch(); await r.run(r.clock() + 1000); } if (r.asked.length > n) at.push(r.clock()); }
    expect(r.asked).toHaveLength(GIVE_UP);
    expect(at.slice(1, 5)).toEqual([60_000, 60_000 + 120_000, 180_000 + 240_000, 420_000 + 300_000]);
  });

  it('comes back no sooner than the server says an API that is down may be asked again', async () => {
    const r = rig(() => ({ status: 503, body: { error: 'SOURCE_DOWN', every: 900, retry_after_s: 240 } }));
    r.loop.want('pg_a'); r.loop.show({ id: 'pg_a' });
    await r.run(0); await r.run(239_000);
    expect(r.asked).toHaveLength(1);
    await r.run(241_000);
    expect(r.asked).toHaveLength(2);
  });

  it('rests after IDLE_MS with no touch, and a touch brings it back', async () => {
    const r = rig(() => ok());
    r.loop.want('pg_a');
    r.loop.show({ id: 'pg_a' });
    await r.run(IDLE_MS + 5 * 60_000);
    const asked = r.asked.length;
    expect(asked).toBe(IDLE_MS / FLOOR_MS);
    await r.run(IDLE_MS + 30 * 60_000);
    expect(r.asked).toHaveLength(asked);
    r.loop.touch();
    await r.run(r.clock());
    expect(r.asked).toHaveLength(asked + 1);
  });

  it('runs one loop, however often the stage is told the same page', async () => {
    const r = rig(() => ok());
    r.loop.want('pg_a');
    for (let i = 0; i < 5; i++) { r.loop.show({ id: 'pg_a' }); r.loop.want('pg_a'); }
    await r.run(5 * 60_000);
    expect(r.asked).toHaveLength(5 * 60_000 / FLOOR_MS + 1);
  });

  it('is wired: the bridge offers tiffin.live and lays the values over the page data, and the app answers the page that asked', () => {
    const bridge = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8');
    expect(bridge).toMatch(/live: function\(fn\)/);
    expect(bridge).toMatch(/CustomEvent\("tiffindata"/);
    expect(bridge).toMatch(/k === "__proto__"/);
    const app = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
    expect(app).toMatch(/m\.tiffin === 'live'/);
    expect(app).toMatch(/tiffin: 'data'/);
  });
});
