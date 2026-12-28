import { describe, expect, it } from 'vitest';
import { twinWorld, type At, type TwinWorld } from './twin-world.js';

/*
 * Owner 2026-12-22: the pages a person fixed, apart from the Lounge's feed. For each the last change in one line, when, and
 * whether they looked since; a delta gives only what moved. A person sees their own list, of this place, and of pages they
 * may still see.
 */
type Item = { id: string; title: string; kind: string; muted: boolean; updated_at: number; changed_at: number | null; change_id: number | null; changelog_line: string; version: number | null; unread: boolean; unread_changes: number; link: string; cover: string | null; maintainer: unknown };
type Shelf = { at: number; cursor: number; items: Item[]; removed: { id: string; removed_at: number }[] };
const VAULT_SECRET = Buffer.alloc(32, 7).toString('base64');
const shelf = async (w: TwinWorld, q = '', person = 'p1', at: At = 'staging'): Promise<Shelf> => await (await w.go(at, '/api/subscriptions' + q, 'GET', undefined, person)).json() as Shelf;
const fix = async (w: TwinWorld, id: string, body: object = {}, person = 'p1', at: At = 'staging'): Promise<[number, Record<string, unknown>]> => { const r = await w.go(at, `/api/pages/${id}/subscription`, 'POST', body, person); return [r.status, await r.json() as Record<string, unknown>]; };
const change = (w: TwinWorld, id: string, n: number, line: string, person = 'p1') => w.tool('staging', 'set_page_data', { id, data: { n }, change_description: line }, person);

describe('a page fixed to look at again', () => {
  it('is listed with its last line, read; unread once it changes; read again once it comes on stage', async () => {
    const w = await twinWorld(), a = await w.page('staging', 'Quakes', 'Quakes'), b = await w.page('staging', 'Tides', 'Tides');
    expect(await fix(w, a.id, { on: true, kind: 'pin' })).toEqual([200, { ok: true, kind: 'pin', at: expect.any(Number), unread: false }]);
    await fix(w, b.id, { kind: 'subscribe' });
    const first = await shelf(w);
    expect(first.items.find((i) => i.id === a.id)).toMatchObject({ title: 'Quakes', tiffin: 'Quakes', tr: a.tiffin, kind: 'pin', unread: false, unread_changes: 0, changelog_line: '처음 올라감 — Quakes', version: 1, change_id: expect.any(Number), updated_at: expect.any(Number), muted: false, maintainer: null });
    expect(first.cursor).toBe(Math.max(...first.items.map((i) => i.change_id!)));
    expect(first.removed).toEqual([]);

    await change(w, a.id, 2, 'A big one'); await change(w, a.id, 3, 'And another');
    const delta = await shelf(w, `/delta?after=${first.cursor}`);
    expect(delta.items).toMatchObject([{ id: a.id, unread: true, unread_changes: 2, changelog_line: 'And another', version: 3 }]);
    expect(delta.cursor).toBe(delta.items[0]!.change_id);
    expect((await shelf(w)).items.map((i) => i.id)).toEqual([a.id, b.id]);
    // Nothing newer: nothing to say, and the cursor stands.
    expect(await shelf(w, `/delta?after=${delta.cursor}`)).toMatchObject({ cursor: delta.cursor, items: [] });

    expect((await w.go('staging', `/api/pages/${a.id}/seen`, 'POST', {})).status).toBe(200);
    expect((await shelf(w, `/delta?after=${first.cursor}`)).items).toMatchObject([{ id: a.id, unread: false, unread_changes: 0 }]);
  });

  it('is told as let go of, since a time or a change, and begins again with nothing unread', async () => {
    const w = await twinWorld(), a = await w.page('staging', 'Quakes', 'Quakes');
    const since = Date.now() - 1, [, { at }] = await fix(w, a.id, { kind: 'subscribe' }), { cursor } = await shelf(w);
    await new Promise((r) => setTimeout(r, 5));
    expect(await fix(w, a.id, { on: false })).toEqual([200, { ok: true, removed: true }]);
    for (const q of [`/delta?since=${since}`, `/delta?after=${cursor}`, `?since=${since}`]) expect([q, await shelf(w, q)]).toMatchObject([q, { items: [], removed: [{ id: a.id, removed_at: expect.any(Number) }] }]);
    expect((await shelf(w, `/delta?since=${Date.now() + 1000}`)).removed).toEqual([]);
    expect((await shelf(w)).removed).toEqual([]);
    await change(w, a.id, 2, 'While away');
    const [, again] = await fix(w, a.id);
    expect(again).toMatchObject({ kind: 'pin', unread: false });
    expect(again.at as number).toBeGreaterThan(at as number);
    expect((await shelf(w, `/delta?since=${since}`))).toMatchObject({ items: [{ id: a.id, unread: false }], removed: [] });
  });

  it('fixed twice keeps when it was fixed and what is unread; muted, it is never unread and stands last', async () => {
    const w = await twinWorld(), a = await w.page('staging', 'A', 'A'), b = await w.page('staging', 'B', 'B');
    const [, one] = await fix(w, a.id); await fix(w, b.id); await change(w, a.id, 2, 'x');
    expect(await fix(w, a.id, { kind: 'subscribe' })).toEqual([200, { ok: true, kind: 'subscribe', at: one.at, unread: true }]);
    expect((await fix(w, a.id))[1]).toMatchObject({ kind: 'subscribe' });
    await fix(w, a.id, { muted: true });
    expect((await shelf(w)).items.map((i) => [i.id, i.unread, i.muted])).toEqual([[b.id, false, false], [a.id, false, true]]);
  });

  it('all at once is seen up to a change, never past it or back', async () => {
    const w = await twinWorld(), a = await w.page('staging', 'A', 'A'), b = await w.page('staging', 'B', 'B');
    await fix(w, a.id); await fix(w, b.id);
    await change(w, a.id, 2, 'x'); const { cursor } = await shelf(w); await change(w, b.id, 2, 'y');
    expect((await w.go('staging', '/api/subscriptions/seen-all', 'POST', { up_to: cursor })).status).toBe(200);
    expect((await shelf(w)).items.map((i) => [i.id, i.unread])).toEqual([[b.id, true], [a.id, false]]);
    await w.go('staging', '/api/subscriptions/seen-all', 'POST', { up_to: 0 });
    expect((await shelf(w)).items.map((i) => i.unread)).toEqual([true, false]);
    expect((await w.go('staging', '/api/subscriptions/seen-all', 'POST', {})).status).toBe(400);
  });
});

