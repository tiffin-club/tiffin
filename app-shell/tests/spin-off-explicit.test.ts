import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setSpinsBy } from '../src/page/door.js';
import { openTo } from '../src/page/remix.js';
import { fakeClock, html, world } from './look-world.js';

/*
 * Public visibility and spin-offs are two answers, said apart (the 30-day review, 2026-12-28). Neither is a question any more
 * (owner, 2026-12-29: a new work is public by default, and its maker opts out): the agent leaves both out, tells the person
 * how the work stands and how to turn it, and sends spin_off only on their own word for this work. Left out, the person's own
 * setting for new works speaks (people.no_spins, src/page/door.ts). This holds the contract the agent reads and what the three
 * answers do.
 */
beforeEach(fakeClock);
afterEach(() => { vi.useRealTimers(); });
type W = ReturnType<typeof world>;
const post = async (w: W, id: string, what: string, body: object): Promise<unknown> => (await w.timed(async () => (await w.web(`/api/pages/${id}/${what}`, { method: 'POST', body: JSON.stringify(body) })).json())).out;
const other = async (w: W, id: string): Promise<boolean> => (await openTo({ DB: w.db } as never, 'someone', id)) !== null;
const said = async (w: W, name: string, args: Record<string, unknown>): Promise<string> => (await w.call(name, args)).out.content[0]!.text;

describe('spin_off, said apart from who can see it', () => {
  it('is described in publish_page and update_page as something to leave out, with what it then is', async () => {
    const w = world({ phone: 1000, rest: 1000 });
    for (const name of ['publish_page', 'update_page']) {
      const got = await said(w, 'find_capabilities', { kind: 'tools', about: `tools: ${name}` });
      expect(got, name).toContain('Leave it out and ask nothing');
      expect(got, name).toContain('on for a new work, by its link or in the Lounge');
      expect(got, name).toContain('new works open to no spin-offs');
      expect(got, name).toContain('only on their own word for this work');
    }
  });

  it('left out, follows the person\'s own setting for new works; their word for one work still opens it', async () => {
    const w = world({ phone: 1000, rest: 60_000 }), id = ((await w.put()).out[0] as { id: string }).id;
    const maker = (w.raw.prepare('SELECT made_by AS by FROM pages WHERE id = ?').get(id) as { by: string }).by;
    await setSpinsBy(w.db, maker, false);
    expect(await post(w, id, 'lounge', { on: true })).toEqual({ ok: true, lounge: 'waits', spins: false });
    await w.rest();
    expect([await other(w, id), await said(w, 'page_status', { id })]).toEqual([false, expect.stringContaining('spin-offs: off')]);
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
      const r = await said(w, 'publish_page', { subject: 'Tides', title: `Tides ${n}`, html: html(`tide ${n}`), personal: [], model: 'unknown', ...more });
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

  it('is told as it stands, with how to turn it, before and after the person says a word of it', async () => {
    const w = world({ phone: 1000, rest: 1000 }, { LOUNGE_BY_ITSELF: 'on' }), id = ((await w.put()).out[0] as { id: string }).id;
    await w.rest();
    w.raw.prepare('UPDATE pages SET lounge_at = 5 WHERE id = ?').run(id); // there from before
    expect(await said(w, 'page_status', { id })).toMatch(/spin-offs: off\..*spin_off true/);
    for (const on of [false, true]) {
      await said(w, 'update_page', { id, spin_off: on });
      expect(await said(w, 'page_status', { id }), String(on)).toMatch(new RegExp(`spin-offs: ${on ? 'on' : 'off'}\\..*spin_off ${!on}`));
      await post(w, id, 'lounge', { on: false });
      await said(w, 'update_page', { id, lounge: true }); await w.rest();
      expect(await said(w, 'page_status', { id }), String(on)).toContain(`spin-offs: ${on ? 'on' : 'off'}`);
    }
  });
});

/** What an agent makes a choice for the person of: a question before, or two buttons to choose between. */
const ASKS = /Everyone, or Spin-offs too|ask (?:the person|them) (?:first|separately|whether|")|want me to|send (?:it|this) to the lounge\?/i;
describe('a new work is public by default, and nobody is asked first', () => {
  const work = (more: object): Record<string, unknown> => ({ subject: 'Tides', title: `Tides ${JSON.stringify(more).length}`, html: html('tide'), model: 'unknown', ...more });
  for (const [where, more] of [['where works go to the Lounge by themselves', { LOUNGE_BY_ITSELF: 'on' }], ['where they do not', {}]] as const) {
    const place = () => world({ phone: 1000, rest: 1000 }, { VAULT_SECRET: btoa('7'.repeat(32)), ...more });
    it(`${where}: the tools an agent reads put no question`, async () => {
      const w = place();
      for (const name of ['publish_page', 'update_page', 'set_page_data']) expect(await said(w, 'find_capabilities', { kind: 'tools', about: `tools: ${name}` }), name).not.toMatch(ASKS);
    });
    it(`${where}: no answer to an upload, nor its status, puts one`, async () => {
      const w = place();
      for (const args of [{}, { personal: ['name'] }, { personal: [], lounge: true }, { lounge: false }, { private: true }, { keep_in_mine: 'for me' }, { spin_off: false }]) {
        const r = await said(w, 'publish_page', work(args)), id = /id: (pg_[a-z0-9]+)/.exec(r)![1]!;
        expect(r, JSON.stringify(args)).not.toMatch(ASKS);
        expect(await said(w, 'page_status', { id }), JSON.stringify(args)).not.toMatch(ASKS);
      }
    });
  }

  it('on its way by itself, the person is told, and is offered no choice between the Lounge and Mine', async () => {
    const w = world({ phone: 1000, rest: 1000 }, { LOUNGE_BY_ITSELF: 'on' }), r = await said(w, 'publish_page', work({ personal: [] }));
    expect(r).toMatch(/lounge: in ten minutes, by itself\..*Tell the person so in a few words, and ask nothing.*one press on the card here or in tiffin stops it/);
  });

  it('held for what may be in it, the card has the press, and the agent makes none of its own', async () => {
    const w = world({ phone: 1000, rest: 1000 }, { LOUNGE_BY_ITSELF: 'on' }), r = await said(w, 'publish_page', work({ personal: ['name'] }));
    expect(r).toMatch(/lounge: no\. It stays in their Mine: it may hold somebody's name\..*one press on the card here or in tiffin sends it\. Ask nothing/);
  });
});
