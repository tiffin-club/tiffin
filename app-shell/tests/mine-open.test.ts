import { describe, expect, it } from 'vitest';
import { coverBeside, lineWith, pageOfCover } from '../web/src/mine-open.js';

/*
 * A cover in Mine plays at once (the Mine redesign, C2, floor defects 1 and 6): a tap opens the page the cover shows, before
 * its tiffin's chapters arrive, and a turn past a tiffin's end goes on to the cover beside it.
 */
const cover = (tr: string, id: string) => ({ tr, id, subject: tr.toUpperCase(), own: true, count: 3, latest: 1, color: '#123', title: `${tr} latest`, cover: `/play/${id}/assets/c.jpg` });

describe('a cover in Mine', () => {
  it('is its page in hand: it plays before the chapters come', () => {
    expect(pageOfCover(cover('a', 'pg_a3'))).toEqual({ id: 'pg_a3', title: 'a latest', tiffin: 'A', tr: 'a', color: '#123', likes: 0, cover: '/play/pg_a3/assets/c.jpg' });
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
});
