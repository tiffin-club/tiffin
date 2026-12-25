import { describe, expect, it } from 'vitest';
import { allowRemix } from '../src/page/remix.js';
import { backfillPrints, movePrints, near, printOf } from '../src/page/origin.js';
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

  const world = async (shared: boolean, people?: string[]) => {
    const w = await twinWorld({}, people), a = await w.page('staging', 'S', 'Mine first', { html: work(1) });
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
  it('a work made from one made from it is no copy either, however many hands down; one from outside the line still is', async () => {
    const { w, a, put } = await world(true, ['p1', 'p2', 'p3', 'p4']), env = w.envOf('staging');
    const { copyIdOf, shareCopy } = await import('../src/page/copy.js');
    let from = a.id, by = 'p1';
    for (const next of ['p2', 'p3', 'p4']) {
      await allowRemix(env.DB!, by, from, true);
      if (by !== 'p1') await shareCopy(env as never, by, from);
      const r = await w.go('staging', `/api/pages/${await copyIdOf(from)}/remix`, 'POST', {}, next);
      expect([next, r.status]).toEqual([next, 200]);
      const made = (await r.json() as { id: string }).id;
      expect(w.raw.prepare('SELECT made_by, remixed_from FROM pages WHERE id = ?').get(made)).toEqual({ made_by: next, remixed_from: from });
      // What they change from there is asked the same.
      expect((await w.tool('staging', 'update_page', { id: made, html: work(1, `by ${next}`), change_description: 'c' }, next)).error).toBe(false);
      from = made; by = next;
    }
    expect((await put(work(1, 'mine now'))).error).toBe(true);
  });
  it('pages from before are read on the clock', async () => {
    const { w, put } = await world(true);
    w.raw.exec('DELETE FROM page_prints; DELETE FROM page_print_keys');
    expect(await backfillPrints(w.envOf('staging') as never)).toBeGreaterThan(0);
    expect((await put(work(1, 'y'))).error).toBe(true);
  });

  type W = Awaited<ReturnType<typeof world>>['w'];
  const files = async (w: W, page = ''): Promise<string[]> => (await (w.envOf('staging') as unknown as { R2: R2Bucket }).R2.list({ prefix: `prints/${page}` })).objects.map((o) => o.key);
  /** Every print as it was kept before: its sample in the row, `also` in its file or in the row alone. */
  const asBefore = async (w: W, also: boolean): Promise<void> => {
    const r2 = (w.envOf('staging') as unknown as { R2: R2Bucket }).R2;
    for (const r of w.raw.prepare("SELECT id, page_id, digest FROM page_prints WHERE digest != ''").all() as { id: number; page_id: string; digest: string }[]) {
      const key = `prints/${r.page_id}/${r.digest}`;
      w.raw.prepare('UPDATE page_prints SET sample = ?, digest = ? WHERE id = ?').run(await (await r2.get(key))!.text(), also ? r.digest : null, r.id);
      if (!also) await r2.delete(key);
    }
  };
  const inRows = (w: W): unknown => w.raw.prepare("SELECT COUNT(*) AS n FROM page_prints WHERE sample != '' OR digest IS NULL").get();
  it('says the same from the file, and from a row of before', async () => {
    const said = async (how: (w: W) => unknown) => {
      const { w, a, put } = await world(true);
      await how(w);
      const copy = await put(work(1, 'mine now')), other = await put(work(5)), mine = await w.tool('staging', 'update_page', { id: a.id, html: work(1, 'a fix'), change_description: 'c' });
      return [copy.error, copy.text.includes('Mine first'), other.error, mine.error];
    };
    const now = await said(() => undefined);
    expect(now).toEqual([true, true, false, false]);
    expect(await said((w) => asBefore(w, true))).toEqual(now);
    expect(await said((w) => asBefore(w, false))).toEqual(now);
  });
  it('one from before moves to its file on the clock, once, and its row lets it go', async () => {
    for (const also of [true, false]) {
      const { w, a, put } = await world(true), env = w.envOf('staging') as never, had = await files(w, a.id);
      expect([had.length, inRows(w)]).toEqual([1, { n: 0 }]);
      await asBefore(w, also);
      const { n } = inRows(w) as { n: number };
      expect(n).toBeGreaterThan(0);
      expect([await movePrints(env), await movePrints(env), inRows(w)]).toEqual([n, 0, { n: 0 }]);
      expect(await files(w, a.id)).toEqual(had);
      expect((await put(work(1, 'z'))).error).toBe(true);
    }
  });
  it('goes with its page', async () => {
    const { w, a } = await world(false);
    expect(await files(w, a.id)).toHaveLength(1);
    await w.go('staging', `/api/pages/${a.id}`, 'DELETE');
    expect((await w.go('staging', `/api/pages/${a.id}/forever`, 'DELETE')).status).toBe(200);
    expect(await files(w, a.id)).toEqual([]);
  });
});
