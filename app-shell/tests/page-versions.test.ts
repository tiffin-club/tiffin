import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { forgetPages, patchData } from '../src/page/bundle.js';
import { shareCopy, copyIdOf } from '../src/page/copy.js';
import worker from '../src/worker.js';
import { d1 } from './d1.js';
import { floorPage, stated } from './floor.js';
import { pressKeep } from './press-keep.js';

/*
 * Owner 2026-12-21: every change to a page is a version that its owner, or an agent of theirs, can
 * read and bring back. Bringing one back is a new version; none is lost by it. A file is kept apart (vers/) only when it
 * is about to be overwritten, so a page that never changes costs nothing more. Owner 2026-12-27: the clock takes none out.
 */
const ORIGIN = 'https://staging.tiffin.club', T1 = 'a'.repeat(32), T2 = 'b'.repeat(32);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');
const enc = (s: string): Uint8Array => new TextEncoder().encode(s);
const dec = (b: Uint8Array | undefined): string => new TextDecoder().decode(b);
const png = (n: number): string => Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, n]).toString('base64');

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

type Out = { result: { tools?: { name: string; annotations: Record<string, unknown> }[]; content?: { type: string; text?: string }[]; isError?: boolean } };
async function world() {
  const { db, raw } = d1(), { r2, kept } = bucket();
  for (const p of ['p1', 'p2']) raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run(p, p + '@x', p);
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  for (const [t, p] of [[T1, 'p1'], [T2, 'p2']] as const) raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', ?, 'c_1', ?)").run(await sha(t), p, Date.now() + 3_600_000);
  const env = { DB: db, R2: r2, APP_ORIGIN: ORIGIN };
  let n = 0;
  const as = (token: string) => async (name: string, args: unknown) => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method: 'tools/call', params: { name, arguments: stated(name, args) } }) }), env as never)).json()) as Out).result;
  const one = as(T1);
  const html = (id: string): string => dec(kept.get(`pages/${id}/index.html`));
  const blobs = (id: string): string[] => [...kept.keys()].filter((k) => k.startsWith(`vers/${id}/`));
  return { one, two: as(T2), kept, raw, env, db, html, blobs };
}
const said = (r: Out['result']): string => r.content![0]!.text!;
const idOf = (r: Out['result']): string => said(r).match(/id: (pg_[a-z0-9]+)/)![1]!;

async function threeVersions(w: Awaited<ReturnType<typeof world>>) {
  const id = idOf(await w.one('publish_page', { subject: 'Tides', title: 'Low tide', html: floorPage('<p>first</p>'), assets: [{ name: 'a.png', base64: png(1) }], data: { tide: 1 } }));
  expect(w.blobs(id)).toEqual([]);
  expect((await w.one('update_page', { id, html: floorPage('<p>second</p>'), change_description: 'Second wording' })).isError).toBeFalsy(); await pressKeep(w.env, id);
  expect((await w.one('update_page', { id, html: floorPage('<p>third</p>'), assets: [{ name: 'a.png', base64: png(3) }, { name: 'b.png', base64: png(4) }], title: 'Tide now', change_description: 'New chart' })).isError).toBeFalsy(); await pressKeep(w.env, id);
  return id;
}

