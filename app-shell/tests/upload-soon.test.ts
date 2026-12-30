import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NOT_PLAYED } from '../src/connector/mcp/standing.js';
import { askCheck, checkPage, checksDue, wishLounge } from '../src/page/checks.js';
import { revertPage, toLounge, updatePage } from '../src/page/bundle.js';
import { COVER_NAME, coverMissing, SETTLED_MS } from '../src/page/covers.js';
import { metered } from '../src/make/meter.js';
import { fakeClock, html, world } from './look-world.js';

/*
 * A work is played once, whole, just before everyone has it (src/page/checks.ts): what is sent and what is changed before that is
 * read by code alone, and no browser is woken for it. Time is faked (look-world.ts).
 */
beforeEach(fakeClock);
afterEach(() => { vi.useRealTimers(); });
type Out = { id: string; checking?: string; lounge?: true; lounge_asked?: true; error?: string };
type W = ReturnType<typeof world>;
const looksAt = (w: W): string[] => w.sent.filter((m) => m.look).map((m) => m.look);

describe('what is sent', () => {
  it('is up at once, and wakes no browser, however often it is changed', async () => {
    const w = world({ phone: 40_000, rest: 5000 }), { out: [m, status], ms } = await w.put(), o = m as Out;
    expect([status, o.checking, ms < 1000]).toEqual([200, 'lounge', true]);
    for (const word of ['Two', 'Three', 'Four']) await w.timed(() => updatePage(w.env, 'g_1', o.id, { html: html(word) }));
    await w.rest();
    expect([w.n.calls, w.sent, w.row(o.id), w.looks()]).toEqual([0, [], undefined, 0]);
    // The clock has room, and leaves it be too.
    await checksDue(w.env);
    expect(w.sent).toEqual([]);
    expect((await (await w.web(`/play/${o.id}`)).text())).toContain('<h1>Four</h1>');
  });

  it('is refused by what code alone can read: a script that does not parse, a fake sign-in screen', async () => {
    for (const bad of [html('Front', 'let a = ;'), html('Verify your account').replace('</section>', '<input type="password"></section>')]) {
      const w = world({ phone: 1000, rest: 1000 }), { out: [m, status] } = await w.put({ html: bad });
      expect([status, (m as Out).error, w.count('pages'), w.n.calls]).toEqual([422, 'CHECK_FAILED', 0, 0]);
    }
  });

  it('is refused at once where the same html was seen not to play, and is known to play where it was seen to', async () => {
    const w = world({ phone: 1000, rest: 1000, errors: ['x is not defined'] }), id = ((await w.put({ lounge: true })).out[0] as Out).id;
    await w.rest();
    expect(w.row(id)!.state).toBe('failed');
    expect((await w.put({ title: 'Again' })).out).toMatchObject([{ error: 'CHECK_FAILED' }, 422]);
    Object.assign(w.b, { errors: [] });
    const other = ((await w.put({ html: html('Fine'), title: 'Fine', lounge: true })).out[0] as Out).id;
    await w.rest();
    const calls = w.n.calls;
    expect((await w.put({ html: html('Fine'), title: 'Fine again', lounge: true })).out[0]).toMatchObject({ lounge: true });
    expect([w.n.calls, w.page(other).lounge_at !== null]).toEqual([calls, true]);
  });

  it('is played as it is sent where there is no queue to play it later', async () => {
    const w = world({ phone: 40_000, rest: 5000 }, { LOOKS: undefined }), { out: [m], ms } = await w.put();
    expect([(m as Out).checking, ms >= 45_000, w.row((m as Out).id)?.state]).toEqual([undefined, true, 'passed']);
  });
});

