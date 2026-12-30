import { rowsOf } from '../web/src/Maker.js';
import { describe, expect, it } from 'vitest';
import type { LineNode } from '../web/src/api.js';
import { bandsOf, clearestOf, growFrom, handOf, partedAt, kinOf, seatOf, sideOf, underOf } from '../web/src/sidework.js';

it('stands the work left and its words right, where the design has them', () => {
  expect(seatOf(1440, 900)).toMatchObject({ big: true, e: 40, b: 56, h: 60, x: 742, w: 568, head: 48, foot: 812 });
  expect(seatOf(1194, 834)).toMatchObject({ big: false, x: 577, w: 568 });
  expect(seatOf(1440, 900, true)).toMatchObject({ e: 40, sheet: 794, x: 882, w: 518 });
  expect([sideOf(1440, 900), sideOf(951, 669), sideOf(669, 951), sideOf(844, 390), sideOf(390, 844)]).toEqual([true, true, false, true, false]);
});
it('grows a work out of its card by its middle, and from its top where it is laid out once, never stretched', () => {
  const card = { x: 12, y: 60, w: 366, h: 592, r: 28 }, all = { x: 0, y: 60, w: 390, h: 784 }, s = 366 / 390;
  const at = (top: boolean): { y: number; h: number } => { const g = growFrom(card, all, top), [, ty] = g.transform.match(/[-\d.]+/g)!.map(Number), [t, , b] = g.clipPath.match(/[-\d.]+(?=px)/g)!.map(Number), foot = top ? b! : t!; return { y: all.y + all.h / 2 + ty! - all.h * s / 2 + t! * s, h: (all.h - t! - foot) * s }; };
  for (const top of [false, true]) { expect(at(top).y).toBeCloseTo(60, 0); expect(at(top).h).toBeCloseTo(592, 0); }
  expect(growFrom(card, all, true).clipPath).toMatch(/^inset\(0px /);
});
it('takes the clearest colour, moved until words on it read 7 to 1', () => {
  const px = (c: number[], n: number): number[] => Array.from({ length: n }, () => [...c, 255]).flat();
  const tan = clearestOf([...px([10, 10, 10], 90), ...px([200, 171, 131], 10)]);
  expect(tan).toEqual({ c: 'rgb(200 171 131)', ink: '#161614' });
  expect(clearestOf(px([20, 20, 20], 9)).ink).toBe('#fff');
  const lum = (s: string): number => { const [r, g, b] = s.match(/\d+/g)!.map((v) => { const x = +v / 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * r! + .7152 * g! + .0722 * b!; };
  for (const c of [[126, 66, 38], [226, 40, 30], [30, 90, 200], [250, 240, 90]]) { const g = clearestOf(px(c, 9)), l = lum(g.c), i = g.ink === '#fff' ? 1 : lum('22 22 20'); expect((Math.max(l, i) + .05) / (Math.min(l, i) + .05)).toBeGreaterThan(7); }
});
it('lays the cards side by side, and over each other past the room there is', () => {
  expect(handOf(2, 96, 568)).toMatchObject({ p: 104, end: 200, h: 120, cards: [0, 1] });
  const many = handOf(1024, 64, 568); expect(many.end).toBeCloseTo(568); expect(many.cards).toHaveLength(73); expect(many.cards.at(-1)).toBe(1023);
  expect([underOf(many, -5), underOf(many, 9999), underOf(handOf(3, 96, 568), 110)]).toEqual([0, 1023, 1]);
});
it('tells a work from its line: its versions, what came of which, and what it came from', () => {
  const n = (page_id: string, version: number | null, over: Partial<LineNode> = {}): LineNode => ({ page_id, version, handle: version ? `${page_id}@${version}` : page_id, title: page_id, at: version, current: false, changed: null, made_from: null, col: 0, row: 0, ...over });
  const k = kinOf({ more: 2, nodes: [n('a', 2, { current: true }), n('a', 1), n('b', null, { made_from: 'a@1', current: true }), n('c', null, { made_from: 'a@2', current: true }), n('d', null, { made_from: 'b', current: true })] }, 'a');
  expect(k.versions.map((v) => v.version)).toEqual([1, 2]); expect(k.spins.map((s) => [s.n.page_id, s.of])).toEqual([['b', 0], ['c', 1]]); expect([k.org, k.made]).toEqual([null, 4]);
  expect(kinOf({ more: 0, nodes: [n('a', 1, { current: true }), n('b', null, { made_from: 'a@1', current: true })] }, 'b').org?.page_id).toBe('a');
  expect(kinOf(null, 'a')).toEqual({ versions: [], spins: [], org: null, made: 0 });
});
it('draws a band from the middle of a version to all that came of it', () => {
  const [b] = bandsOf(handOf(2, 96, 568), handOf(3, 64, 568), [1, 1, 1], 0, 0, 40);
  expect(b).toEqual({ i: 1, d: 'M123.2 0C123.2 24 1 16 1 40L207 40C207 16 180.8 24 180.8 0Z' });
});

describe('a hand gone through', () => {
  const h = handOf(60, 96, 568);
  it('gives way beside the one pointed at, up to 42% of a card, and its ends stay where they are', () => {
    const at = h.cards.map((j) => partedAt(h, j, 30, 1));
    expect(at[0]!.x).toBeCloseTo(0); expect(at.at(-1)!.x).toBeCloseTo(0);
    expect(Math.min(...at.map((t) => t.x))).toBeLessThan(-15); expect(Math.max(...at.map((t) => t.x))).toBeGreaterThan(15);
    for (const t of at) { expect(Math.abs(t.x)).toBeLessThanOrEqual(96 * .42); expect(t.y).toBeGreaterThanOrEqual(-4); }
  });
  it('lies over each other from the one pointed at down to both sides, and lies flat when nobody points', () => {
    expect(partedAt(h, 29, 30, 1).z).toBeGreaterThan(partedAt(h, 28, 30, 1).z);
    expect(partedAt(h, 31, 30, 1).z).toBeGreaterThan(partedAt(h, 32, 30, 1).z);
    expect(partedAt(h, 31, 30, 0)).toMatchObject({ x: 0, y: 0 });
  });
});

describe("a person's page where there is room", () => {
  it('stands four to a row under its first', () => {
    const sizes = (n: number): number[] => rowsOf(Array.from({ length: n }, (_, i) => i)).map((r) => r.length);
    expect([0, 1, 4, 5, 6, 9, 11].map(sizes)).toEqual([[], [1], [4], [4, 1], [4, 2], [4, 4, 1], [4, 4, 3]]);
  });
});
