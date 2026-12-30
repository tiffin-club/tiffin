import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { cards, openPage, pageAction } from '../src/connector/card.js';
import { publishPage, toLounge } from '../src/page/bundle.js';
import { shareCopy } from '../src/page/copy.js';
import { setSpinsBy, spinsAt, spinsBy } from '../src/page/door.js';
import { allowRemix, openTo } from '../src/page/remix.js';
import { d1 } from './d1.js';
import { fakeClock, html, world } from './look-world.js';

/*
 * Owner 2026-12-26: a work that goes to the Lounge lets others make spin-offs of it, and whoever does not want that turns it
 * off (src/page/door.ts). A work that was there before is flipped by nobody but its maker; one with a link alone stays shut.
 */
beforeEach(fakeClock);
afterEach(() => { vi.useRealTimers(); });
type W = ReturnType<typeof world>;
const made = async (w: W): Promise<string> => { const id = ((await w.put()).out[0] as { id: string }).id; await w.rest(); return id; };
const post = async (w: W, id: string, what: string, body: object): Promise<unknown> => (await w.timed(async () => (await w.web(`/api/pages/${id}/${what}`, { method: 'POST', body: JSON.stringify(body) })).json())).out;
const row = (w: W, id: string) => w.raw.prepare('SELECT remix_ok AS ok, remix_asked_at IS NOT NULL AS said FROM pages WHERE id = ?').get(id);
const other = async (w: W, id: string): Promise<boolean> => (await openTo({ DB: w.db } as never, 'someone', id)) !== null;

