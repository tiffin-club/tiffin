import { describe, expect, it } from 'vitest';
import worker from '../src/worker.js';
import { beat, beatOf, BEAT_STALE_MS } from '../src/beat/beat.js';
import { d1 } from './d1.js';

/*
 * The beat: each tick of the clock hands one to the queue, which writes that it came; /api/health says whether that has
 * happened lately. It asks nothing of the outside, so a source that is down is not tiffin being down.
 */
describe('the beat', () => {
  it('is written with its time and release, and asks nothing of the outside', async () => {
    const { db } = d1(), real = globalThis.fetch;
    globalThis.fetch = (() => { throw new Error('asked the outside'); }) as never;
    try { await beat({ DB: db, RELEASE: 'abc' }, 1000); } finally { globalThis.fetch = real; }
    expect(await beatOf(db, 1000 + 60_000)).toMatchObject({ ok: true, at: 1000, release: 'abc' });
  });
  it('is not ok when it has not beaten lately, or never has', async () => {
    const { db } = d1();
    expect(await beatOf(db, 5000)).toMatchObject({ ok: false, code: 'NEVER' });
    await beat({ DB: db }, 0);
    expect(await beatOf(db, BEAT_STALE_MS + 1)).toMatchObject({ ok: false, code: 'STALE' });
  });
  it('the tick hands a beat to the queue; the queue beats; health tells it', async () => {
    const { db } = d1(), sent: unknown[] = [], waits: Promise<unknown>[] = [];
    const env = { DB: db, RUNS: { send: async (m: unknown) => { sent.push(m); } }, ASSETS: {} as Fetcher } as never;
    await worker.scheduled({} as ScheduledController, env, { waitUntil: (p: Promise<unknown>) => waits.push(p) } as never);
    await Promise.all(waits);
    expect(sent).toContainEqual({ beat: 'weather' });
    await worker.queue({ messages: [{ body: { beat: 'weather' }, ack() {} }] } as never, env);
    // Health says only whether it beat; never how.
    const h = await (await worker.fetch(new Request('https://app.tiffin.club/api/health'), env)).json() as Record<string, unknown>;
    expect(h).toEqual({ ok: true, release: null });
  });
});
