import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openPage, pageAction } from '../src/connector/card.js';
import { goNow, onlyMe, setOnlyMe, WAIT_MS } from '../src/page/byitself.js';
import { ARM_MS, FIRST_MS, TEN, armed, minsOf, onlyYours, reads, ringOf, told, whereSays, type Stand } from '../web/src/stands.js';
import { fakeClock, html, ORIGIN, world } from './look-world.js';

/* One button says where a work stands to the Lounge, and is the one place it is changed: held on its way, it goes on from there. */
describe('who can open a work of theirs, in what it is (web/src/Beside.tsx)', async () => {
  // The tests' own types have no JSX: it is read as it runs.
  const { reachSays } = (await import(/* @vite-ignore */ new URL('../web/src/Beside.tsx', import.meta.url).href)) as { reachSays: (r: { at: 0 | 1 | 2; yours?: true }, reached?: number) => string };
  it('says of a change that waits what the switch on it and Mine say, never what the others have', () => {
    expect([reachSays({ at: 2, yours: true }), reachSays({ at: 1, yours: true }), reachSays({ at: 0, yours: true })]).toEqual(['New version, only you', 'New version, only you', 'Only you']);
  });
  it('and of the work itself how far it is open', () => {
    expect([reachSays({ at: 2 }), reachSays({ at: 2 }, 3), reachSays({ at: 1 }), reachSays({ at: 0 })]).toEqual(['Everyone', 'Spin-offs too', 'Link', 'Only you']);
  });
});

describe('what the button says and does', () => {
  it('is worded by where it stands', () => {
    const now = 1_000_000, at = now + 8.2 * 60_000;
    expect(reads({ st: 'goes', at }, now)).toEqual({ says: 'Lounge', more: 'in 9 min', alt: '', label: 'Goes to the Lounge in 9 min. Hold it' });
    expect(reads({ st: 'rest', left: 5000 }, now)).toEqual({ says: 'Held', more: '', alt: '', label: 'Held, not in the Lounge. Let it go on' });
    expect(reads({ st: 'in' }, now)).toEqual({ says: 'In the Lounge', more: '', alt: 'Take out', label: 'In the Lounge, everyone can play it. Take out' });
    expect(reads({ st: 'held', why: 'A name' }, now)).toEqual({ says: 'Held', more: 'A name', alt: 'To the Lounge', label: 'Held, not in the Lounge, A name. To the Lounge' });
    // Sent, and its check is not in: no time is made up for it.
    expect(reads({ st: 'goes' }, now)).toMatchObject({ says: 'Lounge', more: '', label: 'Goes to the Lounge. Hold it' });
  });
  it('counts whole minutes, and never none', () => { expect([minsOf(TEN), minsOf(60_001), minsOf(60_000), minsOf(3)]).toEqual([10, 2, 1, 1]); });
  it('one press holds and lets go on; in and held say first what they would do, for four seconds', () => {
    expect([FIRST_MS, ARM_MS]).toEqual([300, 4000]);
    const press = (s: Stand, since: number | null) => armed(s, since);
    expect([press({ st: 'goes', at: 1 }, null), press({ st: 'rest', left: 1 }, null)]).toEqual(['hold', 'on']);
    expect([press({ st: 'in' }, null), press({ st: 'in' }, 200), press({ st: 'in' }, 301), press({ st: 'held' }, 301)]).toEqual(['arm', 'arm', 'out', 'send']);
  });
  it('its ring stands as far as the time has gone', () => {
    expect(ringOf({ st: 'goes', at: TEN / 2 }, 0)).toEqual({ q: .5, dl: -TEN / 2 });
    expect(ringOf({ st: 'rest', left: TEN / 4 }, 0)).toEqual({ q: .75, dl: 0 });
    expect(ringOf({ st: 'in' }, 0)).toEqual({ q: 1, dl: 0 });
  });
  it('is told in Mine while it is on its way, or held with something seen in it; never of a work that is in, nor of one its maker keeps', () => {
    expect([{ st: 'goes', at: 5 }, { st: 'goes' }, { st: 'rest', left: 1 }, { st: 'held', why: 'A name' }].map((s) => told(s as Stand))).toEqual([true, true, true, true]);
    expect([{ st: 'in' }, { st: 'held' }].map((s) => told(s as Stand))).toEqual([false, false]);
  });
  it('stands under the first work as a line of small words, a whole tap high and with nothing filled behind it', () => {
    const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8'), rule = /^:is\(\.pile-where, \.maker\) \.whr \{([^}]*)\}/m.exec(css)?.[1] ?? '';
    expect(rule).toMatch(/height: 44px;/); expect(rule).toMatch(/font-size: var\(--fs-2\);/); expect(rule).not.toMatch(/background/);
  });
  it('a change that waits is told as a new version, never as if the work itself were hidden', () => {
    expect([onlyYours({ open: true }, true), onlyYours({ open: false }, true), onlyYours({ open: false }, undefined)]).toEqual(['New version, only you', 'Only you', 'Only you']);
  });
  it('one work stands in one place', () => {
    expect(whereSays({ in: true, goes: 5 })).toEqual({ st: 'in' });
    expect(whereSays({ goes: 5 })).toEqual({ st: 'goes', at: 5 });
    expect(whereSays({ waits: true })).toEqual({ st: 'goes' });
    expect(whereSays({ rest: 7 })).toEqual({ st: 'rest', left: 7 });
    expect(whereSays({ asks: ['name'] })).toEqual({ st: 'held', why: 'A name' });
    expect(whereSays({})).toEqual({ st: 'held' });
  });
});

