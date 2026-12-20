import { describe, expect, it } from 'vitest';
import { ROUNDS, endless, lineOfMagazines, magazinesOf, mixed, type Chapter } from '../web/src/magazine.js';

/*
 * The Lounge as magazines (owner 2026-12-20, plan items 1, 2 and 12): a tiffin is one subject's magazine, its pages its
 * chapters in the order made; up and down from one tiffin to the next, across along its chapters; and no end ("무한피드로 갈게"),
 * the next tiffins by plain code, their kinds mixed.
 */
const pg = (id: string, tr: string, made: number, cat?: string): Chapter => ({ id, tiffin: tr, tr, made, ...(cat ? { feat: { kind: 'text', cat } } : {}) });

describe('the Lounge\'s magazines', () => {
  const order = [pg('f3', 'f1', 3), pg('m1', 'mai', 1), pg('f1', 'f1', 1), pg('g1', 'gok', 5), pg('f2', 'f1', 2)];
  it('groups each tiffin\'s chapters, first to latest, each tiffin where its first chapter stood in the person\'s order', () => {
    const m = magazinesOf(order);
    expect(m.map((x) => x.tr)).toEqual(['f1', 'mai', 'gok']);
    expect(m[0]!.chapters.map((c) => c.id)).toEqual(['f1', 'f2', 'f3']);
  });
  it('opens a tiffin on its first chapter not yet read, else on its latest', () => {
    expect(magazinesOf(order, { f1: 1 })[0]!.at).toBe(1);
    expect(magazinesOf(order, { f1: 1, f2: 1, f3: 1 })[0]!.at).toBe(2);
  });
  it('leads with the work prepared for the person, open on it', () => {
    const m = magazinesOf(order, {}, 'g1');
    expect(m[0]!.tr).toBe('gok'); expect(m[0]!.at).toBe(0);
  });
  it('gives Focus each tiffin\'s chapters in turn', () => {
    expect(lineOfMagazines(magazinesOf(order)).map((p) => p.id)).toEqual(['f1', 'f2', 'f3', 'm1', 'g1']);
  });
});

describe('the Lounge never ends', () => {
  const mags = magazinesOf([pg('a', 'a', 1, 'sports'), pg('b', 'b', 1, 'sports'), pg('c', 'c', 1, 'style'), pg('d', 'd', 1, 'money')]);
  it('goes on round after round, each tiffin opening on its first chapter, each leaf its own key', () => {
    const e = endless(mags);
    expect(e).toHaveLength(mags.length * (ROUNDS + 1));
    expect(new Set(e.map((m) => m.key)).size).toBe(e.length);
    expect(e.slice(mags.length).every((m) => m.at === 0)).toBe(true);
  });
  it('mixes its kinds: no two of one category side by side where another can stand between', () => {
    const out = mixed(mags).map((m) => m.chapters[0]!.feat!.cat);
    for (let i = 1; i < out.length; i++) expect(out[i]).not.toBe(out[i - 1]);
  });
  it('is nothing for an empty Lounge', () => { expect(endless([])).toEqual([]); });
});
