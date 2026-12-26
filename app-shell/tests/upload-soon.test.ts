import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { askCheck, checkPage, checksDue, OWN_MS, TAKE_UP_S } from '../src/page/checks.js';
import { revertPage, toLounge, updatePage } from '../src/page/bundle.js';
import { COVER_NAME } from '../src/page/covers.js';
import { metered } from '../src/make/meter.js';
import { fakeClock, html, world } from './look-world.js';

/*
 * An upload is answered once the phone has said it plays, and after 25 s at the latest; the rest of its look goes on
 * after the answer, and the looks queue takes up what did not end (src/page/checks.ts). Time is faked (look-world.ts).
 */
beforeEach(fakeClock);
afterEach(() => { vi.useRealTimers(); });
type Out = { id: string; checking?: string; lounge?: true; lounge_asked?: true; error?: string };

describe('an upload is answered before its whole look is in', () => {
  it('a phone that takes 40 s: the link within 30 s, "checking", and the result once it is known', async () => {
    const w = world({ phone: 40_000, rest: 5000 }), { out: [m, status], ms } = await w.put(), o = m as Out;
    expect([status, o.checking, ms <= 30_000]).toEqual([200, 'phone', true]);
    expect(w.sent).toEqual([{ look: o.id, delay: TAKE_UP_S }]);
    expect(w.row(o.id)).toEqual({ state: 'waiting', tries: 1, paid: 1, lounge: 0 });
    expect(w.page(o.id).cover).toBeNull();
    await w.rest();
    expect(w.row(o.id)!.state).toBe('passed');
    expect(w.page(o.id).cover).toBe(COVER_NAME);
    // The queue's word comes after: nothing left to play, nothing counted twice.
    const calls = w.n.calls;
    await vi.advanceTimersByTimeAsync(TAKE_UP_S * 1000);
    expect(await checkPage(w.env, o.id)).toEqual({ state: 'idle' });
    expect([w.n.calls, w.looks()]).toEqual([calls, 1]);
  });

  it('its look is counted for the app that sent it, in the call and from the queue; a person\'s own is no app\'s', async () => {
    const w = world({ phone: 10_000, rest: 5000 }), of = () => w.raw.prepare("SELECT key, n FROM spend WHERE key LIKE 'cside:app:%'").all() as { key: string; n: number }[];
    Object.assign(w.env, metered({ ...(w.env as object) } as never));
    await w.call('publish_page', { subject: 'Banff', title: 'Banff', html: html() }); await w.rest();
    expect(of().map((r) => r.key)).toEqual(['cside:app:Claude']);
    const { page_id } = w.raw.prepare('SELECT page_id FROM page_checks').get() as { page_id: string }, had = of()[0]!.n;
    w.raw.exec("UPDATE page_checks SET state = 'waiting', next_at = 0");
    // The look it kept is let go, or it would stand for this one.
    w.raw.exec('DELETE FROM looks');
    await w.timed(() => checkPage(w.env, page_id));
    expect(of()[0]!.n).toBeGreaterThan(had);
    const mine = world({ phone: 10_000, rest: 5000 });
    Object.assign(mine.env, metered({ ...(mine.env as object) } as never));
    await mine.put(); await mine.rest();
    expect(mine.raw.prepare("SELECT key FROM spend WHERE key LIKE 'cside:app:%'").all()).toEqual([]);
  });

  it('a phone that fails it in time refuses it, as before: nothing is kept', async () => {
    const w = world({ phone: 10_000, rest: 5000, errors: ['x is not defined'] }), { out: [m, status] } = await w.put();
    expect([status, (m as Out).error, w.count('pages'), w.count('page_checks'), w.sent]).toEqual([422, 'CHECK_FAILED', 0, 0, []]);
    expect([...w.kept.keys()].filter((k) => k.startsWith('pages/') || k.startsWith('pending/'))).toEqual([]);
  });

  it('a phone that passes it is the answer; the other screens go on, and their word is kept', async () => {
    const w = world({ phone: 10_000, rest: 20_000 }), { out: [m], ms } = await w.put(), o = m as Out;
    expect([o.checking, ms < 12_000]).toEqual(['screens', true]);
    expect(w.page(o.id).cover).toBe(COVER_NAME);
    await w.rest();
    expect(w.row(o.id)!.state).toBe('passed');
  });

  it('a look that the Worker did not live to end is taken up by the queue, and counted once', async () => {
    const w = world({ phone: 100_000, rest: 5000 }), o = (await w.put()).out[0] as Out;
    w.b.phone = 1000;
    expect(await checkPage(w.env, o.id)).toEqual({ state: 'idle' });
    await vi.advanceTimersByTimeAsync(OWN_MS);
    expect((await w.timed(() => checkPage(w.env, o.id))).out).toEqual({ state: 'passed' });
    expect(w.looks()).toBe(1);
  });

  it('a box that does not answer is asked again later, by itself', async () => {
    const w = world({ phone: 1000, rest: 1000, down: true }), o = (await w.put()).out[0] as Out;
    expect([o.checking, w.row(o.id)!.state]).toEqual(['later', 'waiting']);
    expect(w.sent).toEqual([{ look: o.id, delay: 60 }]);
  });

  it('waits for the whole look where the setting is 0, and where there is no queue', async () => {
    for (const more of [{ UPLOAD_WAIT_S: '0' }, { LOOKS: undefined }]) {
      const w = world({ phone: 40_000, rest: 5000 }, more), { out: [m], ms } = await w.put();
      // It is over with the answer: nothing of it waits.
      expect([(m as Out).checking, ms >= 45_000, w.row((m as Out).id)?.state]).toEqual([undefined, true, 'passed']);
    }
  });
});