describe('who may fix a page, and who sees it', () => {
  it('nobody signed out, no write without the app\'s header, no page they may not see, no other place', async () => {
    const w = await twinWorld({ VAULT_SECRET }), a = await w.page('staging', 'A', 'A'), h = await w.page('hermes', 'H', 'H');
    expect((await w.go('staging', '/api/subscriptions', 'GET', undefined, '')).status).toBe(401);
    expect(await fix(w, a.id, {}, '')).toEqual([401, { error: 'SIGN_IN' }]);
    for (const path of [`/api/pages/${a.id}/subscription`, '/api/subscriptions/seen-all']) expect((await w.go('staging', path, 'POST', {}, 'p1', { 'x-tiffin': '' })).status).toBe(403);
    expect(await fix(w, a.id, { kind: 'like' })).toEqual([400, { error: 'BAD_KIND' }]);
    // Another's private page is answered as one that never was; so is a page of the other place, one in the Trash, and one never fixed.
    const never = await fix(w, 'pg_neverneverneve');
    expect(never).toEqual([404, { error: 'NOT_FOUND' }]);
    expect(await fix(w, a.id, {}, 'p2')).toEqual(never);
    expect(await fix(w, a.id, { k: 'g1.' + 'x'.repeat(43) }, 'p2')).toEqual(never);
    expect(await fix(w, a.id, { on: false }, 'p2')).toEqual(never);
    expect(await fix(w, h.id)).toEqual(never);
    expect((await fix(w, h.id, {}, 'p1', 'hermes'))[0]).toBe(200);
    expect((await shelf(w)).items).toEqual([]);
    expect((await shelf(w, '', 'p1', 'hermes')).items.map((i) => i.id)).toEqual([h.id]);
    await w.go('staging', `/api/pages/${a.id}`, 'DELETE');
    expect(await fix(w, a.id)).toEqual(never);
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM page_subscriptions').get()).toEqual({ n: 1 });
  });

  it('a page fixed by its link gives that link back, and is gone from the list, unsaid, once the link is stopped or the page leaves the Lounge', async () => {
    const w = await twinWorld({ VAULT_SECRET }), a = await w.page('staging', 'A', 'Private'), l = await w.page('staging', 'L', 'Lounge');
    const { key } = await (await w.go('staging', `/api/pages/${a.id}/link`, 'POST', {})).json() as { key: string };
    await w.go('staging', `/api/pages/${l.id}/lounge`, 'POST', {});
    expect((await fix(w, a.id, { k: key }, 'p2'))[0]).toBe(200);
    expect((await fix(w, l.id, {}, 'p2'))[0]).toBe(200);
    expect(w.raw.prepare('SELECT page_id, key_gen FROM page_subscriptions ORDER BY key_gen').all()).toEqual([{ page_id: l.id, key_gen: null }, { page_id: a.id, key_gen: 2 }]);
    w.raw.prepare("INSERT INTO page_maintainers (page_id, mode, created_at, updated_at, updated_by) VALUES (?, 'agent', 0, 0, 'person')").run(a.id);
    const got = (await shelf(w, '', 'p2')).items;
    expect(got.find((i) => i.id === a.id)).toMatchObject({ link: `https://staging.tiffin.club/?p=${a.id}&k=${key}`, maintainer: null });
    expect(got.find((i) => i.id === l.id)!.link).toBe(`https://staging.tiffin.club/?p=${l.id}`);
    // How it is kept is its owner's to see.
    await fix(w, a.id); expect((await shelf(w)).items).toMatchObject([{ id: a.id, maintainer: { mode: 'agent', state: 'active', next_at: null } }]);
    await w.go('staging', `/api/pages/${a.id}/link`, 'POST', { stop: true });
    await w.go('staging', `/api/pages/${l.id}/lounge`, 'POST', { on: false });
    await change(w, a.id, 2, 'Not for them');
    for (const q of ['', '/delta?after=0', '?since=0']) expect(await shelf(w, q, 'p2')).toMatchObject({ items: [], removed: [] });
    // They can still let go of it.
    expect((await fix(w, a.id, { on: false }, 'p2'))[0]).toBe(200);
  });

  it('a page taken down, hidden or in the Trash is not listed, and one from before changes were kept has no line and is not unread', async () => {
    const w = await twinWorld(), ids = [];
    for (const s of ['A', 'B', 'C', 'D']) { const p = await w.page('staging', s, s); await fix(w, p.id); ids.push(p.id); }
    for (const [i, c] of ['disabled_at', 'hidden_at', 'deleted_at'].entries()) w.raw.prepare(`UPDATE pages SET ${c} = 1 WHERE id = ?`).run(ids[i]!);
    w.raw.prepare('DELETE FROM page_changes').run();
    expect((await shelf(w)).items).toMatchObject([{ id: ids[3], changelog_line: '', change_id: null, unread: false, unread_changes: 0 }]);
  });
});

