import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ALL, EACH, forgetKept, frameName, keep, workAt } from '../web/src/kept.js';

/* What a work keeps, on this device between visits (web/src/kept.ts): a win added yesterday is in the jar today. */
let disk: Map<string, string>, room: number;
const [A, B] = ['pg_aaaaaaaaaaaa', 'pg_bbbbbbbbbbbb'];
const says = (id: string): unknown => { const n = frameName(id); return n === 'tiffin-app' ? null : JSON.parse(n.slice('tiffin-app\n'.length)); };
/** The app opened anew: only what is on the disk is left. */
const again = async (): Promise<typeof import('../web/src/kept.js')> => { vi.resetModules(); return import('../web/src/kept.js'); };
beforeEach(() => {
  disk = new Map(); room = Infinity;
  vi.stubGlobal('localStorage', { getItem: (k: string) => disk.get(k) ?? null, removeItem: (k: string) => { disk.delete(k); }, setItem: (k: string, v: string) => {
    if ([...disk].reduce((n, [x, y]) => n + (x === k ? 0 : x.length + y.length), 0) + k.length + v.length > room) throw new DOMException('full', 'QuotaExceededError');
    disk.set(k, v);
  } });
  forgetKept();
});

describe('what a work keeps', () => {
  it('is there the next time, its own alone, and a key it let go is gone', async () => {
    keep(A, { wins: '[1]', theme: 'dark' }); keep(A, { theme: null, wins: '[1,2]' }); keep(B, { wins: '[9]' });
    expect([says(A), says(B)]).toEqual([[['wins', '[1,2]']], [['wins', '[9]']]]);
    const next = await again();
    expect(next.frameName(A)).toBe('tiffin-app\n[["wins","[1,2]"]]');
    expect(next.frameName('pg_cccccccccccc')).toBe('tiffin-app');
    next.keep(A, { wins: null });
    expect((await again()).frameName(A)).toBe('tiffin-app');
  });
  it('takes only words by a name, whatever a work sends', () => {
    keep(A, { __proto__: null, n: 1, o: {}, ok: 'yes' } as never); keep(A, null as never); keep(A, 'x' as never); keep('../x', { a: 'b' });
    expect(says(A)).toEqual([['ok', 'yes']]);
    expect([...disk.keys()].filter((k) => k.includes('..'))).toEqual([]);
  });
  it('of one that keeps too much is what fits, the smallest first: a plan is there though its pictures are not', async () => {
    const pics = 'x'.repeat(EACH);
    keep(A, { pics, plan: 'zone 6' }); keep(A, { plan: 'zone 9' });
    expect((says(A) as string[][]).map(([k]) => k)).toEqual(['pics', 'plan']);
    expect((await again()).frameName(A)).toBe('tiffin-app\n[["plan","zone 9"]]');
  });
  it('of one key that outgrew its share is what last fitted, not nothing', async () => {
    keep(A, { all: 'a week' }); keep(A, { all: 'x'.repeat(EACH), sound: 'on' });
    const m = await again(); expect(m.frameName(A)).toBe('tiffin-app\n[["all","a week"],["sound","on"]]');
    m.keep(A, { all: null }); expect((await again()).frameName(A)).toBe('tiffin-app\n[["sound","on"]]');
  });
  it('gives way, the longest unplayed first, once all of them keep too much or the device has no room', async () => {
    const ids = Array.from({ length: Math.ceil(ALL / EACH) + 2 }, (_, i) => `pg_${String(i).padStart(12, '0')}`);
    for (const id of ids) keep(id, { x: 'x'.repeat(EACH - 100) });
    const kept = (): string[] => ids.filter((id) => disk.has('tiffin.kept.' + id));
    expect(kept()).not.toContain(ids[0]); expect(kept()).toContain(ids.at(-1));
    expect([...disk.values()].reduce((n, v) => n + v.length, 0)).toBeLessThan(ALL + 1000);
    room = EACH * 2; keep(A, { a: '1' });
    expect([disk.has('tiffin.kept.' + A), kept().length]).toEqual([true, 1]);
    room = 0; expect(() => keep(B, { b: '1' })).not.toThrow();
  });
  it('goes with the account', async () => {
    keep(A, { a: '1' }); disk.set('tiffin.sound', 'off'); forgetKept();
    expect([says(A), [...disk.keys()]]).toEqual([null, ['tiffin.sound']]);
  });
  it('is what the person did in the frame in their hands: the same work standing behind it undoes nothing, and is told to load anew', async () => {
    const frame = (id: string) => ({ name: 'tiffin-app', src: `https://x.test/play/${id}?v=1`, contentWindow: {} }), focus = frame(A), card = frame(A), other = frame(B), on: Record<string, (e: object) => void> = {};
    vi.stubGlobal('document', { querySelectorAll: () => [card, focus, other] }); vi.stubGlobal('addEventListener', (k: string, f: (e: object) => void) => { on[k] = f; });
    try {
      const m = await again(), says = (f: { contentWindow: object }, keys: object): void => on.message!({ source: f.contentWindow, data: { tiffin: 'kept', keys } }), behind = (): boolean[] => [focus, card, other].map((f) => m.isBehind(f as never));
      m.atRest(card as never, true); says(focus, { wins: '4' }); says(card, { wins: '3' });
      expect([m.frameName(A), card.name, other.name, behind()]).toEqual(['tiffin-app\n[["wins","4"]]', m.frameName(A), 'tiffin-app', [false, true, false]]);
      // Alone, or back in their hands, it is the one they play.
      m.atRest(other as never, true); says(other, { wins: '1' }); expect(m.frameName(B)).toBe('tiffin-app\n[["wins","1"]]');
      m.atRest(card as never, false); says(card, { wins: '5' }); expect(m.frameName(A)).toBe('tiffin-app\n[["wins","5"]]');
      // Kept in another tab, it is read anew.
      disk.set('tiffin.kept.' + A, '[["wins","9"]]'); on.storage!({ key: 'tiffin.kept.' + A }); expect(m.frameName(A)).toBe('tiffin-app\n[["wins","9"]]');
      says({ contentWindow: {} }, { wins: '0' }); on.message!({ source: focus.contentWindow, data: null }); expect(m.frameName(A)).toBe('tiffin-app\n[["wins","9"]]');
    } finally { vi.stubGlobal('document', undefined); }
  });
  it('is the work\'s whose frame it is, by its address', () => {
    expect(['/play/pg_aaaaaaaaaaaa?v=2&hl=en', 'https://x.test/play/pg_aaaaaaaaaaaa', '/play/', '/other/pg_a', ''].map(workAt)).toEqual([A, A, null, null, null]);
  });
});
