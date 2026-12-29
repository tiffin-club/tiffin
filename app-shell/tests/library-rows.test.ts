import { describe, expect, it } from 'vitest';
import { rowsOf, spreadOf } from '../web/src/library-rows.js';

const n = (k: number): number[] => Array.from({ length: k }, (_, i) => i);
describe('the works of an open source project, past its cover', () => {
  it('fill every row to its end on a wide screen, in order', () => {
    expect(rowsOf(n(9), 'big').map((r) => r.length)).toEqual([5, 4]);
    expect(rowsOf(n(9), 'side').map((r) => r.length)).toEqual([3, 3, 3]);
    expect(rowsOf(n(6), 'big').map((r) => r.length)).toEqual([3, 3]);
    expect(rowsOf([], 'mid')).toEqual([]);
    for (let k = 1; k < 60; k++) for (const room of ['mid', 'side', 'big'] as const) expect(rowsOf(n(k), room).flat()).toEqual(n(k));
  });
  it('take turns on a phone, and a last one is never half a pair', () => {
    expect(spreadOf(n(9)).map((s) => s.as)).toEqual(['two', 'right', 'owt', 'across', 'two', 'right']);
    for (let k = 0; k < 60; k++) { const s = spreadOf(n(k)); expect(s.flatMap((x) => x.of)).toEqual(n(k)); expect(s.every((x) => x.of.length === (x.as === 'two' || x.as === 'owt' ? 2 : 1))).toBe(true); }
  });
});
