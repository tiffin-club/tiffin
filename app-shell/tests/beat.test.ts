import { describe, expect, it } from 'vitest';
import worker from '../src/worker.js';
import { beat, beatOf, BEAT_STALE_MS } from '../src/beat/beat.js';
import { METEO } from './assets.js';
import { d1 } from './d1.js';

/*
 * The beat (can the daily weather work be the system's health check?): each keeper tick also reads the
 * weather through the queue and writes what it got; /api/health says whether that has happened lately, /admin how.
 */
describe('the beat', () => {
  const ok = async (): Promise<Response> => Response.json(METEO);
  it('beats when the weather is read and written, and says so when the source does not answer', async () => {
    const { db } = d1();
    await beat({ DB: db, RELEASE: 'abc' }, ok, 1000);
    expect(await beatOf(db, 1000 + 60_000)).toMatchObject({ ok: true, at: 1000, release: 'abc' });
    await beat({ DB: db }, async () => new Response('', { status: 503 }), 2000);
    expect(await beatOf(db, 3000)).toMatchObject({ ok: false, code: 'SOURCE' });
  });
  it('asks the source itself, never a copy kept at the edge: it proves the source answers', async () => {
    const { db } = d1();
    let init: (RequestInit & { cf?: unknown }) | undefined;
    await beat({ DB: db }, async (_u, i) => { init = i; return Response.json(METEO); }, 1000);
    expect(init?.cf).toBeUndefined();
  });
  it('is not ok when it has not beaten lately, or never has', async () => {
    const { db } = d1();
    expect(await beatOf(db, 5000)).toMatchObject({ ok: false, code: 'NEVER' });
    await beat({ DB: db }, ok, 0);
    expect(await beatOf(db, BEAT_STALE_MS + 1)).toMatchObject({ ok: false, code: 'STALE' });
  });
  it('the tick hands a beat to the queue; the queue beats; health tells it', async () => {
    const { db } = d1(), sent: unknown[] = [], waits: Promise<unknown>[] = [];
    const env = { DB: db, RUNS: { send: async (m: unknown) => { sent.push(m); } }, ASSETS: {} as Fetcher } as never;
    await worker.scheduled({} as ScheduledController, env, { waitUntil: (p: Promise<unknown>) => waits.push(p) } as never);
    await Promise.all(waits);
    expect(sent).toContainEqual({ beat: 'weather' });
    const real = globalThis.fetch; globalThis.fetch = ok as typeof fetch;
    try {
      await worker.queue({ messages: [{ body: { beat: 'weather' }, ack() {} }] } as never, env);
    } finally { globalThis.fetch = real; }
    // Health says only whether it beat; how it beat is the admin's (src/admin/routes.ts).
    const h = await (await worker.fetch(new Request('https://app.tiffin.club/api/health'), env)).json() as Record<string, unknown>;
    expect(h).toEqual({ ok: true, release: null });
  });
});
