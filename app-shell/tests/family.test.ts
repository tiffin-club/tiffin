import { describe, expect, it } from 'vitest';
import type { LineNode } from '../web/src/api.js';
import { familyOf, layFar, layKin, layLine, roomOf, standsAt, tileAt, type Family } from '../web/src/family.js';

/* The versions of a work and its family (web/src/family.ts): where each card stands, as it was drawn, on a phone (390x844) and at a desk (1440x900). */
const node = (page: string, version: number, of: number, made_from: string | null = null, likes = 0): LineNode => ({ page_id: page, version, handle: `${page}@${version}`, title: page, at: Date.UTC(2026, 10, version), current: version === of, made_from, col: 0, row: 0, ...(version === of ? { likes } : {}) } as unknown as LineNode);
/** Sixty versions; the 40th and the 59th have works made from them, some of which have one of their own. */
const family = (): Family => familyOf({ more: 0, nodes: [
  ...Array.from({ length: 60 }, (_, i) => node('a', i + 1, 60)),
  node('tree', 1, 1, 'a@59', 99), node('sweet', 1, 1, 'a@59', 96), node('wave', 1, 1, 'a@58', 61), node('star', 1, 1, 'a@56', 58), node('sea', 1, 1, 'tree@1', 50), node('cup', 1, 1, 'sweet@1', 45), node('sand', 1, 1, 'star@1', 40),
] }, 'a')!;
const phone = roomOf(390, 844, 44), desk = roomOf(1440, 900, 28), box = ({ x, y, w, h }: { x: number; y: number; w: number; h: number }): number[] => [x, y, w, h].map((n) => Math.round(n * 10) / 10);

describe('a work and its family', () => {
  it('knows what came of each version, and of those', () => {
    const f = family(); expect(f.made).toBe(7); expect(f.of.kids[58]).toEqual(['tree', 'sweet']); expect(f.from).toBeNull();
    expect(familyOf({ more: 0, nodes: [node('a', 1, 1), node('b', 1, 1, 'a@1')] }, 'b')!.from).toEqual({ id: 'a', v: 0 });
  });
  it('stands on a phone where it was drawn', () => {
    const k = layKin(family(), phone); expect(box(k.root)).toEqual([115, 116, 160, 200]);
    expect(k.nodes.slice(0, 1).map((n) => [Math.round(n.x), n.y, n.w])).toEqual([[24, 420, 101]]);
  });
  it('stands there too with nothing made from it, under the work it came from', () => {
    const k = layKin(familyOf({ more: 0, nodes: [node('a', 1, 1), node('b', 1, 1, 'a@1')] }, 'b')!, phone); expect(k.root.w).toBeGreaterThan(160); expect(k.nodes.map((n) => n.org)).toEqual([true]);
  });
  it('stands at a desk where it was drawn', () => {
    const k = layKin(family(), desk); expect(box(k.root)).toEqual([112, 184, 433, 541]);
    expect(k.nodes.filter((n) => n.x === 720).map((n) => n.y)).toEqual([100, 296, 492, 688]);
  });
  it('has the last ten versions one by one, the last largest, and a rest for each', () => {
    const l = layLine(family(), desk), last = l.vers.at(-1)!; expect(l.vers).toHaveLength(10); expect([last.y, last.w, last.h]).toEqual([186, 288, 360]);
    expect(l.months.map((m) => m.b - m.a).reduce((a, b) => a + b, 0)).toBe(50);
    const s = layLine(family(), phone).vers.at(-1)!; expect([s.w, s.h].map(Math.round)).toEqual([195, 244]);
  });
  it('shows them all at once beside the one looked at, and finds the one under a finger', () => {
    const l = layFar(60, desk); expect(box(l.pic)).toEqual([112, 108, 521.6, 652]); expect(tileAt(l, 60, 1, 1)).toBe(0); expect(tileAt(l, 60, 9999, 9999)).toBe(59);
    expect(standsAt([0, 0, 1]).size).toBeGreaterThan(0);
  });
});
