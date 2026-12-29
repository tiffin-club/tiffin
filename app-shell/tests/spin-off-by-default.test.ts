import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setSpinsBy } from '../src/page/door.js';
import { openTo } from '../src/page/remix.js';
import { fakeClock, html, world } from './look-world.js';

/*
 * Owner 2026-12-29: a new work lets others make spin-offs of it unless its maker says no. One on its way to the Lounge was
 * open as it got there (door.ts); one put up where works do not go by themselves was shut, and the agent was told "remix: off"
 * of a work nobody had said a word about. What is kept back stays shut: private, kept in Mine, or with something of somebody's own.
 */
beforeEach(fakeClock);
afterEach(() => { vi.useRealTimers(); });
const SECRET = { VAULT_SECRET: btoa('7'.repeat(32)) };
const place = (more: Record<string, unknown> = {}) => {
  const w = world({ phone: 1000, rest: 1000 }, { ...SECRET, ...more });
  let n = 0;
  const up = async (args: Record<string, unknown> = {}, body = `tide ${++n}`) => {
    const r = (await w.call('publish_page', { subject: 'Tides', title: `Tides ${++n}`, html: html(body), model: 'claude-opus-5-6', ...args })).out.content[0]!.text, id = /id: (pg_[a-z0-9]+)/.exec(r)![1]!;
    const row = w.raw.prepare('SELECT remix_ok AS ok, remix_asked_at IS NOT NULL AS said FROM pages WHERE id = ?').get(id) as { ok: number; said: number };
    return { id, remix: /^remix: (on|off)/m.exec(r)?.[1], who: /^remix: on — (.*?) may/m.exec(r)?.[1], key: /[?&]k=([^\s&]+)/.exec(r)?.[1] ?? null, ...row };
  };
  const other = async (id: string, key: string | null): Promise<boolean> => (await openTo({ DB: w.db, ...SECRET } as never, 'someone', id, key)) !== null;
  return { w, up, other };
};

describe('a new work, where nobody said a word of spin-offs', () => {
  it('is open to whoever has its link, and to nobody without it', async () => {
    const { up, other } = place(), a = await up();
    expect(a).toMatchObject({ remix: 'on', who: 'whoever has the link', ok: 1, said: 0 });
    expect([await other(a.id, a.key), await other(a.id, null)]).toEqual([true, false]);
  });

  it('stays shut where it is kept back, or holds something of somebody\'s own', async () => {
    const { up, other } = place();
    for (const [why, args, body] of [
      ['private', { private: true }], ['kept in Mine, in their words', { keep_in_mine: 'just for me' }], ['a no', { spin_off: false }],
      ['what its agent saw', { personal: ['name'] }], ['a word of it that cannot be read', { personal: ['whatever'] }],
      ['an address to write to', {}, 'Write to mina.park@harbourmail.net'],
    ] as [string, Record<string, unknown>, string?][]) {
      const a = await up(args, body);
      expect([a.remix, a.ok, await other(a.id, a.key)], why).toEqual(['off', 0, false]);
    }
  });

  it('follows the maker\'s own settings for new works', async () => {
    const { w, up } = place();
    await setSpinsBy(w.db, 'g_1', false);
    expect((await up()).ok).toBe(0);
    await setSpinsBy(w.db, 'g_1', true);
    w.raw.prepare("UPDATE people SET only_me = 1 WHERE id = 'g_1'").run();
    expect((await up()).ok).toBe(0);
  });

  it('is not opened by a change where it was shut before', async () => {
    const { w, up } = place(), a = await up();
    w.raw.prepare('UPDATE pages SET remix_ok = 0 WHERE id = ?').run(a.id); // one from before this
    await w.call('update_page', { id: a.id, html: html('ebb') });
    expect(w.raw.prepare('SELECT remix_ok AS ok FROM pages WHERE id = ?').get(a.id)).toEqual({ ok: 0 });
  });

  it('on its way to the Lounge by itself, opens as it gets there and not before', async () => {
    const { up, other } = place({ LOUNGE_BY_ITSELF: 'on' }), a = await up();
    expect([a.remix, a.ok, await other(a.id, a.key)]).toEqual(['on', 0, false]);
  });
});
