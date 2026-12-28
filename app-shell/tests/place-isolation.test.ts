import { describe, expect, it } from 'vitest';
import { keepTiffin } from '../src/keep/keeper.js';
import { trackKey } from '../src/track/track.js';
import { floorPage } from './floor.js';
import { seat, twinWorld, type At, type Told } from './twin-world.js';

/*
 * staging and hermes share one database and one person (owner 2026-12-22). What is made in one place is not there in the
 * other: a page or a tiffin of the other place is answered as an id that never was, on every way in, and says nothing of
 * itself. Staging's clock alone keeps every place.
 */
const NEVER = 'pg_neverneverneve';
const TOOLS: [string, Record<string, unknown>][] = [
  ['update_page', { html: floorPage('<p>changed</p>'), change_description: 'x' }], ['set_page_data', { data: { n: 2 } }],
  ['list_page_versions', {}], ['get_page_version', { version: 1 }], ['revert_page', { version: 1 }], ['get_page_source', {}],
  ['delete_page', {}], ['restore_page', {}], ['page_status', {}], ['open_page', {}], ['page_action', { set: { a: 1 } }],
];
const argOf = (name: string): string => (name === 'open_page' || name === 'page_action' ? 'page' : 'id');

describe.each([['hermes', 'staging'], ['staging', 'hermes']] as [At, At][])('from %s, a page made on %s', (here, there) => {
  it('is out of reach of every tool, answered as an id that never was, and stands as it stood', async () => {
    const w = await twinWorld(), { id } = await w.page(there, 'Tides', 'Low tide');
    const row = () => w.raw.prepare('SELECT title, updated_at, deleted_at FROM pages WHERE id = ?').get(id);
    const was = { row: row(), html: w.store.text(`pages/${id}/index.html`), data: w.store.text(`pages/${id}/data.json`) };
    for (const [name, args] of TOOLS) {
      const got = await w.tool(here, name, { [argOf(name)]: id, ...args }), never = await w.tool(here, name, { [argOf(name)]: NEVER, ...args });
      expect([name, got.error]).toEqual([name, true]);
      expect([name, got.text]).toEqual([name, never.text]);
      expect(got.text).not.toContain('Low tide');
    }
    // The page read through the tool an older app has, and a take of it.
    expect((await w.tool(here, 'tiffin_pages', { tiffin: id })).error).toBe(true);
    expect((await w.tool(here, 'publish_page', { take_of: id, title: 'Take', html: floorPage('<p>take</p>') })).error).toBe(true);
    expect({ row: row(), html: w.store.text(`pages/${id}/index.html`), data: w.store.text(`pages/${id}/data.json`) }).toEqual(was);
    // Where it was made it is all there.
    for (const name of ['get_page_source', 'list_page_versions', 'page_status']) expect((await w.tool(there, name, { id })).error).toBe(false);
  });

  it('is out of reach over HTTP too, whatever the route', async () => {
    const w = await twinWorld(), { id } = await w.page(there, 'Tides', 'Low tide');
    for (const [method, tail, body] of [['GET', '/meta'], ['GET', '/versions'], ['PATCH', '/data', { data: 1 }], ['POST', '/restore', { version: 1 }], ['POST', '/seen', {}], ['DELETE', '']] as [string, string, unknown?][]) expect([tail, (await w.go(here, `/api/pages/${id}${tail}`, method, body)).status]).toEqual([tail, 404]);
    expect((await w.go(here, `/play/${id}`)).status).toBe(404);
  });

  it('and its tiffin are in none of the lists, and the tiffin takes no word, no save and no page', async () => {
    const w = await twinWorld(), { id, tiffin } = await w.page(there, 'Tides', 'Low tide');
    await w.go(there, `/api/pages/${id}/lounge`, 'POST', { on: true });
    const lists: Told[] = [await w.tool(here, 'my_tiffins', {}), await w.tool(here, 'my_tracks', {}), await w.tool(here, 'tiffin_pages', { tiffin }), await w.tool(here, 'tiffin_pages', { tiffin: 'Tides' }), await w.tool(here, 'alignment', { tiffin })];
    for (const l of lists) { expect(l.text).not.toContain(id); expect(l.text).not.toContain(tiffin); expect(l.text).not.toContain('Low tide'); }
    for (const path of ['/api/tiffins', '/api/tracks', '/api/feed?tab=mine', '/api/mine/tiffins']) { const t = await (await w.go(here, path)).text(); expect([path, t.includes(id) || t.includes(tiffin)]).toEqual([path, false]); }
    expect((await w.tool(here, 'align', { tiffin, ask: 'More?' })).error).toBe(true);
    expect((await w.tool(here, 'publish_page', { tiffin, title: 'In it', html: floorPage('<p>x</p>') })).error).toBe(true);
    expect((await w.go(here, `/api/tiffins/${tiffin}/align`)).status).toBe(404);
    expect((await w.go(here, `/api/tiffins/${tiffin}/align`, 'POST', { text: 'hi' })).status).toBe(404);
    expect((await w.go(here, `/api/tiffins/${tiffin}/chapters`)).status).toBe(404);
    for (const m of ['POST', 'DELETE']) expect([m, (await w.go(here, `/api/tiffins/${tiffin}/save`, m, {})).status]).toEqual([m, 404]);
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM alignment').get()).toEqual({ n: 0 });
    // Where it was made, each of them answers.
    expect((await w.tool(there, 'my_tiffins', {})).text).toContain(tiffin);
    expect((await w.go(there, `/api/tiffins/${tiffin}/align`)).status).toBe(200);
    expect((await w.go(there, `/api/tiffins/${tiffin}/chapters`)).status).toBe(200);
  });
});

