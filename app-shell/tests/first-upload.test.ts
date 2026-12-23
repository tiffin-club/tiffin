import { describe, expect, it } from 'vitest';
import { allowRemix } from '../src/page/remix.js';
import { backfillPrints, near, printOf } from '../src/page/origin.js';
import { floorPage } from './floor.js';
import { twinWorld } from './twin-world.js';

/* Owner 2026-12-24: a near copy of someone else's work is caught; a work says who first put it up. */
const words = (seed: number, n: number): string => Array.from({ length: n }, (_, i) => `w${seed}x${i}`).join(' ');
const work = (seed: number, extra = ''): string => floorPage(`<p>${words(seed, 600)} ${extra}</p>`);
const framework = words(9, 20_000);

describe('near copies', () => {
  it('a retitled copy is near; two apps on one framework are not', () => {
    expect(near(printOf([work(1)])!, printOf([work(1, 'by another')])!)).toBe(true);
    expect(near(printOf([framework, words(2, 700)])!, printOf([framework, words(3, 700)])!)).toBe(false);
    expect(printOf([floorPage('<p>hello</p>')])).toBeNull();
  });

  const world = async (shared: boolean) => {
    const w = await twinWorld(), a = await w.page('staging', 'S', 'Mine first', { html: work(1) });
    if (shared) await w.go('staging', `/api/pages/${a.id}/share`, 'POST');
    const put = (html: string, more: Record<string, unknown> = {}) => w.tool('staging', 'publish_page', { subject: 'S', title: 'Copy', html, ...more }, 'p2');
    return { w, a, put };
  };
  it('a copy of a public work is refused, naming it; its maker goes on updating', async () => {
    const { w, a, put } = await world(true);
    const no = await put(work(1, 'mine now'));
    expect(no.error).toBe(true);
    expect(no.text).toContain('Mine first');
    expect((await w.tool('staging', 'update_page', { id: a.id, html: work(1, 'a fix'), change_description: 'c' })).error).toBe(false);
    expect((await put(work(5))).error).toBe(false);
  });
  it('a copy of a private work goes up, is noted, and is told nothing', async () => {
    const { w, a, put } = await world(false);
    const out = await put(work(1, 'x'));
    expect(out.error).toBe(false);
    expect(out.text).not.toContain('Mine first');
    expect(w.raw.prepare('SELECT like_of FROM page_prints WHERE like_of IS NOT NULL').all()).toEqual([expect.objectContaining({ like_of: a.id })]);
  });
  it('an allowed remix is no copy, and Details says who first put the work up', async () => {
    const { w, a } = await world(true);
    await allowRemix(w.envOf('staging').DB!, 'p1', a.id, true);
    expect((await w.go('staging', `/api/pages/${a.id}/remix`, 'POST', {}, 'p2')).status).toBe(404);
    await w.go('staging', `/api/pages/${a.id}/link`, 'POST', { stop: true });
    const { copyIdOf } = await import('../src/page/copy.js');
    expect((await w.go('staging', `/api/pages/${await copyIdOf(a.id)}/remix`, 'POST', {}, 'p2')).status).toBe(200);
    const d = await (await w.go('staging', `/api/pages/${await copyIdOf(a.id)}/details`, 'GET', undefined, 'p2')).json() as { first: { name: string; at: number } };
    expect(d.first).toEqual(w.raw.prepare('SELECT COALESCE(p.shown_name, p.name) AS name, g.made_at AS at FROM pages g JOIN people p ON p.id = g.made_by WHERE g.id = ?').get(a.id));
  });
  it('pages from before are read on the clock', async () => {
    const { w, put } = await world(true);
    w.raw.exec('DELETE FROM page_prints; DELETE FROM page_print_keys');
    expect(await backfillPrints(w.envOf('staging') as never)).toBeGreaterThan(0);
    expect((await put(work(1, 'y'))).error).toBe(true);
  });
});
