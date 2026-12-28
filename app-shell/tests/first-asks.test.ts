import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, feed } from '../web/src/api.js';

// What the first screen waits for (web/src/api.ts `sure`): who is here, and the Lounge.
const answer = (body: unknown): Response => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
const never = (): Promise<Response> => new Promise(() => undefined);
let asked: string[] = [];
const answers = (...each: (() => Promise<Response>)[]): void => { asked = []; vi.stubGlobal('fetch', (path: string) => { asked.push(path); return (each[asked.length - 1] ?? never)(); }); };

beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined }); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('what the first screen waits for', () => {
  it('is asked for once more where no answer comes, and the one that comes is taken', async () => {
    answers(never, async () => answer({ pages: [{ id: 'pg_one', title: 'One' }] }));
    const got = feed('lounge');
    await vi.advanceTimersByTimeAsync(5000);
    expect((await got).map((p) => p.id)).toEqual(['pg_one']);
    expect(asked).toHaveLength(2);
    answers(never, async () => answer({ person: null }));
    const me = api.me();
    await vi.advanceTimersByTimeAsync(5000);
    expect((await me).person).toBeNull();
  });

  it('is asked for once where an answer comes, also a refusal', async () => {
    answers(async () => answer({ pages: [] }));
    expect(await feed('lounge')).toEqual([]);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(asked).toHaveLength(1);
    answers(async () => new Response('', { status: 503 }));
    await expect(feed('lounge')).rejects.toThrow('feed 503');
    answers(async () => { throw new TypeError('offline'); });
    await expect(feed('lounge')).rejects.toThrow('offline');
    expect(asked).toHaveLength(1);
  });

  it('takes the first answer where it comes after all', async () => {
    let late = (_: Response): void => undefined;
    answers(() => new Promise((ok) => { late = ok; }), never);
    const got = feed('lounge');
    await vi.advanceTimersByTimeAsync(5000);
    late(answer({ pages: [{ id: 'pg_late', title: 'Late' }] }));
    expect((await got).map((p) => p.id)).toEqual(['pg_late']);
    expect(asked).toHaveLength(2);
  });
});
