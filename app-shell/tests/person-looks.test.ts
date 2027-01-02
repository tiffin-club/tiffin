import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toLounge, updatePage } from '../src/page/bundle.js';
import { checkPage, checksDue, RETRY_MS } from '../src/page/checks.js';
import { fakeClock, html, world } from './look-world.js';

/*
 * A page no browser of tiffin's could play after every try: on its way to the Lounge, or a change of a work there, a person
 * at tiffin opens it on a phone and says whether it plays (src/page/checks.ts `view`, `eye`; the admin writes `eye`).
 */
beforeEach(fakeClock);
afterEach(() => { vi.useRealTimers(); });
type W = ReturnType<typeof world>;

/** Every try of the look at `id`, none answered. */
async function tries(w: W, id: string): Promise<void> {
  await w.rest();
  for (const ms of RETRY_MS) { await vi.advanceTimersByTimeAsync(ms); await w.timed(() => checkPage(w.env, id)); }
  expect(w.row(id)!.state).toBe('stuck');
}
const view = (w: W, id: string): string | null => (w.raw.prepare('SELECT view FROM page_checks WHERE page_id = ?').get(id) as { view: string | null }).view;
/** What the admin writes (the admin's `look` act). */
const said = async (w: W, id: string, eye: string): Promise<unknown> => {
  w.raw.prepare("UPDATE page_checks SET state = 'waiting', next_at = ?, eye = ?, view = NULL WHERE page_id = ? AND state = 'stuck'").run(Date.now(), eye, id);
  return (await w.timed(() => checkPage(w.env, id))).out;
};

describe('a page asked for the Lounge that no browser could play', () => {
  it('waits for a person, who opens it by its key alone, and goes there on their word', async () => {
    const w = world({ phone: 1000, rest: 1000, down: true }), id = ((await w.put({ lounge: true })).out[0] as { id: string }).id;
    await tries(w, id);
    expect(w.page(id).lounge_at).toBeNull();
    const open = (key: string) => w.web(`/play/${id}?review=${key}`, { headers: { 'sec-fetch-dest': 'document' } }, null);
    const r = await open(view(w, id)!);
    expect([r.status, r.headers.get('content-security-policy')?.includes('sandbox'), (await r.text()).includes('<h1>Front</h1>')]).toEqual([200, true, true]);
    expect((await open('0'.repeat(32))).status).toBe(404);
    expect((await w.call('page_status', { id })).out.content[0]!.text).toContain('a person at tiffin opens it on a phone within a day');
    const key = view(w, id)!, calls = w.n.calls;
    expect(await said(w, id, 'plays')).toEqual({ state: 'passed' });
    expect([w.page(id).lounge_at !== null, w.n.calls, (await open(key)).status]).toEqual([true, calls, 302]);
    // The key is spent: opened by itself, it goes to the app as any page does.
    expect(view(w, id)).toBeNull();
  });

  it('stays out where they say it does not play, and its maker is told', async () => {
    const w = world({ phone: 1000, rest: 1000, down: true }), id = ((await w.put({ lounge: true })).out[0] as { id: string }).id;
    await tries(w, id);
    expect(await said(w, id, 'fails')).toEqual({ state: 'failed' });
    expect(w.page(id).lounge_at).toBeNull();
    expect((await w.call('page_status', { id })).out.content[0]!.text).toContain('a person at tiffin opened it on a phone and it did not play');
  });

  it('sent there by a tap once it was stuck, waits for them too', async () => {
    const w = world({ phone: 1000, rest: 1000, down: true }), id = ((await w.put({ lounge: true })).out[0] as { id: string }).id;
    await w.rest();
    // Taken back while it was tried, and stuck all the same.
    await toLounge(w.db, id, false);
    await tries(w, id);
    expect(await (await w.web(`/api/pages/${id}/lounge`, { method: 'POST', body: '{}' })).json()).toEqual({ ok: true, lounge: 'waits', person: true, spins: true });
    expect([w.page(id).lounge_at, view(w, id)]).toEqual([null, expect.any(String)]);
  });
});

describe('a change no browser could play', () => {
  const changed = async (lounge: boolean): Promise<{ w: W; id: string }> => {
    const w = world({ phone: 1000, rest: 1000 }), id = ((await w.put({ lounge })).out[0] as { id: string }).id;
    await w.rest();
    Object.assign(w.b, { down: true });
    await w.timed(() => updatePage(w.env, 'g_1', id, { html: html('Two') }));
    if (lounge) await tries(w, id);
    return { w, id };
  };

  it('of a work in the Lounge waits for a person, who sees the change; the work plays as it was', async () => {
    const { w, id } = await changed(true);
    expect([w.row(id)!.state, w.text(`pages/${id}/index.html`).includes('Front')]).toEqual(['stuck', true]);
    expect(await (await w.web(`/play/${id}?review=${view(w, id)}`, {}, null)).text()).toContain('<h1>Two</h1>');
    expect(await said(w, id, 'plays')).toEqual({ state: 'passed' });
    expect(w.text(`pages/${id}/index.html`)).toContain('Two');
  });

  it('of any other page takes its place, and nothing tries to', async () => {
    const { w, id } = await changed(false);
    expect([w.row(id), w.text(`pages/${id}/index.html`).includes('Two')]).toEqual([undefined, true]);
  });
});

describe('pages kept unplayed before there was a row to wait in', () => {
  it('are looked at by the clock where they stand in the Lounge, on nobody\'s day, and none is taken down', async () => {
    const w = world({ phone: 1000, rest: 1000 }), made: string[] = [];
    for (const word of ['One', 'Two']) { made.push(((await w.put({ html: html(word), title: word })).out[0] as { id: string }).id); await w.rest(); }
    w.raw.prepare('DELETE FROM page_checks').run();
    w.raw.prepare('DELETE FROM looks').run();
    w.raw.prepare('UPDATE page_meta SET unchecked = 1').run();
    w.raw.prepare('UPDATE pages SET lounge_at = 1 WHERE id = ?').run(made[0]!);
    w.sent.length = 0;
    const spent = w.looks();
    await checksDue(w.env);
    expect(w.sent.map((s) => s.look)).toEqual([made[0]]);
    w.b.errors = ['x is not defined'];
    await w.timed(() => checkPage(w.env, made[0]!));
    expect([w.row(made[0]!)!.state, w.page(made[0]!).lounge_at, w.looks()]).toEqual(['failed', 1, spent]);
    w.sent.length = 0;
    await checksDue(w.env);
    expect(w.sent).toEqual([]);
  });
});
