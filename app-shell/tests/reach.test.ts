import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { followTo, heightOf, outgrown, tiffinsOf, withPage } from '../web/src/reach.js';

describe('a talk is Full by its length, not by a button', () => {
  it('a line or two stays at the top', () => {
    expect(outgrown(['Hermes is here.'], 393, 852)).toBe(false);
    expect(outgrown(['Three pages came in.', 'Weather moved.'], 393, 852)).toBe(false);
  });
  it('a long reply passes half the screen', () => {
    const long = Array.from({ length: 5 }, () => 'x'.repeat(160));
    expect(outgrown(long, 393, 852)).toBe(true);
  });
  it('grows with the lines and with a narrower screen', () => {
    expect(heightOf(['a'.repeat(120)], 320)).toBeGreaterThan(heightOf(['a'.repeat(120)], 520));
    expect(heightOf(['a', 'b'], 393)).toBeGreaterThan(heightOf(['a'], 393));
  });
  it('the curtain leans into Full when the talk outgrows the peek', () => {
    const c = readFileSync(new URL('../web/src/Curtain.tsx', import.meta.url), 'utf8');
    expect(c).toMatch(/state === 'peek' && last && outgrown\(.*\)\) onState\('open'\)/);
  });
});

describe('a long reply is read from its first line', () => {
  const view = { clientHeight: 600 };
  it('a short reply: the talk goes to its end', () => {
    expect(followTo({ ...view, scrollTop: 0, scrollHeight: 900, replyTop: 820 })).toBe(300);
  });
  it('a long reply: the talk stops with its first line just under the top', () => {
    expect(followTo({ ...view, scrollTop: 0, scrollHeight: 2400, replyTop: 500 })).toBe(492);
    // as it keeps growing, the place does not move
    expect(followTo({ ...view, scrollTop: 492, scrollHeight: 3200, replyTop: 500 })).toBeNull();
  });
  it('never pulls back up a person who read on', () => {
    expect(followTo({ ...view, scrollTop: 1200, scrollHeight: 3200, replyTop: 500 })).toBeNull();
  });
  it('with no reply yet, it follows to the end; a talk that fits stays put', () => {
    expect(followTo({ ...view, scrollTop: 0, scrollHeight: 1000, replyTop: null })).toBe(400);
    expect(followTo({ ...view, scrollTop: 0, scrollHeight: 500, replyTop: 100 })).toBeNull();
  });
});

describe('a page named by the address that no feed brought', () => {
  const ps = [{ id: 'a1', tiffin: 'A', title: 'a', color: '#111', likes: 0 }, { id: 'b1', tiffin: 'B', title: 'b', color: '#222', likes: 0 }, { id: 'a2', tiffin: 'A', title: 'a2', color: '#111', likes: 0 }];
  it('joins the list at the end of its own tiffin, which then stands on the rail', () => {
    const got = withPage(ps, { id: 'm1', tiffin: 'M', title: 'm', color: '#333', likes: 0 });
    expect(tiffinsOf(got)).toEqual(['A', 'B', 'M']);
    expect(withPage(ps, { id: 'a9', tiffin: 'A', title: 'old', color: '#111', likes: 0 }).filter((p) => p.tiffin === 'A').map((p) => p.id)).toEqual(['a1', 'a2', 'a9']);
  });
  it('is not added twice', () => {
    expect(withPage(ps, ps[1]!)).toBe(ps);
  });
});
