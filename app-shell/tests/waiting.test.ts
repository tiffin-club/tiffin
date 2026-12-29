import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { feed } from '../src/page/feed.js';
import { fakeClock, html, ORIGIN, world } from './look-world.js';

// A change that waits for its owner's word stands first in their Mine (src/page/waiting.ts), and nowhere else.
beforeEach(fakeClock);
afterEach(() => { vi.useRealTimers(); });
type T = { id: string; cover?: string; words?: string; versions?: number; lined?: true; was?: { cover?: string }[]; faces: { cover?: string }[]; waits?: { picture?: string; said?: string; plays: string | null } };

describe('a work whose change waits, in Mine', () => {
  it('stands with that change: its picture, what it says, and one version more, with the one that plays behind it', async () => {
    const w = world({ phone: 1000, rest: 30_000 }), id = ((await w.put({ data: { n: 1 } })).out[0] as { id: string }).id; await w.rest();
    w.raw.prepare('UPDATE pages SET link_gen = 1 WHERE id = ?').run(id);
    const mine = async (): Promise<T> => ((await (await feed(new Request(ORIGIN + '/api/mine/tiffins', { headers: { cookie: 'tf_sess=tok1tok1tok1tok1' } }), w.env))!.json()) as { tiffins: T[] }).tiffins.find((t) => t.id === id)!;
    const was = await mine(); expect(was.waits).toBeUndefined();
    await w.call('update_page', { id, html: html('Two'), change_description: 'Now at night', hold: true }); await w.rest();
    const now = await mine();
    expect(now.waits).toMatchObject({ said: 'Now at night', plays: was.cover ?? null }); expect(now).toMatchObject({ words: 'Now at night', versions: 2, lined: true }); expect(now.was?.[0]).toEqual({ color: expect.any(String), ...(was.cover ? { cover: was.cover } : {}) });
    if (now.waits!.picture) { expect(now.cover).toBe(now.waits!.picture); expect((await w.web(now.waits!.picture, {}, 'maker')).status).toBe(200); expect((await w.web(now.waits!.picture, {}, null)).status).not.toBe(200); }
    expect(now.waits!.picture).toBeTruthy();
  });
});
