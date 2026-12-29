import { describe, expect, it } from 'vitest';
import { linkedOf } from '../web/src/reach.js';
import { DRAFT_MS, keyToKeep, PRESSED_MS, pressedKeep, pressKeep } from '../web/src/tokeep.js';

const K = 'keep.' + 'a'.repeat(43), P = 'pg_0a1b2c3d4e5f6g7h8i';
const store = (): Storage => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } } as Storage; };

describe('a draft\'s key in this browser (web/src/tokeep.ts)', () => {
  it('leaves the address once it is held here, and is there when the address has none', () => {
    const s = store(); expect(keyToKeep(s, P, null)).toEqual({ key: null, out: false });
    expect([keyToKeep(s, P, K, 1000), keyToKeep(s, P, null, 2000), keyToKeep(s, P, 'g1.' + 'b'.repeat(43), 2000)]).toEqual([{ key: K, out: true }, { key: K, out: false }, { key: K, out: false }]);
    expect([keyToKeep(s, 'pg_another0000000', null, 2000).key, keyToKeep(s, P, null, 1000 + DRAFT_MS).key]).toEqual([null, null]);
  });
  it('stays in the address of a browser that keeps nothing', () => {
    const shut = { getItem: () => null, setItem: () => { throw new Error('full'); } }; expect(keyToKeep(shut, P, K)).toEqual({ key: K, out: false });
  });
  it('is kept on the way back from signing in only where Save was pressed here, once, and lately', () => {
    const s = store(); keyToKeep(s, P, K, 0); expect(pressedKeep(s, P, 10)).toBe(false);
    pressKeep(s, P, 20); expect([pressedKeep(s, P, 30), pressedKeep(s, P, 40), keyToKeep(s, P, null, 50).key]).toEqual([true, false, K]);
    pressKeep(s, P, 60); expect(pressedKeep(s, P, 60 + PRESSED_MS)).toBe(false);
    // One held by the browser's cookie has no key here.
    const c = store(); pressKeep(c, P, 1); expect([keyToKeep(c, P, null, 2).key, pressedKeep(c, P, 2), pressedKeep(c, P, 3)]).toEqual([null, true, false]);
  });
  it('is never what its frame is asked for by', () => {
    const look = { title: 'Night', tiffin: 'Night', color: '#1F4B5A', draft: true as const }, frame = 'g1.' + 'c'.repeat(43);
    expect(linkedOf(P, { look, key: frame }, K)!.page).toMatchObject({ key: frame, draft: true });
    expect(linkedOf(P, { look: { ...look, draft: undefined } }, frame)!.page).toMatchObject({ key: frame });
  });
});
