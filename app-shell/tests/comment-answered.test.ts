import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { answered } from '../src/marks/answered.js';
import { comments } from '../src/marks/comments.js';
import { copyIdOf, shareCopy } from '../src/page/copy.js';
import { fakeClock, html, ORIGIN, world } from './look-world.js';

/*
 * A comment says which version of the work answered it (CONTEXT.md, Comment): the maker's agent names the comments a change
 * answers as it sends the change, and each says so once that version is the page people play, and not before.
 */
beforeEach(fakeClock);
afterEach(() => { vi.useRealTimers(); });
type W = ReturnType<typeof world>;
type One = { id: string; answeredIn?: number; replies: One[] };
type Out = { isError?: boolean; content: { text: string }[] };

/** A work in the Lounge, its look passed, with what three people said under it. */
async function talked(): Promise<{ w: W; id: string }> {
  const w = world({ phone: 1000, rest: 30_000 }), id = ((await w.put({ data: { n: 1 }, lounge: true })).out[0] as { id: string }).id;
  await w.rest();
  w.raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_2', 'b@x.example', 'Bea Lee', '', 1)").run();
  const say = w.raw.prepare("INSERT INTO comments (id, page_id, person_id, parent_id, text, at) VALUES (?, ?, 'g_2', NULL, ?, ?)");
  say.run('night', id, 'The sky could be night', 1); say.run('brake', id, 'Braking feels stiff', 2); say.run('love', id, 'Lovely', 3);
  w.raw.prepare("INSERT INTO comment_votes (comment_id, person_id, vote) VALUES ('brake', 'g_1', 'up')").run();
  return { w, id };
}
const send = async (w: W, id: string, word: string, more: Record<string, unknown> = {}): Promise<Out> => ((await w.call('update_page', { id, html: html(word), change_description: `Now ${word}`, ...more })) as { out: Out }).out;
const seen = async (w: W, page: string): Promise<Record<string, number | undefined>> => Object.fromEntries((((await (await comments(new Request(`${ORIGIN}/api/comments?page=${page}`), w.env))!.json()) as { items: One[] }).items).map((c) => [c.id, c.answeredIn]));
const press = async (w: W, id: string, act: 'keep' | 'undo'): Promise<void> => {
  const { next } = w.raw.prepare('SELECT next FROM page_checks WHERE page_id = ?').get(id) as { next: string };
  expect((await w.timed(() => w.web(`/api/pages/${id}/change`, { method: 'POST', body: JSON.stringify({ change: next, do: act }) }, 'maker'))).out.status).toBe(200);
};

