import { expect, it } from 'vitest';
import { cardOf, rowOf, runIn, stoppedAt, throughRun } from '../web/src/row.js';
import { workOf, type Magazine } from '../web/src/magazine.js';

const p = (id: string, tr = id, root?: string) => ({ id, tr, tiffin: tr, ...(root ? { pile: { root } } : {}) });
const night = ['n1', 'n2', 'n3'].map((id) => p(id, 'night')), on = (row: Magazine<ReturnType<typeof p>>[]) => row.map((m) => workOf(m).id);

it('a series met on the way is one work; opened, all of it lies in its place', () => {
  const row: Magazine<ReturnType<typeof p>>[] = [...rowOf([p('a')]), { key: 'night', tr: 'night', chapters: night, at: 1 }, ...rowOf([p('b')])];
  expect(on(throughRun(row, null, night))).toEqual(['a', 'n2', 'b']);
  const all = throughRun(row, { key: 'night', on: 'n2' }, night);
  expect(on(all)).toEqual(['a', 'n1', 'n2', 'n3', 'b']);
  expect(all[2]!.key).toBe('night');
  expect(all.map((m) => cardOf(m.key))).toEqual(['a', 'night', 'night', 'night', 'b']);
});
it('in a list where its parts stand by themselves, each comes once', () => {
  expect(on(throughRun(rowOf([p('a'), night[2]!, p('b'), night[0]!]), { key: 'n3', on: 'n3' }, night))).toEqual(['a', 'n1', 'n2', 'n3', 'b']);
});
it('the card stands where the person stopped', () => {
  expect(on(stoppedAt([{ key: 'night', tr: 'night', chapters: night, at: 0 }], new Map([['night', 'n3']])))).toEqual(['n3']);
});
it('a work and what was made of it is no series', () => {
  expect(runIn([p('a', 't'), p('b', 't', 'a')])).toEqual([]);
  expect(runIn(night)).toHaveLength(3);
});
