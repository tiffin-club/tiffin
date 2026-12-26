import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { updatePage } from '../src/page/bundle.js';
import { COVER_NAME, firstMissing } from '../src/page/covers.js';
import { purgeVersions } from '../src/page/versions.js';
import { fakeClock, html, world } from './look-world.js';
import { pressKeep } from './press-keep.js';

/*
 * A page's first version, and those its maker keeps, outlast the clock; its maker sees the page as it first was beside the
 * page now (src/page/versions.ts, web/src/LineStrip.tsx).
 */
beforeEach(fakeClock);
afterEach(() => { vi.useRealTimers(); });
type W = ReturnType<typeof world>;
type PageVersion = { version: number; kept: boolean; picture?: string };
const DAY = 86_400_000;
const quiet = (): W => world({ phone: 0, rest: 0 }, { CSIDE: undefined, PAGES_PER_DAY: 'off', UPLOADS_PER_DAY: 'off' });
const change = (w: W, id: string, n: number) => w.timed(async () => { const out = await updatePage(w.env, 'g_1', id, { html: html(`Change ${n}`) }, fetch, 'app:Claude'); await pressKeep(w.env, id); return out; });
const versions = async (w: W, id: string): Promise<PageVersion[]> => ((await (await w.web(`/api/pages/${id}/versions`)).json()) as { versions: PageVersion[] }).versions;
const shoot = (w: W, id: string, word: string): void => {
  w.kept.set(`pages/${id}/assets/${COVER_NAME}`, new TextEncoder().encode(word));
  w.raw.prepare('UPDATE pages SET cover = ? WHERE id = ?').run(COVER_NAME, id);
};
const made = async (w: W): Promise<string> => { const id = ((await w.put({}, 'app:Claude')).out[0] as { id: string }).id; shoot(w, id, 'pic first'); return id; };

describe('a page changed 20 times', () => {
  it('still goes back to its first version, and to one its maker keeps, after the clock', async () => {
    const w = quiet(), id = await made(w);
    for (let n = 1; n <= 20; n++) expect((await change(w, id, n)).out[1]).toBe(200);
    expect((await w.web(`/api/pages/${id}/versions/5/keep`, { method: 'POST', body: '{"on":true}' })).status).toBe(200);
    expect((await w.web(`/api/pages/${id}/versions/99/keep`, { method: 'POST', body: '{"on":true}' })).status).toBe(404);
    await purgeVersions(w.env as never, Date.now() + 40 * DAY);
    expect((await versions(w, id)).map((v) => [v.version, v.kept])).toEqual([[21, false], [5, true], [1, false]]);
    // Nothing more to let go: such a page never holds the clock from the others.
    expect(await purgeVersions(w.env as never, Date.now() + 40 * DAY)).toEqual([]);
    expect((await w.web(`/api/pages/${id}/restore`, { method: 'POST', body: '{"version":1}' })).status).toBe(200);
    expect(w.text(`pages/${id}/index.html`)).toContain('<h1>Front</h1>');
    // With the picture it had then.
    expect(w.text(`pages/${id}/assets/${COVER_NAME}`)).toBe('pic first');
  });
});

describe('the picture of a page as it first was', () => {
  it('is kept as the page changes, and is its maker\'s alone', async () => {
    const w = quiet(), id = await made(w);
    await change(w, id, 1); shoot(w, id, 'pic second');
    await change(w, id, 2); shoot(w, id, 'pic third');
    const list = await versions(w, id), pic = async (at: string, who: 'maker' | null = 'maker') => { const r = await w.web(at, {}, who); return r.status === 200 ? r.text() : r.status; };
    expect(await Promise.all(list.map((v) => pic(v.picture!)))).toEqual(['pic third', 'pic second', 'pic first']);
    expect(await pic(list[2]!.picture!, null)).toBe(401);
    w.raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_2', 'b@x.example', 'B', '', 1)").run();
    w.raw.prepare("UPDATE pages SET made_by = 'g_2' WHERE id = ?").run(id);
    expect(await pic(list[2]!.picture!)).not.toBe('pic first');
  });

  it('is shot by the clock for a page changed before pictures were kept', async () => {
    const w = world({ phone: 0, rest: 0 }), id = await made(w);
    await w.rest();
    await w.timed(() => updatePage(w.env, 'g_1', id, { html: html('Two') }));
    await w.rest();
    w.raw.prepare('UPDATE page_versions SET shot = NULL').run();
    shoot(w, id, 'now');
    expect((await versions(w, id)).at(-1)!.picture).toBeUndefined();
    // The box answers a front: asked its picture, still or not, and its picture again (src/make/critic.ts frontOf).
    const CSIDE = { fetch: async () => Response.json({ outs: [{ ok: true, outputs: [true, '/9j/' + 'A'.repeat(8000), true, '/9j/' + 'B'.repeat(8000)] }] }) };
    const { out } = await w.timed(() => firstMissing(Object.assign({}, w.env, { CSIDE }) as never));
    expect([out.shot, out.failed]).toEqual([[id], []]);
    expect((await w.web((await versions(w, id)).at(-1)!.picture!)).status).toBe(200);
    expect((await w.timed(() => firstMissing(w.env as never))).out.shot).toEqual([]);
  });

  it('goes on to the next page when the box refuses one, and comes back to that one a day later', async () => {
    const w = world({ phone: 0, rest: 0 }), ids: string[] = [];
    for (const word of ['One', 'Three']) {
      const id = ((await w.put({ title: word, html: html(word) })).out[0] as { id: string }).id;
      await w.rest();
      await w.timed(() => updatePage(w.env, 'g_1', id, { html: html(word + ' again') }));
      await w.rest();
      shoot(w, id, 'now');
      ids.push(id);
    }
    w.raw.prepare('UPDATE page_versions SET shot = NULL').run();
    const order = (w.raw.prepare('SELECT id FROM pages ORDER BY updated_at DESC').all() as { id: string }[]).map((r) => r.id);
    let refuse = true;
    const CSIDE = { fetch: async () => { if (refuse) { refuse = false; return new Response('no', { status: 500 }); } return Response.json({ outs: [{ ok: true, outputs: [true, '/9j/' + 'A'.repeat(8000), true, '/9j/' + 'B'.repeat(8000)] }] }); } };
    const env = Object.assign({}, w.env, { CSIDE }) as never, tick = async (at: number) => (await w.timed(() => firstMissing(env, at))).out;
    const now = Date.now();
    expect(await tick(now)).toMatchObject({ shot: [], failed: [order[0]], down: expect.stringContaining('500') });
    expect((await tick(now)).shot).toEqual([order[1]]);
    expect((await tick(now + 25 * 3600_000)).shot).toEqual([order[0]]);
    expect(new Set(order)).toEqual(new Set(ids));
  });
});
