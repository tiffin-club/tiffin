import { describe, expect, it } from 'vitest';
import { keepTiffin } from '../src/keep/keeper.js';
import { patchData, replaceHtml } from '../src/page/bundle.js';
import { CHANGES_KEPT, keysOf, movedOf, oneLine, purgeChanges, type ChangeRow } from '../src/page/changes.js';
import { shareCopy, copyIdOf } from '../src/page/copy.js';
import { floorPage } from './floor.js';
import { sha256, twinWorld, type TwinWorld } from './twin-world.js';
import { pressKeep } from './press-keep.js';

/*
 * Owner 2026-12-22: every change a person can see is one row, in order, with one line. A pipe's refill makes no version,
 * so its row names the data it brought and the page's data can be brought back by it.
 */
const ledger = async (w: TwinWorld, id: string, q = ''): Promise<ChangeRow[]> => ((await (await w.go('staging', `/api/pages/${id}/changes${q}`)).json()) as { changes: ChangeRow[] }).changes;
const data = (w: TwinWorld, id: string): unknown => JSON.parse(w.store.text(`pages/${id}/data.json`));
const quakes = { kind: 'api', url: 'https://api.example/q', gives: ['mag'], pick: ['mag', 'at'], into: { 'now.mag': 'mag', 'now.at': 'at', place: 'place' } };
/** Agrees a pipe on a page and has staging's clock keep it once with this answer. */
async function refill(w: TwinWorld, p: { id: string; tiffin: string }, answer: unknown) {
  w.raw.prepare('UPDATE tracks SET upkeep = ?, seen = NULL WHERE id = ?').run(JSON.stringify({ grows: 'one', watch: ['quakes'], note: 'n', sources: [{ ...quakes, pick: ['mag', 'at', 'place'], page: p.id }] }), p.tiffin);
  return keepTiffin(w.envOf('staging') as never, { id: p.tiffin, person: 'p1' }, {}, async () => Response.json(answer));
}

