import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { everyWork, found } from '../web/src/find.js';

/* Review 12-23: there was no way to find a past work again but to turn to it. */
const work = (id: string, title: string, over: Partial<{ tiffin: string; tr: string; subtitle: string; maker: { name: string } }> = {}) => ({ id, title, tiffin: title, tr: `t-${id}`, ...over });
const engine = work('a', '4행정 인라인-4 엔진', { subtitle: 'A 3D cutaway you can turn' });
const orbit = work('b', 'ORBIT SHIELD', { subtitle: 'Real asteroids', maker: { name: 'Kiwon' } });
const model = work('c', '3D 모델', { tiffin: 'Studio Atlas' });

describe('a work is found by what it is called, what it is and who made it', () => {
  it('looks in the name, the tiffin, the line and the maker, whatever the case', () => {
    expect(found([engine, orbit, model], 'orbit').map((p) => p.id)).toEqual(['b']);
    expect(found([engine, orbit, model], 'atlas').map((p) => p.id)).toEqual(['c']);
    expect(found([engine, orbit, model], 'CUTAWAY').map((p) => p.id)).toEqual(['a']);
    expect(found([engine, orbit, model], '@kiwon').map((p) => p.id)).toEqual(['b']);
  });
  it('puts those named so first, asks for every word, and shows all while nothing is asked', () => {
    expect(found([engine, orbit, model], '3d').map((p) => p.id)).toEqual(['c', 'a']);
    expect(found([engine, orbit, model], '엔진 turn').map((p) => p.id)).toEqual(['a']);
    expect(found([engine, orbit, model], '  ')).toHaveLength(3);
    expect(found([engine, orbit, model], 'nothing like it')).toEqual([]);
  });
  it('finds Korean typed in parts, as macOS names its files', () => {
    expect(found([engine], '엔진'.normalize('NFD')).map((p) => p.id)).toEqual(['a']);
  });
});

describe('every work in hand stands once', () => {
  it('Mine before the Lounge, with the line and maker the Lounge knows', () => {
    const mine = { id: 'b', title: 'ORBIT SHIELD', tiffin: 'ORBIT SHIELD', tr: 't-b' };
    const all = everyWork([mine], [engine, orbit], new Set());
    expect(all.map((p) => p.id)).toEqual(['b', 'a']);
    expect(all[0]).toMatchObject({ subtitle: 'Real asteroids', maker: { name: 'Kiwon' } });
  });
  it('leaves out the Lounge copy of a tiffin of their own', () => {
    expect(everyWork([work('mine', 'Dusk', { tr: 'own' })], [work('copy', 'Dusk', { tr: 'own' }), engine], new Set(['own'])).map((p) => p.id)).toEqual(['mine', 'a']);
  });
});

it('the field keeps its own arrows, and Escape leaves it', () => {
  const grid = readFileSync(new URL('../web/src/CoverGrid.tsx', import.meta.url), 'utf8');
  const keys = grid.slice(grid.indexOf('const key = (e: KeyboardEvent)'));
  expect(keys).toMatch(/\(e\.key !== 'ArrowRight' && e\.key !== 'ArrowLeft'\) \|\| \(field\?\.current && e\.target === field\.current\)\) return;/);
  expect(keys).toMatch(/if \(e\.key === 'Escape'\) \{ e\.stopImmediatePropagation\(\); \(inner\.current \?\? back\.current\)\(\); \}/);
});