describe('wanted for the Lounge', () => {
  it('is played once, as it is by then, on every screen, and goes there by itself once it passes', async () => {
    const w = world({ phone: 5000, rest: 20_000 }), o = (await w.put()).out[0] as Out;
    await w.timed(() => updatePage(w.env, 'g_1', o.id, { html: html('Last') }));
    await w.timed(() => wishLounge(w.env, o.id));
    expect([looksAt(w), w.row(o.id), w.page(o.id).lounge_at]).toEqual([[o.id], { state: 'waiting', tries: 0, paid: 0, lounge: 1 }, null]);
    await w.rest();
    expect([w.row(o.id)!.state, w.page(o.id).lounge_at !== null, w.page(o.id).cover, w.looks()]).toEqual(['passed', true, COVER_NAME, 1]);
    // Taken back by its maker, a later look does not send it again.
    await toLounge(w.db, o.id, false);
    await askCheck(w.db, o.id);
    await w.timed(() => checkPage(w.env, o.id));
    expect(w.page(o.id).lounge_at).toBeNull();
  });

  it('as it is uploaded, is played at once, and not there before that', async () => {
    const w = world({ phone: 5000, rest: 20_000 }), o = (await w.put({ lounge: true })).out[0] as Out;
    expect([o.lounge, o.lounge_asked, o.checking, w.page(o.id).lounge_at]).toEqual([undefined, true, 'now', null]);
    await w.rest();
    expect(w.page(o.id).lounge_at).not.toBeNull();
  });

  it('never goes where the look fails, until a change of it passes; its link stands, and the change is played at once', async () => {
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
    for (const gone of [(w: W, id: string) => w.raw.prepare('UPDATE pages SET deleted_at = 1 WHERE id = ?').run(id), (w: W, id: string) => toLounge(w.db, id, false)]) {
      const w = world({ phone: 5000, rest: 20_000 }), id = ((await w.put({ lounge: true })).out[0] as Out).id;
      await gone(w, id);
      await w.rest();
      expect(w.page(id).lounge_at).toBeNull();
    }
  });

  it('where the browser does not answer, is asked again later, by itself', async () => {
    const w = world({ phone: 1000, rest: 1000, down: true }), id = ((await w.put({ lounge: true })).out[0] as Out).id;
    await w.rest();
    expect([w.row(id)!.state, w.page(id).lounge_at]).toEqual(['waiting', null]);
    expect(await checkPage(w.env, id)).toEqual({ state: 'idle' });
  });

  it('is judged by the look at what it now is, where it changed while that went on', async () => {
    const w = world({ phone: 40_000, rest: 1000, errors: ['old is not defined'] }), id = ((await w.put({ lounge: true })).out[0] as Out).id;
    const old = w.rest();
    await vi.advanceTimersByTimeAsync(5000);
    Object.assign(w.b, { phone: 1000, errors: [] });
    await w.timed(() => updatePage(w.env, 'g_1', id, { html: html('New') }));
    await old; await w.rest();
    expect([w.row(id)!.state, w.page(id).lounge_at !== null]).toEqual(['passed', true]);
    expect(JSON.parse((w.raw.prepare('SELECT gate FROM page_meta WHERE page_id = ?').get(id) as { gate: string }).gate)).toMatchObject({ g2: 'pass' });
  });

  it('has its look counted for the app that sent it; a person\'s own is no app\'s', async () => {
    const w = world({ phone: 10_000, rest: 5000 }), of = () => w.raw.prepare("SELECT key, n FROM spend WHERE key LIKE 'cside:app:%'").all() as { key: string; n: number }[];
    Object.assign(w.env, metered({ ...(w.env as object) } as never));
    await w.call('publish_page', { subject: 'Banff', title: 'Banff', html: html(), lounge: true }); await w.rest();
    expect(of().map((r) => r.key)).toEqual(['cside:app:Claude']);
    const mine = world({ phone: 10_000, rest: 5000 });
    Object.assign(mine.env, metered({ ...(mine.env as object) } as never));
    await mine.put({ lounge: true }); await mine.rest();
    expect(mine.raw.prepare("SELECT key FROM spend WHERE key LIKE 'cside:app:%'").all()).toEqual([]);
  });
});

