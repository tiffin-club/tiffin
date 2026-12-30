import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
// The app's own file, which the tests' types have no screen for.
const { keepAsking } = (await import(/* @vite-ignore */ new URL('../web/src/keep-asking.ts', import.meta.url).href)) as { keepAsking: <T>(ask: () => Promise<T | null>, got: (r: T) => void, none?: () => void) => () => void };

const ears = new Map<string, () => void>(), hears = { addEventListener: (k: string, f: () => void) => void ears.set(k, f), removeEventListener: (k: string) => void ears.delete(k) };
beforeEach(() => { ears.clear(); vi.useFakeTimers(); vi.stubGlobal('addEventListener', hears.addEventListener); vi.stubGlobal('removeEventListener', hears.removeEventListener); vi.stubGlobal('document', { ...hears, visibilityState: 'visible' }); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('what did not come is asked for again', () => {
  it('a little later each time, and is told once it is there', async () => {
    const answers = [null, new Error('no net'), 'here'], got = vi.fn(), none = vi.fn(), ask = vi.fn(async () => { const a = answers.shift(); if (a instanceof Error) throw a; return a as string | null; });
    keepAsking(ask, got, none); await vi.advanceTimersByTimeAsync(0); expect([ask.mock.calls.length, none.mock.calls.length]).toEqual([1, 1]);
    await vi.advanceTimersByTimeAsync(800); expect(ask).toHaveBeenCalledTimes(2); await vi.advanceTimersByTimeAsync(2400); expect(got.mock.calls).toEqual([['here']]); expect(ears.size).toBe(0);
  });
  it('and once more as the phone is on the net again; one let go of asks nothing', async () => {
    let net = false; const got = vi.fn(), ask = vi.fn(async () => (net ? 'here' : null)), end = keepAsking(ask, got); await vi.advanceTimersByTimeAsync(60_000); expect(ask).toHaveBeenCalledTimes(4);
    net = true; ears.get('online')!(); await vi.advanceTimersByTimeAsync(0); expect(got).toHaveBeenCalledTimes(1); end();
    const gone = keepAsking(async () => null, got), n = ask.mock.calls.length; gone(); await vi.advanceTimersByTimeAsync(60_000); expect(ask).toHaveBeenCalledTimes(n); expect(ears.size).toBe(0);
  });
});