describe('spin-offs of a work in the Lounge', () => {
  it('are open once it goes there, and shut again when it leaves, where its maker said nothing', async () => {
    const w = world({ phone: 1000, rest: 1000 }), id = await made(w);
    expect([row(w, id), await spinsAt(w.db, id), await other(w, id)]).toEqual([{ ok: 0, said: 0 }, null, false]);
    expect(await post(w, id, 'lounge', { on: true })).toEqual({ ok: true, lounge: 'waits', spins: true }); await w.rest();
    expect([row(w, id), await other(w, id)]).toEqual([{ ok: 1, said: 0 }, true]);
    await post(w, id, 'lounge', { on: false });
    expect([row(w, id), await spinsAt(w.db, id), await other(w, id)]).toEqual([{ ok: 0, said: 0 }, null, false]);
  });

  it('are turned off by one press, on its way there too, and stay off through every way back in', async () => {
    const w = world({ phone: 1000, rest: 60_000 }), id = ((await w.put()).out[0] as { id: string }).id;
    expect(await post(w, id, 'lounge', { on: true })).toEqual({ ok: true, lounge: 'waits', spins: true });
    expect(await post(w, id, 'remixable', { on: false })).toEqual({ ok: true, on: false });
    await w.rest();
    expect([w.page(id).lounge_at !== null, row(w, id), await spinsAt(w.db, id), await other(w, id)]).toEqual([true, { ok: 0, said: 1 }, false, false]);
    await post(w, id, 'lounge', { on: false });
    expect(await post(w, id, 'lounge', { on: true })).toEqual({ ok: true, lounge: 'in', spins: false });
    await toLounge(w.db, id, false); await toLounge(w.db, id, true);
    expect(await other(w, id)).toBe(false);
  });

  it('are not opened by itself for a maker who said so of all their new works, and a work\'s own press still opens it', async () => {
    const w = world({ phone: 1000, rest: 60_000 }), id = ((await w.put()).out[0] as { id: string }).id;
    const maker = (w.raw.prepare('SELECT made_by AS by FROM pages WHERE id = ?').get(id) as { by: string }).by;
    await setSpinsBy(w.db, maker, false);
    expect(await spinsBy(w.db, maker)).toBe(false);
    expect(await post(w, id, 'lounge', { on: true })).toEqual({ ok: true, lounge: 'waits', spins: false });
    await w.rest();
    expect([w.page(id).lounge_at !== null, row(w, id), await other(w, id)]).toEqual([true, { ok: 0, said: 0 }, false]);
    await post(w, id, 'remixable', { on: true });
    expect(await other(w, id)).toBe(true);
  });

  it('open as the check lets it in, by itself', async () => {
    const w = world({ phone: 1000, rest: 60_000 }), id = ((await w.put()).out[0] as { id: string }).id;
    await post(w, id, 'lounge', { on: true });
    expect(row(w, id)).toEqual({ ok: 0, said: 0 });
    await w.rest();
    expect([row(w, id), await other(w, id)]).toEqual([{ ok: 1, said: 0 }, true]);
  });

  it('are not opened for a work that was in the Lounge before, whatever is done to it but its maker\'s press', async () => {
    const w = world({ phone: 1000, rest: 1000 }), id = await made(w);
    w.raw.prepare('UPDATE pages SET lounge_at = 5 WHERE id = ?').run(id);
    await post(w, id, 'lounge', { on: true });
    await toLounge(w.db, id, true);
    await w.timed(() => publishPage(w.env, 'g_1', { html: html('Changed') }, fetch, 'person', id));
    await w.rest();
    expect([row(w, id), await spinsAt(w.db, id), await other(w, id)]).toEqual([{ ok: 0, said: 0 }, false, false]);
    await post(w, id, 'remixable', { on: true });
    expect(await other(w, id)).toBe(true);
  });

  it('a yes said is kept when it leaves; a no in the upload is a no', async () => {
    const w = world({ phone: 1000, rest: 1000 }), a = await made(w);
    await allowRemix(w.db, 'g_1', a, true);
    await toLounge(w.db, a, true); await toLounge(w.db, a, false);
    expect(row(w, a)).toEqual({ ok: 1, said: 1 });
  });

  it('are kept on the original of a Lounge copy, opened as the copy is first made and not as it is brought up to date', async () => {
    const { db, raw } = d1(), kept = new Map<string, Uint8Array>();
    const r2 = { put: async (k: string, v: unknown) => { kept.set(k, v as Uint8Array); }, get: async () => null, head: async () => null, list: async () => ({ objects: [], truncated: false }), delete: async () => {} } as unknown as R2Bucket;
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
    raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_1', 'p1', 't', 'T', 1, 1)").run();
    const put = (id: string) => raw.prepare("INSERT INTO pages (id, track_id, made_by, title, color, made_at, updated_at, origin, place) VALUES (?, 'tr_1', 'p1', 'T', '#000', 1, 1, 'person', '')").run(id);
    const ok = (id: string) => (raw.prepare('SELECT remix_ok AS ok FROM pages WHERE id = ?').get(id) as { ok: number }).ok;
    put('pg_a'); put('pg_b');
    const [a] = await shareCopy({ DB: db, R2: r2 }, 'p1', 'pg_a') as [{ id: string }, number];
    expect([ok('pg_a'), ok(a.id), await spinsAt(db, a.id), await spinsAt(db, 'pg_a')]).toEqual([1, 0, true, true]);
    // One shared before this, and shared again.
    const [b] = await shareCopy({ DB: db, R2: r2 }, 'p1', 'pg_b') as [{ id: string }, number];
    raw.prepare("UPDATE pages SET remix_ok = 0 WHERE id = 'pg_b'").run();
    await shareCopy({ DB: db, R2: r2 }, 'p1', 'pg_b');
    expect(ok('pg_b')).toBe(0);
    await toLounge(db, b.id, false);
    await toLounge(db, a.id, false);
    expect([ok('pg_a'), await spinsAt(db, 'pg_a')]).toEqual([0, null]);
  });

  it('a yes from before it was kept as said stays a yes', () => {
    expect(readFileSync(new URL('../migrations/0096_spin_off_said.sql', import.meta.url), 'utf8')).toMatch(/SET remix_asked_at = .* WHERE remix_ok = 1 AND remix_asked_at IS NULL/);
  });
});

