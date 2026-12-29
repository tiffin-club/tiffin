import { describe, expect, it } from 'vitest';
import { fitsBand, HEM, reach, restOf, shift, shows, vividOf } from '../web/src/cloth-shape.js';
import { inFront, newsOf } from '../web/src/news.js';
import type { Ask } from '../web/src/asking.js';

const ask = (o: Partial<Ask>): Ask => ({ id: 'k1', page: 'pg_a', as: 'pg_a', words: 'Rain, not snow', at: 1, state: 'done', ...o }) as Ask;

describe('what came back, at the hem of the cloth', () => {
  it('comes down a band, stays, and is drawn back to its light', () => {
    expect(HEM).toEqual({ lit: 18, band: { small: 104, mid: 104, side: 88 }, down: 520, stay: 4200, up: 420, open: 560, swell: 1400 });
    expect(fitsBand('small', 0)).toBe(104); expect(fitsBand('side', 0)).toBe(88);
    // Under a phone's own clock and camera its words stand clear of them.
    expect(fitsBand('small', 59)).toBe(123);
    expect([restOf('hem', 'small', 390), restOf('hem', 'side', 1440), restOf('news', 'small', 390), restOf('news', 'side', 1440)]).toEqual([14, 24, 14, 40]);
  });
  it('leaves nothing on the app while only its light is there, and takes the app along as it opens', () => {
    expect(shift('hem', HEM.lit)).toBe(0); expect(shift('hem', 88)).toBe(1); expect(shift('news', HEM.lit)).toBe(1); expect(shift('paste', 10)).toBe(1);
    expect(shows(HEM.lit)).toBe(0); expect(shows(HEM.band.side)).toBe(1);
  });
  it('is pressed a thumb deep, and over a work that fills the screen only where nothing of the work is', () => {
    expect([reach(false, false, 0), reach(false, false, 59), reach(false, true, 0)]).toEqual([44, 59, 28]);
    expect([reach(true, false, 0), reach(true, false, 59), reach(true, true, 0)]).toEqual([18, 59, 18]);
  });
  it('takes the clearest colour of the picture as its light, never a dark one', () => {
    const px = (c: number[], n: number): number[] => Array.from({ length: n }, () => [...c, 255]).flat();
    const [r, g, b] = vividOf([...px([30, 30, 34], 12), ...px([120, 40, 20], 4)]);
    expect(r).toBeCloseTo(1); expect(r).toBeGreaterThan(g!); expect(g).toBeGreaterThan(b!);
    expect(Math.min(...vividOf(px([20, 20, 20], 9)))).toBeGreaterThan(.9);
  });
});

describe('what is news', () => {
  it('is a work someone made from theirs, a change their AI finished, and one that asks or stopped', () => {
    expect(newsOf(ask({ by: { name: 'Ana', picture: '' }, said: 'Snow falls' }))).toEqual({ kind: 'made', say: 'Ana made one from yours', said: 'Snow falls' });
    expect(newsOf(ask({ app: 'claude', said: 'It rains' }))).toEqual({ kind: 'changed', say: 'Claude changed it', said: 'It rains' });
    expect(newsOf(ask({ app: 'claude' }))?.said).toBe('Rain, not snow');
    expect(newsOf(ask({ app: 'claude', state: 'taken', asking: { said: 'How hard?', answers: [], at: 2 } }))).toEqual({ kind: 'asks', say: 'Claude asks', said: 'How hard?' });
    expect(newsOf(ask({ app: 'claude', state: 'failed', said: 'It is too large' }))).toEqual({ kind: 'asks', say: 'Claude stopped', said: 'It is too large' });
  });
  it('is not one still being made, one stopped by hand, or a like', () => {
    expect([newsOf(ask({ state: 'waiting' })), newsOf(ask({ state: 'taken' })), newsOf(ask({ state: 'stopped' })), newsOf(ask({ to: { name: 'Ben', shown: 1, liked: true } }))]).toEqual([null, null, null, null]);
  });
  it('stands once a work, the last that came in front', () => {
    const a = { work: 'a' }, b = { work: 'b' }, again = { work: 'a' };
    expect(inFront(inFront(inFront([], a), b), again)).toEqual([again, b]);
  });
});
