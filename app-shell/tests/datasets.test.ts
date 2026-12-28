import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { pages, playable } from '../src/page/bundle.js';
import { copyIdOf, shareCopy } from '../src/page/copy.js';
import { DATASET_CHARS, DATASET_ROWS } from '../src/page/datasets.js';
import { linkKey } from '../src/page/link.js';
import { d1 } from './d1.js';
import { floorPage, stated } from './floor.js';
import { pressKeep } from './press-keep.js';

/*
 * Owner 2026-12-21: a person's datasets, written by their agents, read by several of their pages from
 * the first frame. A page reads its owner's datasets only; a private one only its owner gets; what a write would take past
 * what a page is handed is refused, never cut; a page that names none is served as before.
 */
const ORIGIN = 'https://staging.tiffin.club', T1 = 'a'.repeat(32), T2 = 'b'.repeat(32);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');
const enc = (s: string): Uint8Array => new TextEncoder().encode(s);
const dec = (b: Uint8Array | undefined): string => new TextDecoder().decode(b);

function bucket() {
  const kept = new Map<string, Uint8Array>();
  const etag = (k: string): string => createHash('md5').update(kept.get(k)!).digest('hex');
  const r2 = {
    put: async (k: string, v: unknown) => { kept.set(k, v instanceof Uint8Array ? new Uint8Array(v) : v instanceof ArrayBuffer ? new Uint8Array(v) : enc(String(v))); return { etag: etag(k) }; },
    get: async (k: string) => { const o = kept.get(k); return o ? { size: o.byteLength, etag: etag(k), httpMetadata: {}, arrayBuffer: async () => o.slice().buffer, text: async () => dec(o), json: async () => JSON.parse(dec(o)), body: new Blob([o]).stream() } : null; },
    head: async (k: string) => (kept.has(k) ? { size: kept.get(k)!.byteLength } : null),
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key, size: kept.get(key)!.byteLength, etag: etag(key) })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  } as unknown as R2Bucket;
  return { kept, r2 };
}

type Out = { result: { content?: { type: string; text?: string }[]; isError?: boolean } };
async function world(extra: object = {}) {
  const { db, raw } = d1(), { r2 } = bucket();
  for (const p of ['p1', 'p2']) raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run(p, p + '@x', p);
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  for (const [t, p] of [[T1, 'p1'], [T2, 'p2']] as const) raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', ?, 'c_1', ?)").run(await sha(t), p, Date.now() + 3_600_000);
  const env = { DB: db, R2: r2, APP_ORIGIN: ORIGIN, DATASETS: 'on', VAULT_SECRET: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))), ...extra };
  let n = 0;
  const as = (token: string) => async (name: string, args: unknown) => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method: 'tools/call', params: { name, arguments: stated(name, args) } }) }), env as never)).json()) as Out).result;
  // What a page is handed as it plays, for this viewer: its datasets, or undefined where it names none.
  const sets = async (id: string, viewer: string | null): Promise<Record<string, unknown> | undefined> => {
    const html = (await playable(env, id, viewer, ''))!.html;
    const m = html.match(/window\.__TIFFIN_DATASETS__=(.*?)<\/script>/);
    return m ? JSON.parse(m[1]!) as Record<string, unknown> : undefined;
  };
  return { one: as(T1), two: as(T2), raw, env, sets };
}
const said = (r: Out['result']): string => r.content![0]!.text!;
const idOf = (r: Out['result']): string => said(r).match(/id: (pg_[a-z0-9]+)/)![1]!;
const page = (w: Awaited<ReturnType<typeof world>>, by: 'one' | 'two', title: string, datasets?: unknown) => w[by]('publish_page', { subject: 'League', title, html: floorPage(`<p>${title}</p>`), ...(datasets !== undefined ? { datasets } : {}) });

describe('hidden datasets (owner 12-21)', () => {
  it('answer no tool, take no binding at publish, and hand a page that names them nothing', async () => {
    const w = await world();
    await w.one('create_dataset', { name: 'open', visibility: 'link' });
    await w.one('write_dataset_rows', { name: 'open', rows: { score: 3 } });
    const id = idOf(await page(w, 'one', 'Bound', ['open']));
    const off = { ...w.env, DATASETS: undefined };
    expect((await playable(off, id, 'p1', ''))!.html).not.toContain('__TIFFIN_DATASETS__');
    const r = await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T1, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'list_datasets', arguments: {} } }) }), off as never)).json() as { error?: { message: string } };
    expect(r.error?.message).toBe('Unknown tool');
  });
});

