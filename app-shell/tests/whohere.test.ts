import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, type Me } from '../web/src/api.js';
import { asker, saysWho, without } from '../web/src/whohere.js';

// Owner 12-30: signed out again and again. One /api/me with no answer as the app opened was taken for nobody, and never asked again.
const ANA = { person: { name: 'Ana', email: 'ana@tiffin.test' }, joining: null, age: 'ok', google: true, test: false } as unknown as Me, NOBODY = { ...ANA, person: null } as Me;
/** An asker over answers given in turn, the last again and again; none: no answer. */
function over(...each: (Me | null | 'never')[]) {
  let n = 0; const said: Me[] = [], silent = vi.fn();
  const w = asker(() => { const a = each[Math.min(n++, each.length - 1)]!; return a === 'never' ? new Promise(() => undefined) : a ? Promise.resolve(a) : Promise.reject(new Error('me 503')); }, (m) => said.push(m), silent);
  return { w, said, silent, asked: () => n };
}
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('who is here', () => {
  it('is said once where it is answered, and not asked again', async () => {
    const v = over(ANA); expect(await v.w.now()).toBe(ANA); await vi.advanceTimersByTimeAsync(600_000);
    expect([v.said, v.asked(), v.silent.mock.calls.length]).toEqual([[ANA], 1, 0]);
  });
  it('with no answer it is asked twice more within a second or so, and nothing is said of nobody', async () => {
    const v = over(null, null, ANA); expect(await v.w.now()).toBeNull(); expect(v.said).toEqual([]);
    await vi.advanceTimersByTimeAsync(1_200); expect([v.said, v.silent.mock.calls.length]).toEqual([[ANA], 0]);
  });
  it('still none: the Lounge goes on, told once, and it is asked ever later until it is answered', async () => {
    const v = over(null); void v.w.now(); await vi.advanceTimersByTimeAsync(1_200); expect([v.asked(), v.silent.mock.calls.length]).toEqual([3, 1]);
    await vi.advanceTimersByTimeAsync(11_000); expect(v.asked()).toBe(5);
    await vi.advanceTimersByTimeAsync(600_000); expect(v.asked()).toBeLessThan(18); expect([v.said, v.silent.mock.calls.length]).toEqual([[], 1]);
  });
  it('one left hanging is no answer', async () => {
    const v = over('never', ANA); void v.w.now(); await vi.advanceTimersByTimeAsync(10_400); expect(v.said).toEqual([ANA]);
  });
  it('the app seen again asks at once where nothing is known, and after a minute where it is; no answer then changes nothing', async () => {
    const v = over(null, ANA, null, NOBODY); void v.w.now(); await vi.advanceTimersByTimeAsync(0); v.w.back(); await vi.advanceTimersByTimeAsync(0); expect(v.said).toEqual([ANA]);
    await vi.advanceTimersByTimeAsync(59_000); v.w.back(); await vi.advanceTimersByTimeAsync(0); expect(v.asked()).toBe(2);
    await vi.advanceTimersByTimeAsync(1_000); v.w.back(); await vi.advanceTimersByTimeAsync(0); expect([v.asked(), v.said]).toEqual([3, [ANA]]);
    v.w.back(); await vi.advanceTimersByTimeAsync(0); expect(v.said).toEqual([ANA, NOBODY]);
  });
  it('asked by several at once, it is one asking', async () => {
    const v = over(ANA); await Promise.all([v.w.now(), v.w.now()]); expect(v.asked()).toBe(1);
  });
  it('signed out while it is being asked: what was asked before is not heard, and it is asked anew', async () => {
    let first = (_: Me): void => undefined, n = 0; const said: Me[] = [];
    const w = asker(() => (n++ ? Promise.resolve(NOBODY) : new Promise<Me>((ok) => { first = ok; })), (m) => said.push(m), () => undefined);
    const old = w.now(), next = w.anew(); first(ANA); expect([await old, await next, said]).toEqual([null, NOBODY, [NOBODY]]);
  });
  it('signed out by their own hand, they are out before it is asked', () => {
    expect(without(ANA)).toMatchObject({ person: null, joining: null, google: true }); expect(without(null)).toBeNull();
  });
  it('an error, and words that are not tiffin\'s, say nothing of who is here', async () => {
    expect([saysWho(NOBODY), saysWho({ error: 'BUSY' }), saysWho(null), saysWho('<!doctype html>')]).toEqual([true, false, false, false]);
    vi.stubGlobal('fetch', async () => new Response('{"person":null}', { status: 500 })); await expect(api.me()).rejects.toThrow('me 500');
    vi.stubGlobal('fetch', async () => new Response('<!doctype html>')); await expect(api.me()).rejects.toThrow('me 200');
  });
});
