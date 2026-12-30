import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { patchData } from '../src/page/bundle.js';
import { goNow, WAIT_MS } from '../src/page/byitself.js';
import { fakeClock, html, world } from './look-world.js';
import { pressKeep } from './press-keep.js';

/*
 * A work its maker's agent brings every day (owner 2026-12-27): a day with something of somebody's own in it stays with them, everyone else
 * has the last day's, and the next one with none goes out by itself (src/page/bundle.ts patchData). Every work here is made up.
 */
beforeEach(fakeClock);
afterEach(() => { vi.useRealTimers(); });
type W = ReturnType<typeof world>;
const place = (): W => world({ phone: 1000, rest: 1000 }, { LOUNGE_BY_ITSELF: 'on' });
const CALL = 'Call me on 010-2345-6789';
/** A work in the Lounge: by itself, or sent by its maker. */
async function up(w: W, how: 'went' | 'sent', title = 'Morning', data: unknown = { note: 'clear skies' }, personal: string[] = []): Promise<string> {
  const { out } = await w.call('publish_page', { subject: title, title, html: html(title), data, personal, ...(how === 'sent' ? { lounge: true } : {}) }); await w.rest();
  const id = out.structuredContent!.page as string;
  if (how === 'went') await w.timed(async () => { vi.setSystemTime(Date.now() + WAIT_MS); return goNow(w.env, id); });
  await w.rest();
  expect(isIn(w, id)).toBe(true);
  return id;
}
const isIn = (w: W, id: string): boolean => w.page(id).lounge_at !== null;
const day = async (w: W, id: string, data: unknown, more: object = {}) => { const { out } = await w.call('set_page_data', { id, data, ...more }); await w.rest(); return out.content.map((c) => c.text).join('\n'); };
/** What a page plays with: for its maker, and for anyone. */
const seen = async (w: W, id: string): Promise<unknown[]> => Promise.all((['maker', null] as const).map(async (who) => ((await (await w.web(`/api/pages/${id}/load`, {}, who)).json()) as { data: unknown }).data));

describe('a day with something of somebody\'s own in it', () => {
  it('stays with its maker, and everyone else has the last one, whoever sent the work to the Lounge', async () => {
    for (const how of ['went', 'sent'] as const) {
      const w = place(), id = await up(w, how), said = await day(w, id, { note: CALL });
      expect(await seen(w, id)).toEqual([{ note: CALL }, { note: 'clear skies' }]);
      expect([isIn(w, id), said.includes('for the person alone'), said.includes(CALL)]).toEqual([true, true, false]);
    }
  });
  it('is known by what the agent says of it too, and by a word that cannot be read', async () => {
    const w = place(), id = await up(w, 'sent');
    for (const personal of [['health'], ['something']]) {
      expect(await day(w, id, { note: 'rest today' }, { personal })).toContain('for the person alone');
      expect(await seen(w, id)).toEqual([{ note: 'rest today' }, { note: 'clear skies' }]);
    }
  });
  it('gives way to the next, which goes to everyone where it has none', async () => {
    const w = place(), id = await up(w, 'went');
    await day(w, id, { note: CALL }); await day(w, id, { note: CALL + ', or later' });
    expect(await seen(w, id)).toEqual([{ note: CALL + ', or later' }, { note: 'clear skies' }]);
    expect(await day(w, id, { note: 'rain' }, { personal: [] })).toContain('up to date');
    expect(await seen(w, id)).toEqual([{ note: 'rain' }, { note: 'rain' }]);
    expect([...w.kept.keys()].filter((k) => k.startsWith('next/'))).toEqual([]);
  });
  it('is shown to everyone on its maker\'s word, for that day alone', async () => {
    for (const how of ['went', 'sent'] as const) {
      const w = place(), id = await up(w, how);
      await day(w, id, { note: CALL }); await w.timed(() => pressKeep(w.env, id)); await w.rest();
      expect([await seen(w, id), isIn(w, id)]).toEqual([[{ note: CALL }, { note: CALL }], true]);
      await day(w, id, { note: CALL + ' tomorrow' });
      expect(await seen(w, id)).toEqual([{ note: CALL + ' tomorrow' }, { note: CALL }]);
    }
  });
  it('is kept so of a clock\'s refill, which leaves an agent\'s day and its maker\'s changes as they are', async () => {
    const w = place(), a = await up(w, 'went');
    await w.timed(() => patchData(w.env, 'g_1', a, { note: CALL }, 'pipe'));
    expect([await seen(w, a), isIn(w, a)]).toEqual([[{ note: CALL }, { note: 'clear skies' }], true]);
    const b = await up(w, 'went', 'Evening');
    await day(w, b, { note: CALL }); await w.timed(() => patchData(w.env, 'g_1', b, { note: 'wind' }, 'pipe'));
    expect(await seen(w, b)).toEqual([{ note: CALL }, { note: 'wind' }]);
    await w.timed(() => patchData(w.env, 'g_1', b, { note: CALL + ' too' }, 'pipe'));
    expect([await seen(w, b), isIn(w, b)]).toEqual([[{ note: CALL }, { note: 'wind' }], true]);
  });
});

describe('what is not such a day', () => {
  it('goes up as it did: what the work had in it as its maker sent it, and a work that is not in the Lounge', async () => {
    const w = place(), had = await up(w, 'sent', 'Contact', { note: 'Call 010-9999-8888' }, ['contact']);
    expect(await day(w, had, { note: CALL })).toContain('up to date');
    expect(await seen(w, had)).toEqual([{ note: CALL }, { note: CALL }]);
    const { out } = await w.call('publish_page', { subject: 'Mine', title: 'Mine', html: html('Mine'), data: { note: 'a' }, keep_in_mine: 'keep it to me' }); await w.rest();
    const id = out.structuredContent!.page as string;
    expect(await day(w, id, { note: CALL })).toContain('up to date');
    expect((await seen(w, id))[0]).toEqual({ note: CALL });
  });
  it('is a change its maker already has waiting: the data goes with that one', async () => {
    const w = place(), id = await up(w, 'sent');
    await w.call('update_page', { id, html: html('Morning, calmer'), change_description: 'calmer' }); await w.rest();
    await day(w, id, { note: CALL });
    expect(await seen(w, id)).toEqual([{ note: CALL }, { note: 'clear skies' }]);
  });
});