describe('the same subject in both places', () => {
  it('is two tiffins, each with its own pages', async () => {
    const w = await twinWorld();
    const s = await w.page('staging', 'Tides', 'On staging'), h = await w.page('hermes', 'tides', 'On Hermes');
    expect(h.tiffin).not.toBe(s.tiffin);
    expect(w.raw.prepare('SELECT id, place, key FROM tracks ORDER BY place').all()).toEqual([{ id: s.tiffin, place: '', key: 'tides' }, { id: h.tiffin, place: 'hermes', key: 'hermes:tides' }]);
    expect((await w.tool('hermes', 'tiffin_pages', { tiffin: 'Tides' })).text).toContain(h.id);
    expect((await w.page('hermes', 'Tides', 'Again')).tiffin).toBe(h.tiffin);
    expect((await w.go('hermes', '/api/track', 'POST', { subject: 'Knitting' })).status).toBe(200);
    expect(w.raw.prepare("SELECT place FROM tracks WHERE key = 'hermes:knitting'").get()).toEqual({ place: 'hermes' });
  });
  it('a subject that reads like Hermes\'s key is its own', async () => {
    expect(trackKey('', 'Hermes:tides')).toBe(':hermes:tides');
    expect(new Set([trackKey('hermes', 'tides'), trackKey('', 'hermes:tides'), trackKey('', ':hermes:tides'), trackKey('hermes', 'hermes:tides')]).size).toBe(4);
    expect(trackKey('', 'Hermes scarves')).toBe('hermes scarves');
    const w = await twinWorld(), h = await w.page('hermes', 'tides', 'On Hermes'), s = await w.page('staging', 'hermes:tides', 'A myth');
    expect(s.tiffin).not.toBe(h.tiffin);
  });
});

describe('runs', () => {
  it('are listed, read, stopped and asked again only where they were made, and one place\'s make does not hold up the other\'s', async () => {
    const w = await twinWorld();
    for (const [n, place] of [['aaaaaaaaaaaa', ''], ['bbbbbbbbbbbb', 'hermes']] as const) w.raw.prepare("INSERT INTO runs (id, person_id, kind, lock, asked, state, rules, started_at, place) VALUES (?, 'p1', 'make', ?, '{}', 'making', 'x', ?, ?)").run('run_' + n, 'make:' + n, Date.now(), place);
    const ids = async (at: At) => ((await (await w.go(at, '/api/runs')).json()) as { runs: { id: string }[] }).runs.map((r) => r.id);
    expect(await ids('staging')).toEqual(['run_aaaaaaaaaaaa']);
    expect(await ids('hermes')).toEqual(['run_bbbbbbbbbbbb']);
    expect((await w.go('hermes', '/api/runs/run_aaaaaaaaaaaa')).status).toBe(404);
    expect((await w.go('hermes', '/api/runs/run_aaaaaaaaaaaa/again', 'POST', {})).status).toBe(404);
    expect((await w.go('hermes', '/api/runs/run_aaaaaaaaaaaa/stop', 'POST', {})).status).toBe(404);
    expect(w.raw.prepare("SELECT stop FROM runs WHERE id = 'run_aaaaaaaaaaaa'").get()).toEqual({ stop: 0 });
  });
});

describe('what stays trusted', () => {
  it('a page on Hermes from before tiffins had a place is changed and taken from as before', async () => {
    const w = await twinWorld(), h = await w.page('hermes', 'Tides', 'Old one');
    w.raw.prepare("UPDATE tracks SET place = '', key = 'tides' WHERE id = ?").run(h.tiffin);
    expect((await w.tool('hermes', 'update_page', { id: h.id, html: floorPage('<p>new</p>'), change_description: 'New' })).error).toBe(false);
    expect((await w.tool('hermes', 'publish_page', { take_of: h.id, title: 'Take', html: floorPage('<p>take</p>') })).error).toBe(false);
  });
  it('staging\'s clock keeps a tiffin of Hermes, and its page stays there', async () => {
    const w = await twinWorld(), h = await w.page('hermes', 'Quakes', 'Quakes now');
    const upkeep = { grows: 'one', watch: ['quakes'], note: 'n', sources: [{ kind: 'api', url: 'https://api.example/q', gives: ['mag'], page: h.id, pick: ['mag'], into: { n: 'mag' } }] };
    w.raw.prepare('UPDATE tracks SET upkeep = ? WHERE id = ?').run(JSON.stringify(upkeep), h.tiffin);
    const k = await keepTiffin(w.envOf('staging') as never, { id: h.tiffin, person: 'p1' }, {}, async () => Response.json({ mag: 7 }));
    expect(k).toMatchObject({ outcome: 'kept', piped: 1 });
    expect(JSON.parse(w.store.text(`pages/${h.id}/data.json`))).toEqual({ n: 7 });
    expect(w.raw.prepare('SELECT place FROM pages WHERE id = ?').get(h.id)).toEqual({ place: 'hermes' });
  });
  it('a Hermes seat answers into a tiffin of its own place, else at Home', async () => {
    const w = await twinWorld(), s = await w.page('staging', 'Tides', 'On staging');
    const r = await w.send('hermes', '/api/channel', { method: 'POST', headers: { authorization: 'Bearer ' + seat('p1'), 'content-type': 'application/json', 'x-tiffin': s.tiffin }, body: JSON.stringify({ text: 'Noted.' }) });
    expect(r.status).toBe(201);
    expect(w.raw.prepare("SELECT track_id FROM hermes_lines WHERE who != 'me'").get()).toEqual({ track_id: null });
  });
});