describe('what it costs', () => {
  it('two reads however many pages, 200 at the most, and a delta cut short leaves nothing out', async () => {
    const w = await twinWorld(), one = await w.page('staging', 'A', 'A');
    for (let i = 0; i < 230; i++) {
      const id = 'pg_' + String(i).padStart(16, 'a');
      w.raw.prepare("INSERT INTO pages (id, track_id, made_by, title, color, made_at, updated_at) VALUES (?, ?, 'p1', ?, '#000000', 0, ?)").run(id, one.tiffin, 'T' + i, 1000 + i);
      w.raw.prepare("INSERT INTO page_changes (page_id, at, by, via, line) VALUES (?, ?, 'pipe', 'pipe', 'x')").run(id, 1000 + i);
      w.raw.prepare("INSERT INTO page_subscriptions (person_id, page_id, at) VALUES ('p1', ?, 0)").run(id);
    }
    let reads = 0; const prepare = w.db.prepare.bind(w.db);
    w.db.prepare = ((sql: string) => { if (/page_subscriptions/.test(sql)) reads++; return prepare(sql); }) as typeof w.db.prepare;
    expect((await shelf(w, '?limit=900')).items).toHaveLength(200);
    expect(reads).toBe(1);
    const got = new Set<string>(); let after = 1;
    for (let i = 0; i < 4; i++) { const d = await shelf(w, `/delta?after=${after}&limit=100`); d.items.forEach((x) => got.add(x.id)); after = d.cursor; }
    expect(got.size).toBe(230);
    expect(reads).toBe(9);
    got.clear(); let since = 1;
    for (let i = 0; i < 4; i++) { const d = await shelf(w, `/delta?since=${since}&limit=100`); d.items.forEach((x) => got.add(x.id)); since = d.at; }
    expect(got.size).toBe(230);
  });
});
