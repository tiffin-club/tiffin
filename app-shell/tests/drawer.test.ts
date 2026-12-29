import { describe, expect, it } from 'vitest';
import type { PageInfo } from '../web/src/api.js';
import { fromHand, letsGo } from '../web/src/drawer.js';

describe('the drawer let go of', () => {
  it('goes on its way past 28% of its width, or on a small quick push', () => {
    expect(letsGo(-95, 334, [[0, 300], [400, 205]])).toBe(true);
    expect(letsGo(-90, 334, [[0, 300], [400, 210]])).toBe(false);
    expect(letsGo(-30, 334, [[0, 300], [60, 270]])).toBe(true);
  });
  it('comes back from a hand that turned round, or stood still', () => {
    expect(letsGo(-40, 334, [[0, 240], [60, 260]])).toBe(false);
    expect(letsGo(-40, 334, [[500, 260], [560, 260]])).toBe(false);
  });
});
describe('before its answer comes', () => {
  it('has the kinds of the works in hand that have a picture, and the makers followed among them', () => {
    const w = (id: string, over: Partial<PageInfo>): PageInfo => ({ id, title: id, tiffin: id, color: '#123456', likes: 0, ...over });
    const d = fromHand([w('a', { kinds: ['vfx'], cover: 'x' }), w('b', { kinds: ['games'] }), w('c', { cover: 'x', followed: true, maker: { name: 'Ana', picture: '' } })]);
    expect([d.kinds.map((k) => k.id), d.people, d.libs]).toEqual([['vfx'], [{ page: 'c', name: 'Ana', picture: '' }], []]);
  });
});