describe('a person\'s datasets', () => {
  it('are read by every page that names them, the same rows, kept up with no new version of the pages', async () => {
    const w = await world();
    expect(said(await w.one('create_dataset', { name: 'league-table' }))).toMatch(/^Made: league-table, private/);
    expect(said(await w.one('write_dataset_rows', { name: 'league-table', rows: { arsenal: { pts: 40 }, chelsea: { pts: 31 } } }))).toMatch(/2 put, 0 taken out; now 2 rows/);
    const a = idOf(await page(w, 'one', 'Table', ['league-table'])), b = idOf(await page(w, 'one', 'Chart', ['league-table']));
    const plain = idOf(await page(w, 'one', 'Plain'));
    expect(await w.sets(a, 'p1')).toEqual({ 'league-table': { arsenal: { pts: 40 }, chelsea: { pts: 31 } } });
    expect(await w.sets(b, 'p1')).toEqual(await w.sets(a, 'p1'));
    // A page that names none is served as before: its data, and no datasets.
    expect(await w.sets(plain, 'p1')).toBeUndefined();
    expect((await playable(w.env, plain, 'p1', ''))!.html).toContain('window.__INITIAL_DATA__=');

    const versions = said(await w.one('list_page_versions', { id: a }));
    await w.one('write_dataset_rows', { name: 'league-table', rows: { arsenal: { pts: 43 }, chelsea: null } });
    expect(await w.sets(a, 'p1')).toEqual({ 'league-table': { arsenal: { pts: 43 } } });
    expect(await w.sets(b, 'p1')).toEqual({ 'league-table': { arsenal: { pts: 43 } } });
    expect(said(await w.one('list_page_versions', { id: a }))).toBe(versions);
    expect(said(await w.one('get_dataset', { name: 'league-table' }))).toContain('"arsenal": {"pts":43}');
    expect(said(await w.one('list_datasets', {}))).toMatch(/^league-table \(private\): 1 row,/);
  });

  it('give a private dataset to its owner only, a link one to whoever plays the page, and the Lounge copy reads them too', async () => {
    const w = await world();
    await w.one('create_dataset', { name: 'mine' });
    await w.one('create_dataset', { name: 'open', visibility: 'link' });
    await w.one('write_dataset_rows', { name: 'mine', rows: { note: 'for me' } });
    await w.one('write_dataset_rows', { name: 'open', rows: { score: 3 } });
    const id = idOf(await page(w, 'one', 'Both', ['mine', 'open']));
    expect(await w.sets(id, 'p1')).toEqual({ mine: { note: 'for me' }, open: { score: 3 } });
    expect(await w.sets(id, 'p2')).toEqual({ mine: null, open: { score: 3 } });
    expect(await w.sets(id, null)).toEqual({ mine: null, open: { score: 3 } });
    // By its link, signed out, through the play route itself.
    const k = (await linkKey(w.env, id))!;
    const r = await pages(new Request(`${ORIGIN}/play/${id}?k=${encodeURIComponent(k)}`), w.env as never);
    expect(await r!.text()).toContain('window.__TIFFIN_DATASETS__={"mine":null,"open":{"score":3}}');
    await shareCopy(w.env, 'p1', id);
    expect(await w.sets(await copyIdOf(id), null)).toEqual({ mine: null, open: { score: 3 } });
    // Made private, it is the owner's alone again.
    expect(said(await w.one('create_dataset', { name: 'open', visibility: 'private' }))).toMatch(/^Already there: open, private/);
    expect(await w.sets(id, null)).toEqual({ mine: null, open: null });
  });

  it('are never another person\'s: their names are looked up among the page owner\'s own', async () => {
    const w = await world();
    await w.one('create_dataset', { name: 'scores', visibility: 'link' });
    await w.one('write_dataset_rows', { name: 'scores', rows: { a: 1 } });
    expect((await w.two('get_dataset', { name: 'scores' })).isError).toBe(true);
    expect((await w.two('write_dataset_rows', { name: 'scores', rows: { a: 2 } })).isError).toBe(true);
    expect((await w.two('delete_dataset', { name: 'scores' })).isError).toBe(true);
    const theirs = idOf(await page(w, 'two', 'Theirs', ['scores']));
    expect(await w.sets(theirs, 'p2')).toEqual({ scores: null });
    expect(said(await w.one('get_dataset', { name: 'scores' }))).toContain('"a": 1');
  });

  it('refuse a write whole that is too big, too many, or holds markup, so a page reads all of what was written', async () => {
    const w = await world();
    await w.one('create_dataset', { name: 'big' });
    const r1 = await w.one('write_dataset_rows', { name: 'big', rows: { ok: 1, huge: 'x'.repeat(70 * 1024) } });
    expect([r1.isError, said(r1)]).toEqual([true, expect.stringMatching(/past 64 KB/)]);
    expect(said(await w.one('get_dataset', { name: 'big' }))).toMatch(/0 rows/);
    // Four rows of 60 KB fit; a fifth would take the dataset past what a page is handed.
    const row = 'y'.repeat(60 * 1024);
    await w.one('write_dataset_rows', { name: 'big', rows: { a: row, b: row, c: row, d: row } });
    const r2 = await w.one('write_dataset_rows', { name: 'big', rows: { e: row } });
    expect([r2.isError, said(r2)]).toEqual([true, expect.stringMatching(new RegExp(`past ${DATASET_CHARS / 1024} KB`))]);
    expect(said(await w.one('list_datasets', {}))).toMatch(/big \(private\): 4 rows/);
    // Replacing a row counts what it was: the same size again fits.
    expect((await w.one('write_dataset_rows', { name: 'big', rows: { a: row } })).isError).toBeFalsy();
    expect((await w.one('write_dataset_rows', { name: 'big', rows: { z: '<img src=x onerror=alert(1)>' } })).isError).toBe(true);

    await w.one('create_dataset', { name: 'many' });
    for (let i = 0; i < DATASET_ROWS / 200; i++) await w.one('write_dataset_rows', { name: 'many', rows: Object.fromEntries(Array.from({ length: 200 }, (_, j) => [`r${i}-${j}`, i])) });
    const r3 = await w.one('write_dataset_rows', { name: 'many', rows: { more: 1 } });
    expect([r3.isError, said(r3)]).toEqual([true, expect.stringMatching(/past 2000 rows/)]);
    expect((await w.one('write_dataset_rows', { name: 'many', rows: { 'r0-0': null, more: 1 } })).isError).toBeFalsy();
  });

  it('hand a page its datasets up to 250 KB together: the ones past it arrive as null', async () => {
    const w = await world();
    const row = 'q'.repeat(60 * 1024);
    for (const n of ['first', 'second']) {
      await w.one('create_dataset', { name: n });
      await w.one('write_dataset_rows', { name: n, rows: { a: row, b: row, c: row } });
    }
    const id = idOf(await page(w, 'one', 'Two', ['first', 'second']));
    const got = (await w.sets(id, 'p1'))!;
    expect(Object.keys((got.first ?? {}) as object)).toEqual(['a', 'b', 'c']);
    expect(got.second).toBeNull();
  });

  it('are named by a page when it is put up or changed, and an update that does not name them leaves them', async () => {
    const w = await world();
    expect((await page(w, 'one', 'Five', ['a', 'b', 'c', 'd', 'e'])).isError).toBe(true);
    expect((await page(w, 'one', 'Bad', ['Not a name'])).isError).toBe(true);
    await w.one('create_dataset', { name: 'tides' });
    const id = idOf(await page(w, 'one', 'Tides', ['tides']));
    await w.one('update_page', { id, change_description: 'New words', html: floorPage('<p>again</p>') });
    expect(await w.sets(id, 'p1')).toEqual({ tides: {} });
    await w.one('update_page', { id, change_description: 'Reads nothing now', html: floorPage('<p>alone</p>'), datasets: [], hold: true });
    // Held for the person's word: they still have it as it was until they keep it.
    expect(await w.sets(id, 'p1')).toEqual({ tides: {} });
    await pressKeep(w.env, id);
    expect(await w.sets(id, 'p1')).toBeUndefined();
  });

  it('go when deleted, and writes past the minute\'s limit wait', async () => {
    const w = await world({ DATASET_LIMIT: { limit: async () => ({ success: false }) } });
    await w.one('create_dataset', { name: 'gone' });
    const id = idOf(await page(w, 'one', 'Gone', ['gone']));
    expect(said(await w.one('write_dataset_rows', { name: 'gone', rows: { a: 1 } }))).toMatch(/Too many writes/);
    expect(said(await w.one('delete_dataset', { name: 'gone' }))).toMatch(/gone, rows and all/);
    expect(await w.sets(id, 'p1')).toEqual({ gone: null });
    expect(said(await w.one('list_datasets', {}))).toMatch(/^No datasets yet/);
  });
});