describe('a page\'s versions', () => {
  it('lists each change, newest first, with who made it and its line', async () => {
    const w = await world();
    const id = await threeVersions(w);
    const list = said(await w.one('list_page_versions', { id }));
    expect(list.split('\n')).toHaveLength(3);
    expect(list).toMatch(/^version 3 \(now\): .*by Claude over mcp — New chart/);
    expect(list).toMatch(/version 2: .*Second wording/);
    expect(list).toMatch(/version 1: /);
    const v1 = said(await w.one('get_page_version', { id, version: 1 }));
    expect(v1).toMatch(/"Low tide"/);
    expect(v1).toMatch(/html different/);
    expect(v1).toMatch(/1 files different/);
    expect(v1).toMatch(/1 files the page has that it did not/);
  });

  it('keeps an overwritten file apart, once, and nothing for a page that did not change', async () => {
    const w = await world();
    const id = await threeVersions(w);
    // index.html twice (first, second) and a.png once.
    expect(w.blobs(id)).toHaveLength(3);
  });

  it('brings a version back as a new one: its html, files, title and data, under the same id; the rest stay', async () => {
    const w = await world();
    const id = await threeVersions(w);
    const r = await w.one('revert_page', { id, version: 1 });
    expect(r.isError).toBeFalsy();
    expect(said(r)).toMatch(/back to version 1, kept as version 4/);
    expect(w.html(id)).toContain('first');
    expect(w.kept.get(`pages/${id}/assets/a.png`)![8]).toBe(1);
    expect(w.raw.prepare('SELECT title FROM pages WHERE id = ?').get(id)).toEqual({ title: 'Low tide' });
    expect(said(await w.one('list_page_versions', { id })).split('\n')).toHaveLength(4);
    // And back again to what it left.
    const back = await w.one('revert_page', { id, version: 3 });
    expect(said(back)).toMatch(/kept as version 5/);
    expect(w.html(id)).toContain('third');
    expect(w.kept.get(`pages/${id}/assets/a.png`)![8]).toBe(3);
  });

  it('makes a version of new data, with its line, and none of the same data again', async () => {
    const w = await world();
    const id = idOf(await w.one('publish_page', { subject: 'Tides', title: 'Low tide', html: floorPage(), data: { tide: 1 } }));
    await w.one('set_page_data', { id, data: { tide: 2 }, change_description: 'Friday tide' });
    await w.one('set_page_data', { id, data: { tide: 2 } });
    const list = said(await w.one('list_page_versions', { id }));
    expect(list.split('\n')).toHaveLength(2);
    expect(list).toMatch(/Friday tide/);
    await w.one('revert_page', { id, version: 1 });
    expect(JSON.parse(dec(w.kept.get(`pages/${id}/data.json`)))).toEqual({ tide: 1 });
  });

  it('keeps a person\'s versions through any number of scheduled refills of its data', async () => {
    const w = await world();
    const id = await threeVersions(w);
    for (let i = 0; i < 20; i++) expect('error' in (await patchData({ ...w.env }, 'p1', id, { tide: i }, i % 2 ? 'pipe' : 'worker'))[0]).toBe(false);
    const [versions, refills] = said(await w.one('list_page_versions', { id })).split('\nIts data alone, refilled since');
    expect(versions!.split('\n')).toHaveLength(3);
    expect(refills!.split('\n')).toHaveLength(11);
    await w.one('revert_page', { id, version: 2 });
    expect(w.html(id)).toContain('second');
  });

  it('gives a page older than its history a first version from what it holds, so the first change can be undone', async () => {
    const w = await world();
    w.raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_1', 'p1', 'old', 'Old', 0, 0)").run();
    w.raw.prepare("INSERT INTO pages (id, track_id, made_by, title, color, made_at, updated_at, origin, place) VALUES ('pg_old', 'tr_1', 'p1', 'Old page', '#000000', 0, 5, 'app', '')").run();
    await w.env.R2.put('pages/pg_old/index.html', floorPage('<p>old</p>'));
    await w.env.R2.put('pages/pg_old/assets/x.png', Buffer.from(png(9), 'base64'));
    await w.one('update_page', { id: 'pg_old', html: floorPage('<p>new</p>'), assets: [{ name: 'x.png', base64: png(8) }], change_description: 'Newer' }); await pressKeep(w.env, 'pg_old');
    expect(w.html('pg_old')).toContain('new');
    await w.one('revert_page', { id: 'pg_old', version: 1 });
    expect(w.html('pg_old')).toContain('old');
    expect(w.kept.get('pages/pg_old/assets/x.png')![8]).toBe(9);
  });

  it('is its owner\'s alone', async () => {
    const w = await world();
    const id = await threeVersions(w);
    expect((await w.two('list_page_versions', { id })).isError).toBe(true);
    expect((await w.two('revert_page', { id, version: 1 })).isError).toBe(true);
    expect(w.html(id)).toContain('third');
  });

  it('keeps every version, however many and however old, with the bytes each names', async () => {
    const w = await world();
    const id = idOf(await w.one('publish_page', { subject: 'Tides', title: 'T', html: floorPage('<p>v1.</p>') }));
    for (let i = 2; i <= 12; i++) { await w.one('update_page', { id, html: floorPage(`<p>v${i}.</p>`), change_description: 'v' + i }); await pressKeep(w.env, id); }
    const tick = async (): Promise<void> => { const waits: Promise<unknown>[] = []; await worker.scheduled({} as ScheduledController, { ...w.env, ASSETS: {} } as never, { waitUntil: (p: Promise<unknown>) => waits.push(p.catch(() => undefined)) } as never); await Promise.all(waits); };
    const kept = (): unknown => [w.raw.prepare('SELECT COUNT(*) AS n FROM page_versions WHERE page_id = ?').get(id), w.blobs(id).length];
    await tick();
    expect(kept()).toEqual([{ n: 12 }, 11]);
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 40 * 86_400_000 });
    try { await tick(); } finally { vi.useRealTimers(); }
    expect(kept()).toEqual([{ n: 12 }, 11]);
    expect((await w.one('revert_page', { id, version: 2 })).isError).toBeFalsy();
    expect(w.html(id)).toContain('v2.');
  });

  it('stays out of the Lounge copy, and goes with the page', async () => {
    const w = await world();
    const id = await threeVersions(w);
    await shareCopy({ ...w.env, PLACE: '' } as never, 'p1', id);
    const copy = await copyIdOf(id);
    expect([...w.kept.keys()].some((k) => k.startsWith(`vers/${copy}/`) || (k.startsWith(`pages/${copy}/`) && k.includes('vers')))).toBe(false);
    await forgetPages(w.env as never, 'p1');
    expect(w.blobs(id)).toEqual([]);
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM page_versions').get()).toEqual({ n: 0 });
  });
});