describe('a page\'s changes', () => {
  it('keeps at most three plain values of what moved, a list\'s under the list\'s name, long words cut', () => {
    expect(movedOf({ rows: [['21:58', 'Vienna'], ['22:14', 'Venice']] }, { rows: [['22:05', 'Vienna'], ['22:14', 'Venice']] })).toEqual([['rows', '21:58', '22:05']]);
    expect(movedOf({ a: 1, b: 2, c: 3, d: 4 }, { a: 2, b: 3, c: 4, d: 5 })).toHaveLength(3);
    expect(movedOf(null, { a: { b: 1 } })).toEqual([['b', null, 1]]);
    expect((movedOf({ t: 'x' }, { t: 'y'.repeat(500) })[0]![2] as string).length).toBeLessThanOrEqual(60);
    expect(movedOf({ a: 1 }, { a: 1 })).toEqual([]);
  });
  it('one row for each way a page is written, newest first, each with its line, keys and version', async () => {
    const w = await twinWorld(), p = await w.page('staging', 'Quakes', 'Quakes now', { data: { now: { mag: 1, at: 'a' }, place: 'Jeju', left: 1 } }), env = w.envOf('staging') as never;
    await w.tool('staging', 'update_page', { id: p.id, html: floorPage('<p>two</p>'), change_description: 'New chart\nand  wording' }); await pressKeep(env, p.id);
    expect((await w.go('staging', `/api/pages/${p.id}/data`, 'PATCH', { now: { mag: 2, at: 'a' }, place: 'Jeju', left: 2 })).status).toBe(200);
    expect(await refill(w, p, { mag: 3, at: 'b', place: 'Jeju' })).toMatchObject({ piped: 1 });
    expect((await w.go('staging', `/api/pages/${p.id}/restore`, 'POST', { version: 1 })).status).toBe(200);
    expect(await replaceHtml(env, 'p1', p.id, floorPage('<p>better</p>'))).toEqual({ ok: true });
    const rows = await ledger(w, p.id);
    expect(rows.map((r) => [r.via, r.by, r.version, r.line, r.keys])).toEqual([
      ['system', 'tiffin', 5, 'tiffin이 다듬음', null],
      ['restore', 'person', 4, '판 1로 되돌림', null],
      ['pipe', 'pipe', null, '자동 갱신 — now.mag, now.at', ['now.mag', 'now.at']],
      ['data', 'person', 3, '데이터 수정 — now, left', ['now', 'left']],
      ['update', 'app:Claude', 2, 'New chart and wording', null],
      ['publish', 'app:Claude', 1, '처음 올라감 — Quakes now', null],
    ]);
    expect(rows.map((r) => r.id)).toEqual([...rows.map((r) => r.id)].sort((a, b) => b - a));
    // What moved, by its values: the pipe's own paths, the person's anywhere in the data; none where no data changed.
    expect(rows.map((r) => r.moved)).toEqual([null, null, [['mag', 2, 3], ['at', 'a', 'b']], [['mag', 1, 2], ['left', 1, 2]], null, null]);
    expect(rows[2]!.data_sha).toBe(sha256(JSON.stringify({ now: { mag: 3, at: 'b' }, place: 'Jeju', left: 2 })));
    // Newer than one read already, and no more than asked.
    expect((await ledger(w, p.id, `?after=${rows[2]!.id}`)).map((r) => r.id)).toEqual([rows[0]!.id, rows[1]!.id]);
    expect(await ledger(w, p.id, '?limit=1')).toHaveLength(1);
    // Each version names the change that made it.
    const { versions } = await (await w.go('staging', `/api/pages/${p.id}/versions`)).json() as { versions: { version: number; change_id: number }[] };
    expect(versions.map((v) => [v.version, v.change_id])).toEqual(rows.filter((r) => r.version).map((r) => [r.version, r.id]));
  });

  it('says nothing for data that is what the page already showed', async () => {
    const w = await twinWorld(), p = await w.page('staging', 'Quakes', 'Q', { data: { now: { mag: 1, at: 'a' }, place: 'Jeju' } });
    expect((await w.tool('staging', 'set_page_data', { id: p.id, data: { now: { mag: 1, at: 'a' }, place: 'Jeju' } })).structured).toMatchObject({ change_id: null });
    await refill(w, p, { mag: 1, at: 'a', place: 'Jeju' });
    expect(await ledger(w, p.id)).toHaveLength(1);
    const said = (await w.tool('staging', 'set_page_data', { id: p.id, data: { now: { mag: 9, at: 'a' }, place: 'Jeju' }, change_description: 'A big one' })).structured!;
    expect((await ledger(w, p.id))[0]).toMatchObject({ id: said.change_id, line: 'A big one', by: 'app:Claude', via: 'data' });
  });

  it('are its owner\'s alone, and carry the page\'s own place', async () => {
    const w = await twinWorld(), h = await w.page('hermes', 'Quakes', 'On Hermes', { data: { now: { mag: 1, at: 'a' }, place: 'Jeju' } });
    await refill(w, h, { mag: 2, at: 'b', place: 'Jeju' });
    expect(w.raw.prepare('SELECT place, via FROM page_changes ORDER BY id').all()).toEqual([{ place: 'hermes', via: 'publish' }, { place: 'hermes', via: 'pipe' }]);
    expect((await w.go('staging', `/api/pages/${h.id}/changes`)).status).toBe(404);
    expect((await w.go('hermes', `/api/pages/${h.id}/changes`, 'GET', undefined, 'p2')).status).toBe(403);
    expect((await w.go('hermes', `/api/pages/${h.id}/changes`, 'GET', undefined, '')).status).toBe(401);
  });

  it('move updated_at on, even within one millisecond', async () => {
    const w = await twinWorld(), p = await w.page('staging', 'Quakes', 'Q'), later = Date.now() + 5000;
    w.raw.prepare('UPDATE pages SET updated_at = ? WHERE id = ?').run(later, p.id);
    await patchData(w.envOf('staging') as never, 'p1', p.id, { n: 2 });
    expect(w.raw.prepare('SELECT updated_at FROM pages WHERE id = ?').get(p.id)).toEqual({ updated_at: later + 1 });
  });

  it('of its Lounge copy: put up, given its data, brought up to date; sharing it again unchanged is no change, and no note of the owner\'s goes with it', async () => {
    const w = await twinWorld(), p = await w.page('staging', 'Quakes', 'Q'), env = w.envOf('staging') as never, copy = await copyIdOf(p.id);
    await shareCopy(env, 'p1', p.id); await shareCopy(env, 'p1', p.id);
    await w.tool('staging', 'set_page_data', { id: p.id, data: { n: 5 }, change_description: 'For my sister' });
    expect(data(w, copy)).toEqual({ n: 5 });
    // What waits for its maker's yes is no change of the copy; what they kept is.
    await w.tool('staging', 'update_page', { id: p.id, html: floorPage('<p>two</p>'), change_description: 'Her words', hold: true }); await shareCopy(env, 'p1', p.id);
    const rows = (): unknown[] => w.raw.prepare('SELECT via, line FROM page_changes WHERE page_id = ? ORDER BY id').all(copy), had = [{ via: 'publish', line: '처음 올라감 — Q' }, { via: 'data', line: '데이터 수정 — n' }];
    expect(rows()).toEqual(had);
    w.raw.prepare('UPDATE pages SET updated_at = updated_at - 5 WHERE id = ?').run(copy);
    await pressKeep(env, p.id); await shareCopy(env, 'p1', p.id);
    expect(rows()).toEqual([...had, { via: 'update', line: '내용 수정' }]);
  });
});

