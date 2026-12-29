import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { asks, type Ask } from '../src/ask/asks.js';
import type { Noticed } from '../src/ask/notice.js';
import { patchData } from '../src/page/bundle.js';
import { copyIdOf, shareCopy } from '../src/page/copy.js';
import { linkKey } from '../src/page/link.js';
import { fakeClock, html, ORIGIN, world } from './look-world.js';

/*
 * What an AI noticed in a page (CONTEXT.md Notice, src/ask/notice.ts): a mark its person alone sees, on the page it was seen on, and
 * nothing of the page moved by it.
 */
beforeEach(fakeClock);
afterEach(() => { vi.useRealTimers(); });
type W = ReturnType<typeof world>;
const SECRET = btoa(String.fromCharCode(...new Uint8Array(32).fill(7))), AT = { x: 195, y: 190, width: 390, height: 844 };
async function up(more: Record<string, unknown> = {}): Promise<{ w: W; id: string; k: string }> {
  const w = world({ phone: 1000, rest: 1000 }, { VAULT_SECRET: SECRET }), id = ((await w.put({ data: { n: 1 }, ...more })).out[0] as { id: string }).id;
  await w.rest();
  return { w, id, k: `?k=${encodeURIComponent((await linkKey(w.env, id, 1)) ?? '')}` };
}
const call = async (w: W, tool: string, args: object): Promise<{ isError?: boolean; said: string }> => { const o = (await w.call(tool, args as Record<string, unknown>) as { out: { isError?: boolean; content: { text: string }[] } }).out; return { ...(o.isError ? { isError: true } : {}), said: o.content[0]!.text }; };
const mark = (w: W, id: string, words = 'Thursday is 1.9 m, not 2.9', at: object = AT): ReturnType<typeof call> => call(w, 'notice_page', { id, words, ...at });
const send = (w: W, id: string, word: string, more: object = {}): ReturnType<typeof call> => call(w, 'update_page', { id, html: html(word), change_description: `Now ${word}`, ...more });
const read = async (w: W, id: string, q = '', who = 'tf_sess=tok1tok1tok1tok1'): Promise<{ noticed?: Noticed[]; held?: { change: string }; mine: Ask[] }> => (await asks(new Request(`${ORIGIN}/api/pages/${id}/asks${q}`, { headers: { cookie: who } }), w.env))!.json();
const on = async (w: W, id: string): Promise<string[]> => ((await read(w, id)).noticed ?? []).map((n) => n.words);
const post = async (w: W, path: string, body: object, who = 'tf_sess=tok1tok1tok1tok1'): Promise<number> => (await asks(new Request(ORIGIN + path, { method: 'POST', headers: { cookie: who, 'x-tiffin': '1' }, body: JSON.stringify(body) }), w.env))!.status;
/** All that is kept of a page but the mark. */
const kept = (w: W, id: string): unknown => ['pages', 'page_versions', 'page_checks', 'asks', 'page_changes'].map((t) => w.raw.prepare(`SELECT * FROM ${t} WHERE ${t === 'pages' ? 'id' : 'page_id'} = ?`).all(id));

