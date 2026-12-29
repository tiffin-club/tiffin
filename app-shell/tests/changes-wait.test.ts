import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { profile } from '../src/account/profile.js';
import { asks } from '../src/ask/asks.js';
import { changesWait } from '../src/page/confirm.js';
import { linkKey } from '../src/page/link.js';
import { fakeClock, html, ORIGIN, world } from './look-world.js';

/*
 * Owner 2026-12-29: whoever wants to can have every change an app sends stay with them alone until they say yes, once, for all
 * their works (Settings, "Wait for my yes"), instead of having the agent say `hold` each time. Off unless they turn it on. What
 * waits is a change like any other that does (src/page/confirm.ts): its versions, and the way back, are the same.
 */
beforeEach(fakeClock);
afterEach(() => { vi.useRealTimers(); });
type W = ReturnType<typeof world>;
const SECRET = { VAULT_SECRET: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))) };
const place = async (): Promise<{ w: W; id: string; k: string }> => {
  const w = world({ phone: 1000, rest: 1000 }, SECRET), id = ((await w.put()).out[0] as { id: string }).id;
  await w.rest();
  return { w, id, k: `?k=${encodeURIComponent((await linkKey(w.env, id, 1)) ?? '')}` };
};
const post = async (w: W, path: string, body: object, who: 'maker' | null = 'maker'): Promise<[number, Record<string, unknown>]> => { const r = (await w.timed(() => w.web(path, { method: 'POST', body: JSON.stringify(body) }, who))).out; return [r.status, await r.json() as Record<string, unknown>]; };
const send = async (w: W, id: string, word: string) => { const { out } = await w.call('update_page', { id, html: html(word), change_description: `Now ${word}` }); await w.rest(); return out as { content: { text: string }[]; structuredContent?: Record<string, unknown> }; };
const plays = async (w: W, id: string, who: 'maker' | null, q = ''): Promise<string> => /<h1>(\w+)<\/h1>/.exec(await (await w.web(`/play/${id}${q}`, {}, who)).text())?.[1] ?? 'none';
const history = async (w: W, id: string): Promise<{ version: number; message: string | null }[]> => ((await (await w.web(`/api/pages/${id}/versions`)).json()) as { versions: { version: number; message: string | null }[] }).versions.map(({ version, message }) => ({ version, message }));
const waits = (w: W, on: boolean) => w.raw.prepare("UPDATE people SET changes_wait = ? WHERE id = 'g_1'").run(on ? 1 : 0);

describe('a person whose changes wait for their yes', () => {
  it('is nobody until they say so, and is kept on the account', async () => {
    const { w } = await place();
    expect(await changesWait(w.db, 'g_1')).toBe(false);
    waits(w, true);
    expect(await changesWait(w.db, 'g_1')).toBe(true);
  });

  it('turns it on and off in Settings, and is told so', async () => {
    const { w } = await place();
    const set = async (path: string, on: boolean, who = 'tok1tok1tok1tok1'): Promise<number> => (await profile(new Request(ORIGIN + path, { method: 'POST', headers: { cookie: `tf_sess=${who}`, 'x-tiffin': '1' }, body: JSON.stringify({ on }) }), w.env as never))!.status;
    expect(await set('/api/changes-wait', true, 'nobodynobodynobody')).toBe(401);
    expect([await set('/api/changes-wait', true), await changesWait(w.db, 'g_1')]).toEqual([200, true]);
    expect([await set('/api/changes-wait', false), await changesWait(w.db, 'g_1')]).toEqual([200, false]);
  });

  it('sees each change alone, says yes, and has every version to go back to', async () => {
    const { w, id, k } = await place();
    waits(w, true);
    const out = await send(w, id, 'Two');
    expect(out.content[0]!.text).toMatch(/they alone see it until/);
    expect(out.structuredContent).toMatchObject({ held: true, waits_for: 'the person' });
    expect([await plays(w, id, 'maker'), await plays(w, id, null, k), (await history(w, id)).length]).toEqual(['Two', 'Front', 1]);

    const held = async (): Promise<string> => ((await (await asks(new Request(`${ORIGIN}/api/pages/${id}/asks`, { headers: { cookie: 'tf_sess=tok1tok1tok1tok1' } }), w.env))!.json()) as { held?: { change: string } }).held!.change;
    expect((await post(w, `/api/pages/${id}/change`, { change: await held(), do: 'keep' }))[0]).toBe(200);
    expect([await plays(w, id, null, k), (await history(w, id))[0]]).toEqual(['Two', { version: 2, message: 'Now Two' }]);

    await send(w, id, 'Three');
    await post(w, `/api/pages/${id}/change`, { change: await held(), do: 'keep' });
    expect([await plays(w, id, null, k), (await history(w, id)).map((v) => v.version)]).toEqual(['Three', [3, 2, 1]]);

    // Back to the first, by their own press: a version of its own, so nothing of it is lost.
    expect((await post(w, `/api/pages/${id}/restore`, { version: 1 }))[0]).toBe(200);
    expect([await plays(w, id, null, k), (await history(w, id)).map((v) => v.version)]).toEqual(['Front', [4, 3, 2, 1]]);
  });

  it('has none held once it is off again, and a page nobody else can open changes as it did', async () => {
    const { w, id, k } = await place();
    waits(w, true); waits(w, false);
    await send(w, id, 'Two');
    expect(await plays(w, id, null, k)).toBe('Two');
    waits(w, true);
    w.raw.prepare('UPDATE pages SET link_gen = -1 WHERE id = ?').run(id); // its link stopped: they alone can play it
    expect((await send(w, id, 'Three')).structuredContent).not.toHaveProperty('waits_for');
    expect(await plays(w, id, 'maker')).toBe('Three');
  });
});
