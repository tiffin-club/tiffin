import { describe, expect, it } from 'vitest';
import { coverBeside, leftOn, lineOfCover, lineWith, pageOfCover, standsOn } from '../web/src/mine-open.js';

/*
 * A cover in Mine plays at once (the Mine redesign, C2, floor defects 1 and 6): a tap opens the page the cover shows, before
 * its tiffin's chapters arrive, and a turn past a tiffin's end goes on to the cover beside it.
 */
const cover = (tr: string, id: string) => ({ tr, id, subject: tr.toUpperCase(), own: true, count: 3, at: 3, latest: 1, color: '#123', title: `${tr} latest`, cover: `/play/${id}/assets/c.jpg` });

describe('a cover in Mine', () => {
  it('is its page in hand: it plays before the chapters come', () => {
    expect(pageOfCover(cover('a', 'pg_a3'))).toEqual({ id: 'pg_a3', title: 'a latest', tiffin: 'A', tr: 'a', color: '#123', likes: 0, cover: '/play/pg_a3/assets/c.jpg' });
  });
  it('is laid out from what it came with, each chapter a page that plays; one that came without waits for them', () => {
    const c = { ...cover('a', 'pg_a2'), line: [{ id: 'pg_a1', title: 'one', color: '#111', seen: true as const }, { id: 'pg_a2', title: 'two', color: '#222', cover: '/c.jpg' }] };
    expect(lineOfCover(c)).toEqual([{ id: 'pg_a1', title: 'one', color: '#111', seen: true, tiffin: 'A', tr: 'a', likes: 0 }, { id: 'pg_a2', title: 'two', color: '#222', cover: '/c.jpg', tiffin: 'A', tr: 'a', likes: 0 }]);
    expect(lineOfCover(cover('a', 'pg_a2'))).toBeUndefined();
    expect(lineOfCover(undefined)).toBeUndefined();
  });
  it('takes its chapters once they come, the page on stage among them; else stays the page alone', () => {
    const p = pageOfCover(cover('a', 'pg_a3'));
    const chapters = [{ ...p, id: 'pg_a1' }, { ...p, id: 'pg_a2' }, p];
    expect(lineWith(p, chapters).map((c) => c.id)).toEqual(['pg_a1', 'pg_a2', 'pg_a3']);
    expect(lineWith(p, undefined)).toEqual([p]);
    expect(lineWith(p, [{ ...p, id: 'pg_other' }])).toEqual([p]);
  });
  it('a turn past the end goes to the cover beside it along Mine; none past either end', () => {
    const covers = [cover('a', '1'), cover('b', '2'), cover('c', '3')];
    expect(coverBeside(covers, 'b', 1)?.tr).toBe('c');
    expect(coverBeside(covers, 'b', -1)?.tr).toBe('a');
    expect(coverBeside(covers, 'c', 1)).toBeNull();
    expect(coverBeside(covers, 'a', -1)).toBeNull();
    expect(coverBeside(covers, 'zz', 1)).toBeNull();
    expect(coverBeside(covers, undefined, 1)).toBeNull();
  });
  it('of one work in its versions stands on the nearest other of its line, or on itself as it was; any other cover on nothing', () => {
    const c = { ...cover('a', 'pg_a3'), count: 1, lined: true as const }, own = { color: '#123', cover: '/play/pg_a3/assets/c.jpg' };
    expect(standsOn({ ...c, pile: { n: 2, of: [{ color: '#111' }, { color: '#222' }] } })).toEqual({ n: 2, of: [own, { color: '#111' }] });
    expect(standsOn(c)).toEqual({ n: 0, of: [own, own] });
    expect([standsOn(cover('a', 'pg_a3')), standsOn(undefined)]).toEqual([undefined, undefined]);
  });
  it('is gone on with from the page last on stage, said by a line that is the whole tiffin', () => {
    const covers = [cover('a', 'pg_a3'), cover('b', 'pg_b3')];
    const line = ['pg_a1', 'pg_a2', 'pg_a3'].map((id) => ({ id, title: id, tiffin: 'A', tr: 'a', color: '#fff', likes: 0 }));
    const [a, b] = leftOn(covers, line, 'pg_a2');
    expect(a).toMatchObject({ tr: 'a', id: 'pg_a2', title: 'pg_a2', at: 2, count: 3 });
    expect(a).not.toHaveProperty('cover');
    expect(b).toBe(covers[1]);
    // A line of the Lounge's holds only some of them, and the page already named changes nothing.
    expect(leftOn(covers, line.slice(0, 2), 'pg_a2')).toBe(covers);
    expect(leftOn(covers, line, 'pg_a3')).toBe(covers);
    expect(leftOn(covers, line, 'pg_zz')).toBe(covers);
    // A tiffin that is one line shows its latest, whichever step of it was played.
    const lined = [{ ...cover('a', 'pg_a3'), count: 1, lined: true as const }];
    expect(leftOn(lined, line.slice(0, 1), 'pg_a1')).toBe(lined);
  });
});