describe('what an AI noticed', () => {
  it('is on the page for its maker, where it was seen, and nothing of the page is changed by it', async () => {
    const { w, id } = await up(), was = kept(w, id), files = [...w.kept.keys()].sort(), out = await mark(w, id);
    expect(out.isError).toBeUndefined(); expect(out.said).toMatch(/Nothing of the page has changed/);
    expect((await read(w, id)).noticed).toEqual([{ app: 'Claude', words: 'Thursday is 1.9 m, not 2.9', at: { x: 195, y: 190, w: 390, h: 844 } }]);
    expect(kept(w, id)).toEqual(was); expect([...w.kept.keys()].sort()).toEqual(files); expect((await read(w, id)).mine).toEqual([]);
  });
  it('is seen by no one else, by its link or in the Lounge', async () => {
    const { w, id, k } = await up(); await mark(w, id); await shareCopy(w.env, 'g_1', id);
    for (const q of [await read(w, id, k, ''), await read(w, await copyIdOf(id), '', '')]) expect(q.noticed).toBeUndefined();
    expect((await read(w, await copyIdOf(id))).noticed).toHaveLength(1);
  });
  it('is one an AI a page, its last in the place of the one before', async () => {
    const { w, id } = await up(); await mark(w, id); await mark(w, id, 'Bigger numbers', {});
    expect((await read(w, id)).noticed).toEqual([{ app: 'Claude', words: 'Bigger numbers' }]);
  });
  it('is gone once the page is another: a new version, new data; and stays where a change it was seen on is kept', async () => {
    const { w, id } = await up(); await mark(w, id); await patchData(w.env, 'g_1', id, { n: 2 }, 'person'); expect(await on(w, id)).toEqual([]);
    await mark(w, id, 'Bigger numbers'); expect(await on(w, id)).toEqual(['Bigger numbers']);
    // A change that waits (hold true) is what its maker sees; let go of, the page is again the one the mark was left on.
    await send(w, id, 'Two', { hold: true }); await w.rest(); expect(await on(w, id)).toEqual([]);
    const change = (await read(w, id)).held!.change, says = (body: object): Promise<unknown> => w.timed(() => w.web(`/api/pages/${id}/change`, { method: 'POST', body: JSON.stringify(body) }, 'maker'));
    await says({ change, do: 'undo' }); expect(await on(w, id)).toEqual(['Bigger numbers']);
    await send(w, id, 'Three', { hold: true }); await w.rest(); await mark(w, id, 'Warmer'); expect(await on(w, id)).toEqual(['Warmer']);
    await says({ change: (await read(w, id)).held!.change, do: 'keep' }); expect([(await read(w, id)).held, await on(w, id)]).toEqual([undefined, ['Warmer']]);
  });
  it('is not left on a version that is not the page now', async () => {
    const { w, id } = await up(); expect((await mark(w, `${id}@1`)).isError).toBeUndefined();
    expect((await mark(w, `${id}@2`)).said).toMatch(/not that version now/);
    await send(w, id, 'Two'); await w.rest(); expect((await mark(w, `${id}@1`, 'Late')).said).toMatch(/not that version now/); expect(await on(w, id)).toEqual([]);
  });
  it('put away, does not come back in other words until the page has changed', async () => {
    const { w, id } = await up(); await mark(w, id);
    expect(await post(w, `/api/pages/${id}/noticed`, { to: 'Claude' }, '')).toBe(401); expect(await post(w, `/api/pages/${id}/noticed`, { to: 'ChatGPT' })).toBe(404);
    expect(await post(w, `/api/pages/${id}/noticed`, { to: 'Claude' })).toBe(200); expect(await on(w, id)).toEqual([]);
    expect(await mark(w, id, 'Thursday is wrong')).toMatchObject({ isError: true, said: expect.stringMatching(/put your last mark on this page away/) as string }); expect(await on(w, id)).toEqual([]);
    await patchData(w.env, 'g_1', id, { n: 2 }, 'person'); expect((await mark(w, id, 'Warmer')).isError).toBeUndefined(); expect(await on(w, id)).toEqual(['Warmer']);
  });
  it('is refused without words, with a point off its screen, and on a page that is not theirs', async () => {
    const { w, id } = await up();
    for (const [words, at, why] of [['', AT, /in 80 letters/], ['a'.repeat(81), AT, /in 80 letters/], ['Warmer', { x: 1, y: 2 }, /go together/], ['Warmer', { ...AT, y: 900 }, /go together/], ['Warmer', { ...AT, width: 2 }, /go together/]] as const) expect(await mark(w, id, words, at)).toMatchObject({ isError: true, said: expect.stringMatching(why) as string });
    w.raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_2', 'b@x.example', 'B', '', 1)").run(); w.raw.prepare("UPDATE pages SET made_by = 'g_2' WHERE id = ?").run(id); expect((await mark(w, id)).said).toMatch(/comment_page/);
    expect((await mark(w, 'pg_nothere')).said).toMatch(/no such page/); expect(w.raw.prepare('SELECT COUNT(*) AS n FROM noticed').get()).toEqual({ n: 0 });
  });
});
