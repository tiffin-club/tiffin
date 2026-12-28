import { describe, expect, it } from 'vitest';
import { LINE } from '../src/connector/view.js';
import type { LineNode } from '../web/src/api.js';
import { before, deepOf, goes, growsOf, layOf, sayOver, stepIn, stepName, stripOf, wayOf } from '../web/src/lineway.js';

/* docs/SPIN-OFF-LINE.md: one picture of a line, and where a key leads in it (web/src/LineStrip.tsx draws it). */
const step = (handle: string, col: number, row: number, made_from: string | null = null): LineNode => ({ page_id: handle.split('@')[0]!, version: 1, handle, title: 'T', at: 0, current: false, changed: null, made_from, col, row });
const line = [step('a@1', 0, 0), step('a@2', 1, 0), step('a@3', 2, 0), step('b@1', 2, 1, 'a@2'), step('b@2', 3, 1), step('c@1', 1, 2, 'a@1')];
const [a1, a2, a3, b1, b2, c1] = line as [LineNode, LineNode, LineNode, LineNode, LineNode, LineNode];

describe('the picture of a line', () => {
  it('leads back to the version before, and from a work\'s first to what it was made from', () => {
    expect([a3, b2, b1, c1, a1].map((n) => before(line, n)?.handle)).toEqual(['a@2', 'b@1', 'a@2', 'a@1', undefined]);
  });
  it('goes along the line by left and right, and to the nearest of the next row by up and down', () => {
    expect([goes(line, b1, 'ArrowLeft'), goes(line, b1, 'ArrowRight'), goes(line, a3, 'ArrowDown'), goes(line, b2, 'ArrowUp'), goes(line, b1, 'ArrowDown'), goes(line, a1, 'ArrowUp'), goes(line, a3, 'ArrowRight')].map((n) => n?.handle)).toEqual(['a@2', 'b@2', 'b@1', 'a@3', 'c@1', undefined, undefined]);
  });
  it('fits the room it has while a step is still 44 px to a finger, and runs past it after that', () => {
    const lay = layOf(line, 358, 253);
    expect(lay.w).toBeGreaterThanOrEqual(32);
    expect([lay.wide <= 358, lay.deep <= 253]).toEqual([true, true]);
    const long = Array.from({ length: 24 }, (_, i) => step(`d@${i}`, i, 0));
    expect(layOf(long, 358, 253)).toMatchObject({ w: 32 });
    expect(layOf(long, 358, 253).wide).toBeGreaterThan(358);
  });
  it('stands under the work with every card a finger wide, however many there are, and none on another', () => {
    for (const ns of [line, Array.from({ length: 24 }, (_, i) => step(`d@${i}`, i, 0))]) {
      const lay = stripOf(ns), cols = Math.max(...ns.map((n) => n.col)), rows = Math.max(...ns.map((n) => n.row));
      expect([lay.w >= 44, lay.h >= 44, lay.x(1) - lay.x(0) > lay.w, lay.y(1) - lay.y(0) > lay.h]).toEqual([true, true, true, true]);
      expect([lay.x(cols) + lay.w < lay.wide, lay.y(rows) + lay.h < lay.deep]).toEqual([true, true]);
    }
  });
  it('has the place of what is being made: after the last version of a page of theirs, and a row of its own for a spin-off', () => {
    expect(growsOf(line, a1, 2, true)).toEqual([{ col: 3, row: 0 }, { col: 4, row: 0 }]);
    expect(growsOf(line, b1, 1, false)).toEqual([{ col: 3, row: 3 }]);
    expect(growsOf(line, a1, 0, true)).toEqual([]);
  });
  it('asks for the height in which every row stands whole', () => {
    for (const rows of [2, 5, 9]) {
      const ns = Array.from({ length: rows }, (_, i) => step(`e@${i}`, Math.min(i, 1), i));
      expect(layOf(ns, 358, deepOf(rows)).deep).toBeLessThan(deepOf(rows) + 0.01);
    }
  });
  it('draws a way straight along a row, and round a corner to the row below', () => {
    const lay = layOf(line, 358, 253);
    expect(wayOf(lay, a1, a2)).toMatch(/^M[\d.]+ [\d.]+H[\d.]+$/);
    expect(wayOf(lay, a2, b1)).toMatch(/^M[\d.]+ [\d.]+V[\d.]+Q.+H[\d.]+$/);
  });
  const named = [{ ...b1, version: null, maker: 'Ben', words: 'Snow' }, { ...b2, made_from: 'a@2', words: 'Snow', changed: 'It snows' }, { ...a2, version: 2, changed: 'Thinner' }, a1, b1, { ...a3, version: 3 }] as LineNode[];
  it('names a step by whose it is, else by what was said or changed, and by a number only where nothing was', () => {
    expect(named.map(stepName)).toEqual(['Ben', 'Snow', 'Thinner', 'Original', 'Spin-off', '3']);
  });
  it('says a name whole or not at all: where it has not the room, whether it is the original, a spin-off or which version', () => {
    const roomy = (most: number) => named.map((n) => stepIn(n, (words) => words.length <= most));
    expect(roomy(8)).toEqual(['Ben', 'Snow', 'Thinner', 'Original', 'Spin-off', '3']);
    expect(roomy(3)).toEqual(['Ben', 'Spin-off', '2', 'Original', 'Spin-off', '3']);
    expect(stepIn({ ...b1, version: null, maker: 'A long name', made_from: 'x' }, () => false)).toBe('Spin-off');
  });
  it('is the same picture in an AI app\'s message, and the keys lead the same way', () => {
    const chat = new Function(LINE + 'return { lay: lineLay, before: lineBefore, way: lineWay, goes: lineGoes, name: lineName, into: lineIn, over: lineOver, deep: lineDeep };')() as { deep: typeof deepOf; over: typeof sayOver; name: typeof stepName; into: typeof stepIn; lay: typeof layOf; before: typeof before; way: typeof wayOf; goes: typeof goes };
    expect(named.map(chat.name)).toEqual(named.map(stepName));
    for (const most of [2, 4, 9]) { const has = (words: string): boolean => words.length <= most; expect(named.map((n) => chat.into(n, has))).toEqual(named.map((n) => stepIn(n, has))); }
    expect([1, 5, 24].map(chat.deep)).toEqual([1, 5, 24].map(deepOf));
    const long = Array.from({ length: 24 }, (_, i) => step(`d@${i}`, i, 0));
    for (const ns of [line, long, [a1]]) for (const [W, H] of [[358, 253], [320, 132], [900, 248]] as const) {
      const ours = layOf(ns, W, H), theirs = chat.lay(ns, W, H), at = (l: typeof ours) => ns.map((n) => [l.x(n.col), l.y(n.row), before(ns, n) ? wayOf(l, before(ns, n)!, n) : null]);
      expect([theirs.w, theirs.h, theirs.wide, theirs.deep, at(theirs)]).toEqual([ours.w, ours.h, ours.wide, ours.deep, at(ours)]);
      expect(chat.over(theirs)).toBe(sayOver(ours)); if (ns.length > 1) expect(2 * sayOver(ours) + ours.w).toBeLessThanOrEqual(ours.x(1) - ours.x(0));
      for (const n of ns) {
        expect([chat.before(ns, n), before(ns, n) && chat.way(ours, before(ns, n)!, n)]).toEqual([before(ns, n), before(ns, n) && wayOf(ours, before(ns, n)!, n)]);
        for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) expect(chat.goes(ns, n, key)).toEqual(goes(ns, n, key));
      }
    }
  });
});
