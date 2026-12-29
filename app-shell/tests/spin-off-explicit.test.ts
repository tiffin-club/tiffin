import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setSpinsBy } from '../src/page/door.js';
import { openTo } from '../src/page/remix.js';
import { fakeClock, html, world } from './look-world.js';

/*
 * The 30-day review (2026-12-28, p.8): public visibility and spin-offs are two answers ("Everyone" vs "Spin-offs too").
 * The agent asks the person both, sends spin_off explicitly (true only on their yes, false on their no), and where it is
 * left out the person's own setting for new works speaks (people.no_spins, src/page/door.ts). This holds the contract
 * the agent reads and what the three answers do.
 */
beforeEach(fakeClock);
afterEach(() => { vi.useRealTimers(); });
type W = ReturnType<typeof world>;
const post = async (w: W, id: string, what: string, body: object): Promise<unknown> => (await w.timed(async () => (await w.web(`/api/pages/${id}/${what}`, { method: 'POST', body: JSON.stringify(body) })).json())).out;
const other = async (w: W, id: string): Promise<boolean> => (await openTo({ DB: w.db } as never, 'someone', id)) !== null;
const said = async (w: W, name: string, args: Record<string, unknown>): Promise<string> => (await w.call(name, args)).out.content[0]!.text;

describe('spin_off, the second question', () => {
  it('is described in publish_page and update_page as a question of its own, to send explicitly', async () => {
    const w = world({ phone: 1000, rest: 1000 });
    for (const name of ['publish_page', 'update_page']) {
      const got = await said(w, 'find_capabilities', { kind: 'tools', about: `tools: ${name}` });
      expect(got, name).toContain('Everyone, or Spin-offs too?');
      expect(got, name).toContain('send it explicitly');
      expect(got, name).toContain('new works open to no spin-offs');
      // Read again on every later call: with no condition it sent the agent back to a person who had answered.
      expect(got, name).toContain('unless they have already answered it for this work');
    }
  });

  it('left out, follows the person\'s own setting for new works; their word for one work still opens it', async () => {
    const w = world({ phone: 1000, rest: 60_000 }), id = ((await w.put()).out[0] as { id: string }).id;
    const maker = (w.raw.prepare('SELECT made_by AS by FROM pages WHERE id = ?').get(id) as { by: string }).by;
    await setSpinsBy(w.db, maker, false);
    expect(await post(w, id, 'lounge', { on: true })).toEqual({ ok: true, lounge: 'waits', spins: false });
    await w.rest();
    expect([await other(w, id), await said(w, 'page_status', { id })]).toEqual([false, expect.stringContaining('Everyone, or Spin-offs too?')]);
    expect(await post(w, id, 'remixable', { on: true })).toEqual({ ok: true, on: true });
    expect(await other(w, id)).toBe(true);
  });

  it('a no said by the agent (spin_off: false) is the maker\'s word: off in the Lounge and after', async () => {
    const w = world({ phone: 1000, rest: 1000 }), id = ((await w.put({ personal: [], lounge: true, spin_off: false })).out[0] as { id: string }).id;
    await w.rest();
    expect([await other(w, id), await said(w, 'page_status', { id })]).toEqual([false, expect.stringContaining('spin-offs: off')]);
    await post(w, id, 'lounge', { on: false }); await post(w, id, 'lounge', { on: true });
    expect(await other(w, id)).toBe(false);
  });

  it('said yes to for a work that stays in Mine, is told as on in the answer that puts it up', async () => {
    const w = world({ phone: 1000, rest: 1000 }, { VAULT_SECRET: btoa('7'.repeat(32)) }), remix = async (more: object, n: number): Promise<[string | undefined, number]> => {
      const r = await said(w, 'publish_page', { subject: 'Tides', title: `Tides ${n}`, html: html(`tide ${n}`), personal: [], model: 'claude-opus-5-6', ...more });
      return [/^remix: .*$/m.exec(r)?.[0], (w.raw.prepare('SELECT remix_ok AS ok FROM pages WHERE id = ?').get(/id: (pg_[a-z0-9]+)/.exec(r)![1]!) as { ok: number }).ok];
    };
    const mine = { keep_in_mine: 'only by the link' }, copy = 'may make a spin-off (a copy of its code, files and data, in their own name); update_page spin_off false turns it off';
    expect(await remix({ ...mine, spin_off: true }, 1)).toEqual([`remix: on — whoever has the link ${copy}`, 1]);
    expect(await remix({ private: true, spin_off: true }, 2)).toEqual([`remix: on — whoever is given a link to it later ${copy}`, 1]);
    expect(await remix(mine, 3)).toEqual(['remix: off — no one else may make a spin-off of it', 0]);
    expect(await remix({ ...mine, spin_off: false }, 4)).toEqual(['remix: off — no one else may make a spin-off of it', 0]);
  });

  it('a yes said by the agent (spin_off: true) opens it on the maker\'s word, even for a person who chose no', async () => {
    const w = world({ phone: 1000, rest: 60_000 }), id = ((await w.put()).out[0] as { id: string }).id;
    const maker = (w.raw.prepare('SELECT made_by AS by FROM pages WHERE id = ?').get(id) as { by: string }).by;
    await setSpinsBy(w.db, maker, false);
    await post(w, id, 'lounge', { on: true }); await w.rest();
    expect([await other(w, id), await said(w, 'page_status', { id })]).toEqual([false, expect.stringContaining('spin-offs: off')]);
    const r = await said(w, 'update_page', { id, spin_off: true });
    expect(r).toContain('spin-offs are on');
    expect([await other(w, id), await said(w, 'page_status', { id })]).toEqual([true, expect.stringContaining('spin-offs: on')]);
  });

  it('is asked until the person has answered for this work, and never again after', async () => {
    const w = world({ phone: 1000, rest: 1000 }, { LOUNGE_BY_ITSELF: 'on' }), id = ((await w.put()).out[0] as { id: string }).id;
    await w.rest();
    const asks = 'Everyone, or Spin-offs too?', done = 'do not ask them again';
    w.raw.prepare('UPDATE pages SET lounge_at = 5 WHERE id = ?').run(id); // there from before, and nobody asked
    expect(await said(w, 'page_status', { id })).toContain(asks);
    for (const on of [false, true]) {
      await said(w, 'update_page', { id, spin_off: on });
      const r = await said(w, 'page_status', { id });
      expect(r, String(on)).toContain(`spin-offs: ${on ? 'on' : 'off'}`);
      expect(r, String(on)).not.toContain(asks);
      expect(r, String(on)).toContain(`spin_off ${!on}`); // and how to turn it, where they change their mind
      // Sent to the Lounge again: the agent tells them how it stands, and asks nothing.
      await post(w, id, 'lounge', { on: false });
      const again = await said(w, 'update_page', { id, lounge: true });
      expect(again, String(on)).not.toContain(asks);
      expect(again, String(on)).toContain(done);
    }
  });

  it('a publish answer asks the question as it tells the person', async () => {
    const w = world({ phone: 1000, rest: 1000 });
    const r = await said(w, 'publish_page', { subject: 'Banff', title: 'Banff', html: html(), personal: [], lounge: true });
    expect(r).toContain('spin-offs: on');
    expect(r).toContain('Everyone, or Spin-offs too?');
  });
});