describe('held on its way, and let go on', () => {
  beforeEach(fakeClock);
  afterEach(() => { vi.useRealTimers(); });
  type W = ReturnType<typeof world>;
  const MIN = 60_000, place = (): W => world({ phone: 1000, rest: 1000 }, { LOUNGE_BY_ITSELF: 'on' });
  let nth = 0;
  const put = async (w: W): Promise<string> => { nth += 1; const { out } = await w.call('publish_page', { subject: 'Tides', title: `Tides ${nth}`, html: html(`Tides ${nth}`), personal: [] }); await w.rest(); return out.structuredContent!.page as string; };
  const post = (w: W, id: string, body: object) => w.timed(async () => { const r = await w.web(`/api/pages/${id}/lounge`, { method: 'POST', body: JSON.stringify(body) }); return { status: r.status, ...(await r.json()) as object } as Record<string, unknown>; }).then((r) => r.out);
  const mine = (w: W, id: string) => w.timed(async () => { const { pagesOf } = await import('../src/page/bundle.js'); return (await pagesOf(w.db, 'g_1', '')).find((p) => p.id === id)!; }).then((r) => r.out);
  const pass = (ms: number): void => { vi.setSystemTime(Date.now() + ms); };
  const isIn = (w: W, id: string): boolean => w.page(id).lounge_at !== null;
  const near = (n: unknown, ms: number): void => { expect(Math.abs(Number(n) - ms)).toBeLessThan(5000); };

  it('goes on with the time it had left, and goes then, not before', async () => {
    const w = place(), id = await put(w);
    pass(4 * MIN); await post(w, id, { on: false }); near((await mine(w, id)).rest, 6 * MIN); expect((await mine(w, id)).goes).toBeUndefined();
    pass(60 * MIN); expect(await goNow(w.env, id)).toBeNull(); near((await mine(w, id)).rest, 6 * MIN);
    const r = await post(w, id, { on: true, by_itself: true }); expect(r).toMatchObject({ ok: true, lounge: 'goes' }); near(r.left, 6 * MIN); near((await mine(w, id)).goes, 6 * MIN);
    pass(5 * MIN); expect(await goNow(w.env, id)).toBeNull(); expect(isIn(w, id)).toBe(false);
    pass(2 * MIN); await w.timed(() => goNow(w.env, id)); await w.rest(); expect(isIn(w, id)).toBe(true);
  });
  it('is not let go on by anyone else, nor where it changed while it was held, was in the Lounge, was never on its way, or their works stay in Mine', async () => {
    const w = place(), id = await put(w), again = { on: true, by_itself: true };
    expect((await post(w, id, again)).status).toBe(409);
    await post(w, id, { on: false }); pass(1000);
    w.raw.prepare('UPDATE pages SET updated_at = ? WHERE id = ?').run(Date.now(), id);
    expect((await mine(w, id)).rest).toBeUndefined(); expect((await post(w, id, again)).status).toBe(409);
    const b = await put(w); await post(w, b, { on: false }); await setOnlyMe(w.db, 'g_1', true); expect(await onlyMe(w.db, 'g_1')).toBe(true); expect((await post(w, b, again)).status).toBe(409); await setOnlyMe(w.db, 'g_1', false);
    const c = await put(w); pass(WAIT_MS); await w.timed(() => goNow(w.env, c)); await w.rest(); expect(isIn(w, c)).toBe(true); await post(w, c, { on: false }); expect((await mine(w, c)).rest).toBeUndefined(); expect((await post(w, c, again)).status).toBe(409); expect(isIn(w, c)).toBe(false);
  });
  it('the card in the chat holds it and lets it go on by the same button', async () => {
    const w = place(), id = await put(w), env = { ...(w.env as object), APP_ORIGIN: ORIGIN } as never;
    pass(MIN);
    const held = (await w.timed(() => pageAction(env, 'g_1', id, { lounge: false }, ''))).out as Record<string, unknown>; expect(held.lounge).toBe('rest'); near(held.left, 9 * MIN);
    const on = (await w.timed(() => pageAction(env, 'g_1', id, { lounge: true, by_itself: true }, ''))).out as Record<string, unknown>; expect(on.lounge).toBe('goes'); near(on.left, 9 * MIN);
    expect(((await w.timed(() => openPage(env, 'g_1', id, ORIGIN, ''))).out as unknown as Record<string, unknown>).lounge).toBe('goes');
  });
});