describe('the agent and the card', () => {
  const said = async (w: W, name: string, args: Record<string, unknown>): Promise<string> => (await w.call(name, args)).out.content[0]!.text;
  it('say that it is on as the work goes up, and turn it off alone, with no page sent again', async () => {
    const w = world({ phone: 1000, rest: 1000 }), id = await made(w);
    expect(await said(w, 'page_status', { id })).not.toContain('spin-offs');
    await post(w, id, 'lounge', { on: true });
    expect(await said(w, 'page_status', { id })).toContain('spin-offs: on');
    expect(await said(w, 'update_page', { id, spin_off: false })).toContain('spin-offs are off');
    expect([await said(w, 'page_status', { id }).then((t) => t.includes('spin-offs: off')), await other(w, id)]).toEqual([true, false]);
  });
  it('give the card its state each time it asks, and take its one press', async () => {
    const w = world({ phone: 1000, rest: 1000 }), id = await made(w), env = w.env;
    const open = async (have?: string) => (await openPage(env, 'g_1', id, 'https://staging.tiffin.club', '', have)) as { spins?: boolean; stamp?: string };
    const first = await open();
    expect('spins' in first).toBe(false);
    await post(w, id, 'lounge', { on: true });
    expect((await open(first.stamp)).spins).toBe(true);
    expect(await pageAction(w.env as never, 'someone', id, { spins: false }, '')).toBeNull();
    expect(await pageAction(w.env as never, 'g_1', id, { spins: false }, '')).toEqual({ spins: false });
    expect((await open(first.stamp)).spins).toBe(false);
    expect(cards('https://staging.tiffin.club')[0]!.text).toContain("tool('page_action', { page: of, spins: !on })");
  });
});

describe('the works that were in the Lounge before', () => {
  it('are opened by one press of their maker, but for any they said a word of, and shut again exactly as they were', async () => {
    const w = world({ phone: 1000, rest: 1000 }), id = await made(w);
    const add = (n: string, lounge: number | null, said: number | null, by = 'g_1', origin = 'person', of: string | null = null) => { w.raw.prepare("INSERT INTO pages (id, track_id, made_by, title, color, made_at, updated_at, origin, place, lounge_at, remix_asked_at, copy_of) SELECT ?, track_id, ?, title, color, 1, 1, ?, place, ?, ?, ? FROM pages WHERE id = ?").run(n, by, origin, lounge, said, of, id); return n; };
    w.raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_2', 'b@x.example', 'B', '', 1)").run();
    const [was, no, linked, theirs, original] = [add('pg_was', 5, null), add('pg_no', 5, 9), add('pg_linked', null, null), add('pg_theirs', 5, null, 'g_2'), add('pg_original', null, null)];
    const copy = add('pg_copy', 5, null, 'g_1', 'share', original);
    const ok = () => [was, no, linked, theirs, original, copy].map((x) => (row(w, x) as { ok: number }).ok);
    const all = async (body?: object): Promise<unknown> => (await w.timed(async () => (await w.web('/api/pages?in=spins', body ? { method: 'POST', body: JSON.stringify(body) } : {})).json())).out;
    expect([await all(), ok()]).toEqual([{ left: 2 }, [0, 0, 0, 0, 0, 0]]);
    const { ids } = await all({}) as { ids: string[] };
    expect([ids.sort(), ok(), await all()]).toEqual([[original, was].sort(), [1, 0, 0, 0, 1, 0], { left: 0 }]);
    expect(await other(w, copy)).toBe(true);
    // One turned either way since is theirs, and is not swept back with the rest.
    await allowRemix(w.db, 'g_1', was, true);
    expect([await all({ shut: [...ids, theirs, no] }), ok()]).toEqual([{ ids: [original] }, [1, 0, 0, 0, 0, 0]]);
    expect((await w.web('/api/pages?in=spins', {}, null)).status).toBe(401);
  });
});