describe('a page\'s data alone, brought back by its hash', () => {
  it('undoes a pipe\'s refill, over HTTP and by an agent, and is a change itself', async () => {
    const w = await twinWorld(), good = { now: { mag: 1, at: 'a' }, place: 'Jeju' }, p = await w.page('staging', 'Quakes', 'Q', { data: good });
    await refill(w, p, { mag: -999, at: 'x', place: 'Jeju' });
    const bad = data(w, p.id);
    const listed = (await w.tool('staging', 'list_page_versions', { id: p.id })).text;
    expect(listed).toMatch(new RegExp(`자동 갱신 — now.mag, now.at; data_sha ${sha256(JSON.stringify(bad))}`));
    const r = await w.go('staging', `/api/pages/${p.id}/restore`, 'POST', { data_sha: sha256(JSON.stringify(good)) });
    expect(r.status).toBe(200);
    expect(data(w, p.id)).toEqual(good);
    const [top] = await ledger(w, p.id);
    expect(await r.json()).toMatchObject({ id: p.id, data_sha: sha256(JSON.stringify(good)), change_id: top!.id });
    // Version 1 already has this data, so no version is made for it.
    expect(top).toMatchObject({ via: 'restore', by: 'person', version: null, line: '데이터 되돌림', data_sha: sha256(JSON.stringify(good)), keys: ['now'] });
    const again = await w.tool('staging', 'revert_page', { id: p.id, data_sha: sha256(JSON.stringify(bad)), change_description: 'It was right' });
    expect(again.error).toBe(false);
    expect(data(w, p.id)).toEqual(bad);
    expect((await ledger(w, p.id))[0]).toMatchObject({ id: again.structured!.change_id, line: 'It was right', version: 2 });
  });
  it('is refused, and nothing written, when it is another page\'s, is no longer kept, or is no hash', async () => {
    const w = await twinWorld(), p = await w.page('staging', 'Quakes', 'Q', { data: { n: 1 } }), o = await w.page('staging', 'Other', 'O', { data: { n: 7 } });
    const back = async (body: unknown, person = 'p1') => { const r = await w.go('staging', `/api/pages/${p.id}/restore`, 'POST', body, person); return [r.status, (await r.json() as { error?: string }).error]; };
    expect(await back({ data_sha: sha256(JSON.stringify({ n: 7 })) })).toEqual([410, 'VERSION_GONE']);
    await w.go('staging', `/api/pages/${p.id}/data`, 'PATCH', { n: 2 });
    w.store.kept.delete(`pages/${p.id}/data/${sha256('{"n":1}')}.json`);
    expect(await back({ data_sha: sha256('{"n":1}') })).toEqual([410, 'VERSION_GONE']);
    expect(await back({ data_sha: '../../x' })).toEqual([400, 'BAD_VERSION']);
    expect(await back({ data_sha: sha256('{"n":2}') }, 'p2')).toEqual([403, 'NOT_YOURS']);
    expect((await w.tool('staging', 'revert_page', { id: p.id })).error).toBe(true);
    expect([data(w, p.id), data(w, o.id)]).toEqual([{ n: 2 }, { n: 7 }]);
    expect(await ledger(w, p.id)).toHaveLength(2);
  });
});

describe('a line and its keeping', () => {
  it('is one line, never empty, at most 200 characters as a person counts them', () => {
    expect(oneLine(' a\r\n\tb\u0007 c\u2028d ')).toBe('a b c d');
    expect(oneLine(' \n ')).toBe('변경');
    const long = oneLine('🌊'.repeat(300));
    expect([...long]).toHaveLength(200);
    expect(long.endsWith('🌊…')).toBe(true);
  });
  it('names what differs, at most twenty', () => {
    expect(keysOf({ a: 1, b: { c: 1 } }, { a: 1, b: { c: 2 }, d: 3 })).toEqual(['b', 'd']);
    expect(keysOf({ rows: [{ v: 1 }] }, { rows: [{ v: 2 }] }, ['rows.0.v', 'gone'])).toEqual(['rows.0.v']);
    expect(keysOf(null, Object.fromEntries(Array.from({ length: 30 }, (_, i) => ['k' + i, i])))).toHaveLength(20);
    expect(keysOf([1], [2])).toEqual([]);
  });
  it('is kept 200 a page and 90 days, its newest always, and goes with the page', async () => {
    const w = await twinWorld(), a = await w.page('staging', 'A', 'A'), b = await w.page('staging', 'B', 'B'), now = Date.now();
    const put = w.raw.prepare("INSERT INTO page_changes (page_id, at, by, via, line) VALUES (?, ?, 'pipe', 'pipe', 'x')");
    for (let i = 0; i < CHANGES_KEPT + 5; i++) put.run(a.id, now);
    w.raw.prepare('UPDATE page_changes SET at = 1 WHERE page_id = ?').run(b.id); put.run(b.id, 2);
    await purgeChanges(w.db, now);
    const n = (id: string) => (w.raw.prepare('SELECT COUNT(*) AS n FROM page_changes WHERE page_id = ?').get(id) as { n: number }).n;
    expect([n(a.id), n(b.id)]).toEqual([CHANGES_KEPT, 1]);
    await w.go('staging', `/api/pages/${a.id}`, 'DELETE'); await w.go('staging', `/api/pages/${a.id}/forever`, 'DELETE');
    expect(n(a.id)).toBe(0);
    expect((await w.go('staging', '/api/delete', 'POST', {})).status).toBe(200);
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM page_changes').get()).toEqual({ n: 0 });
  });
});