describe('a page changed while its look goes on', () => {
  it('is judged by the look at what it now is, and what was found of the old one is dropped', async () => {
    const w = world({ phone: 40_000, rest: 1000, errors: ['old is not defined'] }), id = ((await w.put()).out[0] as Out).id;
    Object.assign(w.b, { phone: 1000, errors: [] });
    await w.timed(() => updatePage(w.env, 'g_1', id, { html: html('New') }));
    await w.rest();
    expect(w.row(id)!.state).toBe('passed');
    expect(JSON.parse((w.raw.prepare('SELECT gate FROM page_meta WHERE page_id = ?').get(id) as { gate: string }).gate)).toMatchObject({ g2: 'pass' });
  });

  it('gone back to an earlier version, is looked at again', async () => {
    const w = world({ phone: 1000, rest: 1000 }), id = ((await w.put()).out[0] as Out).id;
    await w.rest();
    await w.timed(() => updatePage(w.env, 'g_1', id, { html: html('Two') }));
    await w.timed(() => revertPage(w.env, 'g_1', id, 1));
    expect([w.row(id)!.state, w.sent.at(-1)]).toEqual(['waiting', { look: id, delay: 0 }]);
    const calls = w.n.calls;
    expect((await w.timed(() => checkPage(w.env, id))).out).toEqual({ state: 'passed' });
    expect(w.n.calls).toBe(calls);
  });
});

describe('asked for the Lounge as it is uploaded', () => {
  it('goes there by itself once the whole look passes, and not before', async () => {
    const w = world({ phone: 5000, rest: 20_000 }), o = (await w.put({ lounge: true })).out[0] as Out;
    expect([o.lounge, o.lounge_asked, w.page(o.id).lounge_at]).toEqual([undefined, true, null]);
    await w.rest();
    expect(w.page(o.id).lounge_at).not.toBeNull();
    // Taken back by its maker, a later look does not send it again.
    await toLounge(w.db, o.id, false);
    await askCheck(w.db, o.id);
    await w.timed(() => checkPage(w.env, o.id));
    expect(w.page(o.id).lounge_at).toBeNull();
  });

  it('never goes where the look fails, until a change of it passes; its link stands', async () => {
    const w = world({ phone: 40_000, rest: 1000, errors: ['x is not defined'] }), id = ((await w.put({ lounge: true })).out[0] as Out).id;
    await w.rest();
    expect([w.row(id), w.page(id).lounge_at, w.count('pages')]).toEqual([{ state: 'failed', tries: 1, paid: 1, lounge: 1 }, null, 1]);
    Object.assign(w.b, { phone: 1000, errors: [] });
    await w.timed(() => updatePage(w.env, 'g_1', id, { html: html('Fixed') }));
    expect(w.page(id).lounge_at).toBeNull();
    await w.rest();
    expect(w.page(id).lounge_at).not.toBeNull();
  });

  it('never goes where it was put in the Trash, or taken back, meanwhile', async () => {
    for (const gone of [(w: ReturnType<typeof world>, id: string) => w.raw.prepare('UPDATE pages SET deleted_at = 1 WHERE id = ?').run(id), (w: ReturnType<typeof world>, id: string) => toLounge(w.db, id, false)]) {
      const w = world({ phone: 5000, rest: 20_000 }), id = ((await w.put({ lounge: true })).out[0] as Out).id;
      await gone(w, id);
      await w.rest();
      expect(w.page(id).lounge_at).toBeNull();
    }
  });
});

describe('what the agent is told', () => {
  it('that the check goes on, and by page_status what it came to', async () => {
    const w = world({ phone: 40_000, rest: 1000, errors: ['x is not defined'] });
    const { out } = await w.call('publish_page', { subject: 'Banff', title: 'Banff', html: html(), lounge: true, model: 'gpt-5.6', thinking: 'high', category: 'travel' });
    const said = out.content[0]!.text, id = /id: (pg_\w+)/.exec(said)![1]!;
    expect(said).toContain('Its check is still going');
    expect(said).toContain('It is not in the Lounge yet: it goes there by itself once its check passes.');
    expect(out.structuredContent).toMatchObject({ kept: true, checking: 'phone', lounge_asked: true });
    expect((await w.call('page_status', { id })).out.content[0]!.text).toMatch(/is up\.\nIts check is not done/);
    await w.rest();
    const after = (await w.call('page_status', { id })).out.content[0]!.text;
    expect(after).toMatch(/Its link still works\. Fix it and send it with update_page:\n- .*x is not defined/);
  });
});

describe('the clock with a queue', () => {
  it('hands the pages due to it, and plays none itself', async () => {
    const w = world({ phone: 1000, rest: 1000, down: true }), id = ((await w.put()).out[0] as Out).id;
    await vi.advanceTimersByTimeAsync(3600_000);
    w.sent.length = 0;
    const calls = w.n.calls;
    await checksDue(w.env);
    expect([w.sent, w.n.calls]).toEqual([[{ look: id, delay: 0 }], calls]);
  });
});