describe('a comment that a change answers', () => {
  it('says the version once it is the page people play, and not while its check goes on', async () => {
    const { w, id } = await talked(), out = await send(w, id, 'Night', { answers: ['night', 'nope'] });
    expect(out.isError).toBeFalsy();
    expect(out.content[0]!.text).toContain('1 comment');
    expect(out.content[0]!.text).toContain('nope');
    expect(await seen(w, id)).toEqual({ night: undefined, brake: undefined, love: undefined });
    await w.rest();
    expect(await seen(w, id)).toEqual({ night: 2, brake: undefined, love: undefined });
  });

  it('is not marked by a change that did not pass, and is by the one that mends it', async () => {
    const { w, id } = await talked();
    w.b.errors = ['x is not defined']; w.b.phone = 40_000;
    await send(w, id, 'Broken', { answers: ['night'] }); await w.rest();
    expect((await seen(w, id)).night).toBeUndefined();
    delete w.b.errors; w.b.phone = 1000;
    await send(w, id, 'Mended', { answers: ['brake'] }); await w.rest();
    expect(await seen(w, id)).toMatchObject({ night: 2, brake: 2 });
  });

  it('waits for the word of the page\'s owner as the change does, and an undone one marks nothing', async () => {
    const { w, id } = await talked();
    await send(w, id, 'Night', { answers: ['night'], hold: true }); await w.rest();
    expect((await seen(w, id)).night).toBeUndefined();
    await press(w, id, 'undo'); await w.rest();
    expect((await seen(w, id)).night).toBeUndefined();
    await send(w, id, 'Later', { answers: ['brake'], hold: true }); await w.rest();
    await press(w, id, 'keep'); await w.rest();
    expect(await seen(w, id)).toMatchObject({ night: undefined, brake: 2 });
  });

  it('is open again where the page goes back to before it', async () => {
    const { w, id } = await talked();
    await send(w, id, 'Night', { answers: ['night'] }); await w.rest();
    await send(w, id, 'Brake', { answers: ['brake'] }); await w.rest();
    expect(await seen(w, id)).toMatchObject({ night: 2, brake: 3 });
    await w.call('revert_page', { id, version: 2 }); await w.rest();
    expect(await seen(w, id)).toMatchObject({ night: 2, brake: undefined });
  });

  it('goes back with a change its owner turns to themself alone, and is marked again as they show it', async () => {
    const { w, id } = await talked();
    await send(w, id, 'Night', { answers: ['night'], hold: true }); await w.rest();
    await press(w, id, 'keep'); await w.rest();
    expect((await seen(w, id)).night).toBe(2);
    expect((await w.timed(() => w.web(`/api/pages/${id}/change`, { method: 'POST', body: JSON.stringify({ do: 'only', version: 2, before: 1 }) }))).out.status).toBe(200);
    expect((await seen(w, id)).night).toBeUndefined();
    await press(w, id, 'keep'); await w.rest();
    expect((await seen(w, id)).night).toBe(4);
  });

  it('is told of a Lounge copy only once the copy plays that version', async () => {
    const { w, id } = await talked(), copy = await copyIdOf(id), env = w.env as Parameters<typeof shareCopy>[0];
    await shareCopy(env, 'g_1', id);
    await send(w, id, 'Night', { answers: ['night'] }); await w.rest();
    expect([(await seen(w, id)).night, (await seen(w, copy)).night]).toEqual([2, undefined]);
    await shareCopy(env, 'g_1', id);
    expect((await seen(w, copy)).night).toBe(2);
  });

  it('is marked under its own page alone', async () => {
    const { w, id } = await talked();
    w.raw.prepare("INSERT INTO comments (id, page_id, person_id, parent_id, text, at) VALUES ('else', 'weather', 'g_2', NULL, 'Warm', 1)").run();
    await answered((w.env as { DB: D1Database }).DB, id, ['else', 'love'], 1);
    expect(w.raw.prepare('SELECT id, answered_in FROM comments WHERE answered_in IS NOT NULL').all()).toEqual([{ id: 'love', answered_in: 1 }]);
  });
});

describe('update_page', () => {
  it('says which of the ids it was given no comment of the page has, however they are written', async () => {
    const { w, id } = await talked(), said = (await send(w, id, 'Brake', { answers: ['brake', 'cm_none', 'Comment 2'] })).content[0]!.text;
    expect(said).toContain('answers: 1 comment, ');
    expect(said).toContain('answers: no comment of this page has the id cm_none, Comment 2');
  });
});

describe('read_comments', () => {
  it('gives what no version has answered first, the most liked of it first, and says the version of the rest', async () => {
    const { w, id } = await talked(), read = async () => (JSON.parse(((await w.call('read_comments', { id })) as { out: Out }).out.content[0]!.text) as { quoted: { id: string; answered_in?: number }[] }).quoted.map((c) => [c.id, c.answered_in]);
    expect(await read()).toEqual([['brake', undefined], ['love', undefined], ['night', undefined]]);
    await send(w, id, 'Brake', { answers: ['brake'] }); await w.rest();
    expect(await read()).toEqual([['love', undefined], ['night', undefined], ['brake', 2]]);
  });
});
