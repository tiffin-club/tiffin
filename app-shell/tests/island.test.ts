import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ISLAND, landed, reelOf, tapped } from '../web/src/island.js';

/*
 * Spec 12-13: the tiffin at the curtain's top is the Dynamic Island's own width, and a tap swells it into a capsule of
 * that width holding a reel of the person's tiffins, rolled one row at a time. Where the reel comes to rest, Mine turns;
 * the last row starts a new tiffin, and only by a tap.
 */
describe('the island reel', () => {
  const names = ['자연 페이지', 'AI 반도체 공급망', 'F1 2026'];
  it('is as wide as the Dynamic Island', () => {
    expect(ISLAND).toBe(126);
  });
  it('lists the tiffins in the rail’s order, then a new one, and starts on the one shown', () => {
    expect(reelOf(names, 'F1 2026', true)).toEqual({ items: [...names, '+ 새 티핀'], start: 2 });
    expect(reelOf(names, null, false)).toEqual({ items: [...names, '+ New tiffin'], start: 0 });
  });
  it('turns Mine where a roll by hand comes to rest, never on its first resting', () => {
    expect(landed(1, names, true)).toBe('AI 반도체 공급망');
    expect(landed(1, names, false)).toBeNull();
  });
  it('never starts a new tiffin by resting on its row: that takes a tap', () => {
    expect(landed(3, names, true)).toBeNull();
    expect(tapped(3, names)).toEqual({ fresh: true });
    expect(tapped(0, names)).toEqual({ tiffin: '자연 페이지' });
  });
  it('rolls on the birth-date wheel’s ratchet, not a second one', () => {
    const island = readFileSync(new URL('../web/src/Island.tsx', import.meta.url), 'utf8');
    expect(island).toMatch(/import \{ Wheel \} from '\.\/Wheels\.js'/);
  });
});
