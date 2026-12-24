import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { leadOf, newestOf, passedOf, passOver, shelvesOf } from '../web/src/shelves.js';

const HOUR = 3600_000, now = new Date(2026, 11, 24, 15).getTime();
const read = (f: string) => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
const c = (tr: string, o: { count?: number; seen?: number; ago?: number; fresh?: boolean; line?: { id: string }[] } = {}) => {
  const { ago = 1, ...rest } = o;
  return { tr, id: `${tr}-1`, count: 1, seen: 0, fresh: true, latest: now - ago * HOUR, line: [{ id: `${tr}-1` }], ...rest };
};

/*
 * Mine opens on the page that just came for its person (owner 2026-12-24: a made-for-me newsletter "will be abandoned" once it
 * is in Mine; the fresh one should stand at the top).
 */
describe('Mine\'s lead', () => {
  it('is today\'s chapter, not yesterday\'s, though the cover shows the one looked at last', () => {
    const daily = c('daily', { count: 2, seen: 1, line: [{ id: 'yesterday' }, { id: 'today' }] });
    expect(leadOf([{ ...daily, id: 'yesterday' }], {}, now)?.tr).toBe('daily');
    expect(newestOf({ ...daily, id: 'yesterday' })).toBe('today');
  });
  it('is only what came in the last two days and they have not looked at', () => {
    expect(leadOf([c('old', { ago: 49 }), c('read', { fresh: false })], {}, now)).toBeNull();
    expect(leadOf([c('eve', { ago: 47 })], {}, now)?.tr).toBe('eve');
  });
  it('puts a tiffin they already follow before the day\'s single uploads, then the newest', () => {
    expect(leadOf([c('a', { ago: 1 }), c('daily', { ago: 9, count: 5, seen: 4 }), c('b', { ago: 2 })], {}, now)?.tr).toBe('daily');
    expect(leadOf([c('b', { ago: 2 }), c('a', { ago: 1 })], {}, now)?.tr).toBe('a');
  });
  it('gives its place to the next one when it was shown and not opened, every one in turn, and a new chapter is not held back by the last', () => {
    const covers = [c('a', { ago: 1 }), c('b', { ago: 2 }), c('d', { ago: 3 })], order: string[] = [];
    let passed = {};
    for (let i = 0; i < 4; i++) { const l = leadOf(covers, passed, now)!; order.push(l.tr); passed = passOver(passed, newestOf(l), covers.map(newestOf)); }
    expect(order).toEqual(['a', 'b', 'd', 'a']);
    expect(leadOf([...covers, c('new', { ago: 0 })], passed, now)?.tr).toBe('new');
  });
  it('keeps only the counts of what can still lead, and reads nothing from a bad store', () => {
    expect(passOver({ gone: 3, a: 1 }, 'a', ['a', 'b'])).toEqual({ a: 2 });
    for (const bad of [null, '', '{', '[]', '{"a":"x"}']) expect(passedOf(bad)).toEqual({});
    expect(passedOf('{"a":2}')).toEqual({ a: 2 });
  });
  it('stands in one place: the shelves do not hold it too', () => {
    const covers = [c('a'), c('b', { ago: 2 })];
    const s = shelvesOf(covers, 'a');
    expect([...s.recent, ...s.going, ...s.all].map((x) => x.tr)).toEqual(['b']);
  });
  it('plays by itself but is not looked at until it is opened: nothing in it tells the server', () => {
    const tsx = read('MineLead.tsx');
    expect(tsx).toContain('<InPlace');
    expect(tsx).not.toMatch(/act\.seen|fetch\(/);
  });
  it('is a floor of its own over the shelves, which still go sideways on one screen', () => {
    const css = read('styles.css');
    expect(css).toMatch(/\.mscroll\[data-lead\] \{[^}]*overflow-y: auto;[^}]*scroll-snap-type: y mandatory;[^}]*overscroll-behavior: contain;/);
    expect(css).toMatch(/\.mscroll\[data-lead\]:has\(\.card-live\[data-focus\]\) \{ overflow: hidden; \}/);
  });
});