describe('a work in the Lounge', () => {
  it('gone back to an earlier version, is looked at again, and a look had before is not made twice', async () => {
    const w = world({ phone: 1000, rest: 1000 }), id = ((await w.put({ lounge: true })).out[0] as Out).id;
    await w.rest();
    await w.timed(() => updatePage(w.env, 'g_1', id, { html: html('Two') })); await w.rest();
    await w.timed(() => revertPage(w.env, 'g_1', id, 1));
    expect([w.row(id)!.state, w.sent.at(-1)]).toEqual(['waiting', { look: id, delay: 0 }]);
    const calls = w.n.calls;
    await w.rest();
    expect([w.row(id)!.state, w.n.calls]).toEqual(['passed', calls]);
  });

  it('has a new take played at once, as it stands there with it', async () => {
    const w = world({ phone: 1000, rest: 1000 }), id = ((await w.put({ lounge: true })).out[0] as Out).id;
    await w.rest();
    const take = ((await w.put({ html: html('Take'), title: 'Take', take_of: id })).out[0] as Out).id;
    expect(looksAt(w).at(-1)).toBe(take);
    await w.rest();
    expect(w.row(take)!.state).toBe('passed');
  });
});

describe('the picture of its card', () => {
  const shoot = async (w: W): Promise<string[]> => (await w.timed(() => coverMissing(w.env))).out.shot;
  it('is shot by the clock once a page has settled, once however often it changed, and never one its look is about to shoot', async () => {
    const w = world({ phone: 1000, rest: 1000 }), id = ((await w.put()).out[0] as Out).id;
    expect(await shoot(w)).toEqual([]);
    await vi.advanceTimersByTimeAsync(SETTLED_MS);
    expect([await shoot(w), w.page(id).cover, await shoot(w)]).toEqual([[id], COVER_NAME, []]);
    for (const word of ['Two', 'Three']) await w.timed(() => updatePage(w.env, 'g_1', id, { html: html(word) }));
    expect(await shoot(w)).toEqual([]);
    await vi.advanceTimersByTimeAsync(SETTLED_MS);
    expect([await shoot(w), await shoot(w)]).toEqual([[id], []]);
    await w.timed(() => updatePage(w.env, 'g_1', id, { html: html('Four') }));
    await vi.advanceTimersByTimeAsync(SETTLED_MS);
    await w.timed(() => wishLounge(w.env, id));
    expect(await shoot(w)).toEqual([]);
    await w.rest();
    expect([w.page(id).lounge_at !== null, await shoot(w)]).toEqual([true, []]);
  });
});

describe('what the agent is told', () => {
  it('that tiffin has not played it, and to see for itself; then by page_status what the look came to', async () => {
    const w = world({ phone: 40_000, rest: 1000, errors: ['x is not defined'] });
    const { out } = await w.call('publish_page', { subject: 'Banff', title: 'Banff', html: html(), model: 'gpt-5.6', thinking: 'high', category: 'travel' });
    const said = out.content[0]!.text, id = /id: (pg_\w+)/.exec(said)![1]!;
    expect(said).toContain(NOT_PLAYED);
    expect(out.structuredContent).toMatchObject({ kept: true, checking: 'lounge' });
    expect((await w.call('page_status', { id })).out.content[0]!.text).toContain(NOT_PLAYED);
    await w.timed(() => wishLounge(w.env, id));
    expect((await w.call('page_status', { id })).out.content[0]!.text).toMatch(/is up\.\nIts check is not done/);
    await w.rest();
    expect((await w.call('page_status', { id })).out.content[0]!.text).toMatch(/Its link still works\. Fix it and send it with update_page:\n- .*x is not defined/);
  });

  it('that it is played now, where it was sent to the Lounge as it went up', async () => {
    const w = world({ phone: 1000, rest: 1000 }), { out } = await w.call('publish_page', { subject: 'Banff', title: 'Banff', html: html(), lounge: true, model: 'gpt-5.6', thinking: 'high', category: 'travel' });
    expect(out.content[0]!.text).toMatch(/Its check is going on[^]*It is not in the Lounge yet: it goes there by itself once its check passes\./);
    expect(out.structuredContent).toMatchObject({ kept: true, checking: 'now', lounge_asked: true });
  });
});

describe('the clock with a queue', () => {
  it('hands the pages due to it, and plays none itself', async () => {
    const w = world({ phone: 1000, rest: 1000, down: true }), id = ((await w.put({ lounge: true })).out[0] as Out).id;
    await w.rest();
    await vi.advanceTimersByTimeAsync(3600_000);
    w.sent.length = 0;
    const calls = w.n.calls;
    await checksDue(w.env);
    expect([w.sent, w.n.calls]).toEqual([[{ look: id, delay: 0 }], calls]);
  });
});
