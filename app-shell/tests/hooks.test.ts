import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { runDue, RUNS_KEPT, PAUSE_AFTER, type Hook } from '../src/hook/hooks.js';
import { handle } from '../src/worker.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';

/*
 * P1-2 (Moonwalk adoption, 2026-12-21): a hook reads a public JSON API into a page's data or a dataset's rows with no
 * model, on a schedule or on a webhook's call. A read that did not change writes nothing; a redirect is a failure and is
 * not followed; a webhook answers only its key; a hook runs in its own place; scheduled writes keep a page's history.
 */
const ORIGIN = 'https://staging.tiffin.club', T1 = 'a'.repeat(32), API = 'https://api.example.org/now';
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

/** The API: what it answers now, with an ETag; asked with that ETag, 304. Every address asked is kept. */
function api() {
  const asked: string[] = [];
  const s = { body: { temp: 4, wind: 10 } as unknown, status: 200, location: '' };
  const get = async (url: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const u = String(url instanceof Request ? url.url : url);
    asked.push(u);
    if (s.status >= 300 && s.status < 400) return new Response('moved', { status: s.status, headers: { location: s.location } });
    const tag = '"' + createHash('md5').update(JSON.stringify(s.body)).digest('hex') + '"';
    if (new Headers(init?.headers).get('if-none-match') === tag) return new Response(null, { status: 304 });
    return new Response(JSON.stringify(s.body), { status: s.status, headers: { 'content-type': 'application/json', etag: tag } });
  };
  return { asked, s, get };
}

type Out = { result: { content?: { type: string; text?: string }[]; isError?: boolean } };
async function world(place = '') {
  const { db, raw } = d1(), { r2, kept } = bucket(), a = api();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'p1@x', 'p1', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p1', 'c_1', ?)").run(await sha(T1), Date.now() + 3_600_000);
  const env = { DB: db, R2: r2, APP_ORIGIN: ORIGIN, VAULT_SECRET: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))), ...(place ? { PLACE: place } : {}) };
  let n = 0;
  const one = async (name: string, args: unknown) => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T1, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method: 'tools/call', params: { name, arguments: args } }) }), env as never, a.get as never)).json()) as Out).result;
  const data = (id: string): unknown => JSON.parse(dec(kept.get(`pages/${id}/data.json`)) || 'null');
  const hook = (name: string): Hook => raw.prepare('SELECT * FROM hooks WHERE name = ?').get(name) as unknown as Hook;
  return { one, raw, env, a, data, hook, kept };
}
const said = (r: Out['result']): string => r.content![0]!.text!;
const idOf = (r: Out['result']): string => said(r).match(/id: (pg_[a-z0-9]+)/)![1]!;
const page = (w: Awaited<ReturnType<typeof world>>) => w.one('publish_page', { subject: 'Weather', title: 'Now', html: floorPage('<p>now</p>'), data: { temp: 0, wind: 0 } });

afterEach(() => { vi.unstubAllGlobals(); });

