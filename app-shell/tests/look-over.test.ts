import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { played } from '../src/make/inspect.js';
import { updatePage } from '../src/page/bundle.js';
import { checksDue, lookOn, wishLounge } from '../src/page/checks.js';
import { change } from '../src/page/confirm.js';
import { shareCopy } from '../src/page/copy.js';
import { fakeClock, html, world } from './look-world.js';

/*
 * A page looked at before it is sent, as preview_page does, and sent as it was: that look is its look (src/make/inspect.ts `reused`),
 * so none goes on after the answer. What it found is written for the page's maker (src/page/checks.ts lookOn) as of any other.
 */
beforeEach(fakeClock);
afterEach(() => { vi.useRealTimers(); });
const FOUND = { fixes: ['WIDE_COLUMN'], look: { is: 'passed', on: { phone: 'fix', tablet: 'fix', web: 'ok' } } };
/** A place where both pages have been looked at. */
const seen = async (): Promise<ReturnType<typeof world>> => { const w = world({ phone: 100, rest: 100, late: 'WIDE_COLUMN' }); for (const h of [html(), html('Night')]) await w.timed(() => played(w.env as never, 'g_1', h, [])); return w; };
const up = async (w: ReturnType<typeof world>): Promise<string> => ((await w.put()).out[0] as { id: string }).id;
const send = (w: ReturnType<typeof world>, id: string, by: string) => w.timed(() => updatePage(w.env as never, 'g_1', id, { html: html('Night') }, fetch, by)).then((r) => r.out as unknown as [{ yours?: true; next?: string }]);

describe('a page sent as it was looked at', () => {
  it('is told what one is that is played once the Lounge is wanted', async () => {
    const w = world({ phone: 100, rest: 60_000, late: 'WIDE_COLUMN' }), id = await up(w);
    expect(await lookOn(w.db, id)).toEqual({}); await w.timed(() => wishLounge(w.env as never, id));
    expect(await lookOn(w.db, id)).toMatchObject({ look: { is: 'waiting' } }); await w.rest(); expect(await lookOn(w.db, id)).toEqual(FOUND);
  });
  it('has that look told, and nothing of it waits', async () => {
    const w = await seen(), id = await up(w);
    expect([w.row(id)?.state, await lookOn(w.db, id)]).toEqual(['passed', FOUND]);
    await w.rest(); const n = w.n.calls; await checksDue(w.env as never); expect(w.n.calls).toBe(n); expect(await wishLounge(w.env as never, id)).toEqual({ lounge: 'in' });
  });
  it('so has a change that takes the page’s place at once', async () => {
    const w = await seen(), id = await up(w); w.raw.prepare('DELETE FROM page_checks').run();
    await send(w, id, 'person'); expect(await lookOn(w.db, id)).toEqual(FOUND);
  });
  it('and one that waits for its maker (hold true), still once they keep it', async () => {
    const w = await seen(), id = await up(w); await shareCopy(w.env as never, 'g_1', id);
    const [out] = await w.timed(() => updatePage(w.env as never, 'g_1', id, { html: html('Night'), hold: true }, fetch, 'app:Claude')).then((r) => r.out as unknown as [{ yours?: true; next?: string }]);
    expect([out.yours, await lookOn(w.db, id)]).toEqual([true, {}]);
    await w.timed(() => change(w.env as never, id, { change: out.next, do: 'keep' }, '')); expect(await lookOn(w.db, id)).toEqual(FOUND);
  });
  it('is said to have none where nothing looked', async () => {
    const w = world({ phone: 100, rest: 100 }); (w.env as { CSIDE?: unknown }).CSIDE = undefined;
    const id = await up(w); expect([w.row(id), await lookOn(w.db, id)]).toEqual([undefined, {}]);
  });
});
