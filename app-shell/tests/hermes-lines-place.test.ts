import { describe, expect, it } from 'vitest';
import { twinWorld } from './twin-world.js';

/*
 * The twins share one database, and a page is in the place it was made in (src/page/place.ts). A Hermes still paired
 * through staging puts its pages up there: the talk on hermes.tiffin.club does not name them, nor link where they are not.
 */
describe('the talk with Hermes, on the twin it is read on', () => {
  it('carries the pages of its own place, every line of words, and no page of the other twin', async () => {
    const w = await twinWorld(), here = await w.page('hermes', 'Harbor', 'Harbor tide'), there = await w.page('staging', 'Moon', 'Moon tonight');
    const line = (n: number, text: string, page: string | null, track: string | null): unknown => w.raw.prepare("INSERT INTO hermes_lines (n, person_id, who, text, page_id, at, track_id) VALUES (?, 'p1', 'hermes', ?, ?, ?, ?)").run(n, text, page, Date.now(), track);
    line(1, 'Good morning', null, null); line(2, '', there.id, there.tiffin); line(3, '', here.id, here.tiffin); line(4, 'It is gone now', 'pg_goneforever00', null);
    const said = (await (await w.go('hermes', '/api/hermes/lines')).json()) as { lines: { n: number; page?: { id: string } }[]; cursor: number };
    expect(said.lines.map((l) => [l.n, l.page?.id])).toEqual([[1, undefined], [3, here.id], [4, undefined]]);
    expect(JSON.stringify(said)).not.toContain('Moon');
    expect(said.cursor).toBe(4);
  });

  it('is said at Home over a page of the other twin, as over one that never was', async () => {
    const w = await twinWorld(), here = await w.page('hermes', 'Harbor', 'Harbor tide'), there = await w.page('staging', 'Moon', 'Moon tonight');
    for (const open of [here.id, there.id]) expect((await w.go('hermes', '/api/hermes/say', 'POST', { text: 'Make it dusk', open })).status).toBe(200);
    expect(w.raw.prepare("SELECT thread_page, track_id FROM hermes_lines WHERE who = 'me' ORDER BY n").all()).toEqual([{ thread_page: here.id, track_id: here.tiffin }, { thread_page: null, track_id: null }]);
  });
});