describe('a schedule hook', () => {
  it('copies what it picks into a page\'s data, writes nothing when the API did not change, and keeps the page\'s history', async () => {
    const w = await world();
    const id = idOf(await page(w));
    expect(said(await w.one('create_hook', { name: 'weather', kind: 'schedule', url: API, pick: ['temp', 'wind'], into: { temp: 'temp', 'now.wind': 'wind' }, page: id, every: 1800 }))).toMatch(/^Made hook weather: reads api\.example\.org every 30 minutes/);
    // Before its first run it says so, and when it runs next, with no time it never had.
    expect(said(await w.one('list_hooks', {}))).toMatch(/into page pg_[a-z0-9]+; not run yet, next /);
    const versions = said(await w.one('list_page_versions', { id }));
    const t0 = Date.now();
    expect(await runDue(w.env, w.a.get, t0)).toEqual([{ id: w.hook('weather').id, status: 'changed' }]);
    expect(w.data(id)).toEqual({ temp: 4, wind: 0, now: { wind: 10 } });
    // Not due again until every_s has passed, and then a 304: nothing is written.
    expect(await runDue(w.env, w.a.get, t0 + 60_000)).toEqual([]);
    const revisions = (w.raw.prepare('SELECT COUNT(*) AS n FROM page_revisions').get() as { n: number }).n;
    expect(await runDue(w.env, w.a.get, t0 + 1800_000)).toEqual([{ id: w.hook('weather').id, status: 'unchanged' }]);
    expect((w.raw.prepare('SELECT COUNT(*) AS n FROM page_revisions').get() as { n: number }).n).toBe(revisions);
    // The API moves: the page follows, and its history is still the person's own.
    w.a.s.body = { temp: 6, wind: 10 };
    expect((await runDue(w.env, w.a.get, t0 + 3600_000))[0]!.status).toBe('changed');
    expect(w.data(id)).toEqual({ temp: 6, wind: 0, now: { wind: 10 } });
    expect(said(await w.one('list_page_versions', { id }))).toBe(versions);
    // Only the API was ever asked: no model, nothing else.
    expect(new Set(w.a.asked)).toEqual(new Set([API]));
    expect(said(await w.one('list_hooks', {}))).toMatch(/^weather \(schedule, every 30 min\): api\.example\.org into page pg_[a-z0-9]+; last changed at/);
  });

  it('writes a dataset\'s rows in the hook\'s own place, run by a clock that has no place of its own', async () => {
    const w = await world('hermes');
    await w.one('create_dataset', { name: 'now' });
    expect((await w.one('create_hook', { name: 'feed', kind: 'schedule', url: API, pick: ['temp', 'wind'], into: { t: 'temp', w: 'wind' }, dataset: 'now' })).isError).toBeFalsy();
    const clock = { DB: w.env.DB, R2: w.env.R2 };
    expect((await runDue(clock as never, w.a.get))[0]!.status).toBe('changed');
    expect(said(await w.one('get_dataset', { name: 'now' }))).toMatch(/"t": 4\n"w": 10/);
  });

  it('fails on a redirect without following it, refuses a private address, and pauses after failing in a row', async () => {
    const w = await world();
    const id = idOf(await page(w));
    for (const url of ['https://127.0.0.1/x', 'https://localhost/x', 'http://api.example.org/x', 'https://api.example.org/x?api_key=1']) {
      expect(said(await w.one('create_hook', { name: 'bad', kind: 'schedule', url, pick: ['temp'], into: { temp: 'temp' }, page: id }))).toMatch(/^url is a public https address/);
    }
    await w.one('create_hook', { name: 'moved', kind: 'schedule', url: API, pick: ['temp'], into: { temp: 'temp' }, page: id, every: 1800 });
    w.a.s.status = 302; w.a.s.location = 'https://10.0.0.1/secret';
    let t = Date.now();
    for (let i = 0; i < PAUSE_AFTER; i++, t += 1800_000) expect((await runDue(w.env, w.a.get, t))[0]!.status).toBe('failed');
    expect(w.a.asked.every((u) => u === API)).toBe(true);
    expect(w.data(id)).toEqual({ temp: 0, wind: 0 });
    expect(await runDue(w.env, w.a.get, t + 1800_000)).toEqual([]);
    expect(said(await w.one('list_hooks', {}))).toMatch(/paused after failing/);
    // Run by hand once the API is back, it is taken up again.
    w.a.s.status = 200;
    expect(said(await w.one('run_hook', { name: 'moved' }))).toBe('moved: changed, 1 value written.');
    expect(w.hook('moved').active).toBe(1);
  });

  it('skips a page in the Trash without counting it a failure, and runs again once the page is back', async () => {
    const w = await world();
    const id = idOf(await page(w));
    await w.one('create_hook', { name: 'tide', kind: 'schedule', url: API, pick: ['temp'], into: { temp: 'temp' }, page: id, every: 1800 });
    await w.one('delete_page', { id });
    const t = Date.now();
    expect((await runDue(w.env, w.a.get, t))[0]!.status).toBe('skipped');
    expect(w.hook('tide').fails).toBe(0);
    await w.one('restore_page', { id });
    expect((await runDue(w.env, w.a.get, t + 1800_000))[0]!.status).toBe('changed');
    expect(w.data(id)).toEqual({ temp: 4, wind: 0 });
  });

  it('keeps its last runs only, and goes with its page or dataset', async () => {
    const w = await world();
    await w.one('create_dataset', { name: 'many' });
    await w.one('create_hook', { name: 'often', kind: 'schedule', url: API, pick: ['temp'], into: { t: 'temp' }, dataset: 'many', every: 1800 });
    let t = Date.now();
    for (let i = 0; i < RUNS_KEPT + 5; i++, t += 1800_000) await runDue(w.env, w.a.get, t);
    expect((w.raw.prepare('SELECT COUNT(*) AS n FROM hook_runs').get() as { n: number }).n).toBe(RUNS_KEPT);
    await w.one('delete_dataset', { name: 'many' });
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM hooks').get()).toEqual({ n: 0 });
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM hook_runs').get()).toEqual({ n: 0 });
  });
});

describe('a webhook', () => {
  it('reads its API when called with its key, through the whole app, and answers nothing else', async () => {
    const w = await world();
    const id = idOf(await page(w));
    const made = said(await w.one('create_hook', { name: 'push', kind: 'webhook', url: API, pick: ['temp'], into: { temp: 'temp' }, page: id }));
    const url = made.match(/POST (\S+)/)![1]!, key = made.match(/x-tiffin-hook-key: (whk_[a-z0-9]+)/)![1]!;
    expect(url).toMatch(/^https:\/\/staging\.tiffin\.club\/api\/hooks\/hk_[a-z0-9]+\/run$/);
    // Only its digest is kept.
    expect(JSON.stringify(w.raw.prepare('SELECT * FROM hooks').all())).not.toContain(key);
    vi.stubGlobal('fetch', w.a.get);
    const call = (to: string, k: string | null, extra: Record<string, string> = {}) => handle(new Request(to, { method: 'POST', headers: { ...(k ? { 'x-tiffin-hook-key': k } : {}), ...extra } }), w.env as never);
    expect((await call(url, null)).status).toBe(401);
    expect((await call(url, key.slice(0, -1) + (key.endsWith('a') ? 'b' : 'a'))).status).toBe(401);
    expect((await call(url.replace(/hk_[a-z0-9]+/, 'hk_nothere'), key)).status).toBe(401);
    expect((await call(url, key, { 'content-length': String(400_001) })).status).toBe(413);
    expect(w.data(id)).toEqual({ temp: 0, wind: 0 });
    const r = await call(url, key);
    expect([r.status, await r.json()]).toEqual([200, { status: 'changed' }]);
    expect(w.data(id)).toEqual({ temp: 4, wind: 0 });
    expect(new Set(w.a.asked)).toEqual(new Set([API]));
    await w.one('delete_hook', { name: 'push' });
    expect((await call(url, key)).status).toBe(401);
  });
});

describe('the hooks\' code', () => {
  it('reaches no model', () => {
    const dir = new URL('../src/hook/', import.meta.url);
    for (const f of readdirSync(dir)) expect([f, readFileSync(new URL(f, dir), 'utf8').match(/from '[^']*\/(model|keep)\/[^']*'/g)]).toEqual([f, null]);
  });
});
