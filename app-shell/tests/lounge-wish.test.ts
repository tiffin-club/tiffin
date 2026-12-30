import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pagesOf, updatePage } from '../src/page/bundle.js';
import { checkPage } from '../src/page/checks.js';
import { fakeClock, html, world } from './look-world.js';

/* Sending a page to the Lounge from the app: it goes there once its look has passed, and by itself when it does (src/page/checks.ts wishLounge). */
beforeEach(fakeClock);
afterEach(() => { vi.useRealTimers(); });
type W = ReturnType<typeof world>;
const made = async (w: W): Promise<string> => ((await w.put()).out[0] as { id: string }).id;
const tap = async (w: W, id: string, on = true): Promise<unknown> => (await w.timed(async () => (await w.web(`/api/pages/${id}/lounge`, { method: 'POST', body: JSON.stringify({ on }) })).json())).out;
const mine = async (w: W, id: string) => { const p = (await pagesOf(w.db, 'g_1', '')).find((x) => x.id === id)!; return { lounge: p.lounge, waits: p.waits }; };

describe('a page sent to the Lounge', () => {
  it('goes at once where every screen has played it as it is', async () => {
    const w = world({ phone: 1000, rest: 1000 }), id = await made(w);
    await tap(w, id); await w.rest(); await tap(w, id, false);
    expect([await tap(w, id), await mine(w, id)]).toEqual([{ ok: true, lounge: 'in', spins: true }, { lounge: true, waits: undefined }]);
  });

  it('while its look goes on, waits, and goes there by itself', async () => {
    const w = world({ phone: 1000, rest: 60_000 }), id = await made(w);
    expect(await tap(w, id)).toEqual({ ok: true, lounge: 'waits', spins: true });
    expect([await mine(w, id), w.page(id).lounge_at]).toEqual([{ lounge: undefined, waits: true }, null]);
    await w.rest();
    expect(await mine(w, id)).toEqual({ lounge: true, waits: undefined });
  });

  it('taken back while it waits, does not go', async () => {
    const w = world({ phone: 1000, rest: 60_000 }), id = await made(w);
    await tap(w, id);
    expect(await tap(w, id, false)).toEqual({ ok: true, lounge: 'out' });
    await w.rest();
    expect(await mine(w, id)).toEqual({ lounge: undefined, waits: undefined });
  });

  it('whose look failed is told why, and goes there once a change of it passes', async () => {
    const w = world({ phone: 40_000, rest: 1000, errors: ['x is not defined'] }), id = await made(w);
    expect(await tap(w, id)).toEqual({ ok: true, lounge: 'waits', spins: true }); await w.rest();
    expect(await tap(w, id)).toMatchObject({ ok: true, lounge: 'no', says: [expect.stringContaining('x is not defined')] });
    expect(w.page(id).lounge_at).toBeNull();
    Object.assign(w.b, { phone: 1000, errors: [] });
    await w.timed(() => updatePage(w.env, 'g_1', id, { html: html('Fixed') }));
    await w.rest();
    expect(await tap(w, id)).toEqual({ ok: true, lounge: 'in', spins: true });
  });

  it('kept before any look of it was, is looked at first', async () => {
    const w = world({ phone: 1000, rest: 1000 }), id = await made(w);
    await w.rest();
    w.raw.prepare('DELETE FROM page_checks').run();
    w.raw.prepare('UPDATE page_meta SET unchecked = 1').run();
    expect(await tap(w, id)).toEqual({ ok: true, lounge: 'waits', spins: true });
    expect(w.sent.at(-1)).toEqual({ look: id, delay: 0 });
    await w.timed(() => checkPage(w.env, id));
    expect(await mine(w, id)).toEqual({ lounge: true, waits: undefined });
  });

  it('changed after it was played, is played again as it is now, once, and then goes', async () => {
    const w = world({ phone: 1000, rest: 1000 }), id = await made(w);
    await tap(w, id); await w.rest(); await tap(w, id, false);
    const looks = w.looks();
    for (const word of ['Two', 'Three']) await w.timed(() => updatePage(w.env, 'g_1', id, { html: html(word) }));
    expect([await tap(w, id), w.page(id).lounge_at, w.looks()]).toEqual([{ ok: true, lounge: 'waits', spins: true }, null, looks]);
    await w.rest();
    expect([await mine(w, id), w.looks()]).toEqual([{ lounge: true, waits: undefined }, looks + 1]);
  });
});
