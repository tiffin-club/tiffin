import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { bundleKind, type Told } from '../src/page/bundlekind.js';
import { foremost, namesIn } from '../web/src/bundle.js';

/*
 * A tiffin opened in Mine (owner 2027-01-02): its own works alone, each told by its own number and name, and each kind of tiffin laid out
 * at its own pace.
 */
const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
const DAY = 86_400_000;
const works = (titles: string[], o: (i: number) => Partial<Told> = () => ({})): Told[] => titles.map((title, i) => ({ id: `pg_${i}`, title, made: i * 1000, ...o(i) }));

describe('the names in a tiffin', () => {
  it('say once what they all begin with, and each its own number and name', () => {
    expect(namesIn(['Paper Daily 2호 — Offline models', 'Paper Daily 3호 — Notes'], 'Paper Daily')).toEqual([{ n: '2호', name: 'Offline models' }, { n: '3호', name: 'Notes' }]);
    expect(namesIn(['Night train, part 1: Platform', 'Night train, part 2: Snow'], 'Night train')).toEqual([{ n: '1', name: 'Platform' }, { n: '2', name: 'Snow' }]);
  });
  it('cut no number and no word in two', () => {
    expect(namesIn(['Daily 10호 — One', 'Daily 11호 — Two']).map((x) => x.n)).toEqual(['10호', '11호']);
    expect(namesIn(['Lantern', 'Lanes']).map((x) => x.name)).toEqual(['Lantern', 'Lanes']);
  });
  it('stand whole where nothing of its own is left, or two would read the same', () => {
    expect(namesIn(['Hold the signal', 'Hold the signal — Static'], 'Hold the signal')).toEqual([{ name: 'Hold the signal' }, { name: 'Static' }]);
    expect(namesIn(['Koi', 'Koi']).map((x) => x.name)).toEqual(['Koi', 'Koi']);
  });
});

describe('what a tiffin of several is', () => {
  it('a daily comes by the day: by its name, its dates, or an issue a day', () => {
    expect(bundleKind('몰트북 데일리', works(['a', 'b']))).toBe('daily');
    expect(bundleKind('Radar', works(['Radar 2027-01-01', 'Radar 2027-01-02']))).toBe('daily');
    expect(bundleKind('Radar', works(['Radar #1', 'Radar #2', 'Radar #3'], (i) => ({ made: i * DAY })))).toBe('daily');
  });
  it('an arena is one subject by several models, or works made from one another', () => {
    expect(bundleKind('Hold the signal', works(['a', 'b'], (i) => ({ model: ['claude-opus-5-5', 'gpt-6'][i]! })))).toBe('arena');
    expect(bundleKind('Hold the signal', works(['a', 'b'], (i) => (i ? { from: 'pg_0' } : {})))).toBe('arena');
  });
  it('a series is parts in order, whoever made them and however fast, and so is what says nothing else', () => {
    expect(bundleKind('Night train', works(['part 1', 'part 2', 'part 3'], (i) => ({ made: i * DAY, model: `m${i}` })))).toBe('series');
    expect(bundleKind('Tiny synths', works(['First light', 'Second try']))).toBe('series');
  });
});

describe('an arena', () => {
  it('has in front the one liked most, the latest of those liked alike', () => {
    expect(foremost([{ likes: 1 }, { likes: 4 }, { likes: 2 }])).toBe(1);
    expect(foremost([{ likes: 2 }, { likes: 2 }])).toBe(1);
    expect(foremost([{}, {}, {}])).toBe(2);
  });
});

describe('a tiffin laid out', () => {
  const mine = read('MineCovers.tsx'), sheet = read('ChapterSheet.tsx'), bundle = read('Bundle.tsx');
  it('has nothing of another tiffin in it, in Mine or over the page playing', () => {
    expect(mine).toMatch(/<Bundle tr=\{cover\.tr\}/); expect(sheet).toMatch(/<Bundle tr=\{page\.tr\}/);
    for (const s of [mine, sheet, bundle, read('CoverGrid.tsx')]) expect(s).not.toMatch(/\bbeside\b=|besideOf|aroundOf/);
  });
  it('says as many as it opens', () => { expect(bundle).toContain('{line?.length ?? count}'); });
  it('shows one picture a card, and no more than a few play where they are compared', () => {
    expect(read('styles.css')).not.toContain('.cover-many');
    expect(bundle).toMatch(/even && i < SIDE_BY_SIDE && awake && !calm\(\)/);
  });
});
