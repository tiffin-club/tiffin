import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { shareCopy, copyIdOf } from '../src/page/copy.js';
import { d1 } from './d1.js';
import { floorPage, stated } from './floor.js';
import { pressKeep } from './press-keep.js';

/*
 * Owner 2026-12-21: an agent that fixes a page it put up changes that page, under the same id and
 * the same link, instead of putting up another. Its links, comments, views and place in the Lounge stay. It is checked
 * at the same gate as a new page, only its maker may, and nothing is written until it passes.
 */
const ORIGIN = 'https://staging.tiffin.club', T1 = 'a'.repeat(32), T2 = 'b'.repeat(32);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');
const enc = (s: string): Uint8Array => new TextEncoder().encode(s);
const dec = (b: Uint8Array | undefined): string => new TextDecoder().decode(b);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]).toString('base64');

function bucket() {
  const kept = new Map<string, Uint8Array>();
  const r2 = {
    put: async (k: string, v: unknown) => { kept.set(k, v instanceof Uint8Array ? v : v instanceof ArrayBuffer ? new Uint8Array(v) : enc(String(v))); return {}; },
    get: async (k: string) => { const o = kept.get(k); return o ? { size: o.byteLength, httpMetadata: {}, arrayBuffer: async () => o.buffer.slice(o.byteOffset, o.byteOffset + o.byteLength), text: async () => dec(o), json: async () => JSON.parse(dec(o)), body: new Blob([o]).stream() } : null; },
    head: async (k: string) => (kept.has(k) ? { size: kept.get(k)!.byteLength } : null),
    list: async (o: { prefix: string }) => ({ objects: [...kept.entries()].filter(([k]) => k.startsWith(o.prefix)).map(([key, v]) => ({ key, size: v.byteLength })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  } as unknown as R2Bucket;
  return { kept, r2 };
}

type Out = { result: { tools?: { name: string; description: string; annotations: Record<string, unknown> }[]; content?: { type: string; text?: string }[]; isError?: boolean } };
async function world() {
  const { db, raw } = d1(), { r2, kept } = bucket();
  for (const p of ['p1', 'p2']) raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run(p, p + '@x', p);
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  for (const [t, p] of [[T1, 'p1'], [T2, 'p2']] as const) raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', ?, 'c_1', ?)").run(await sha(t), p, Date.now() + 3_600_000);
  const env = { DB: db, R2: r2, APP_ORIGIN: ORIGIN, VAULT_SECRET: 'v'.repeat(32) };
  let n = 0;
  const as = (token: string) => async (name: string, args: unknown) => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method: 'tools/call', params: { name, arguments: stated(name, args) } }) }), env as never)).json()) as Out).result;
  return { one: as(T1), two: as(T2), kept, raw, env };
}
const said = (r: Out['result']): string => r.content![0]!.text!;
const idOf = (r: Out['result']): string => said(r).match(/id: (pg_[a-z0-9]+)/)![1]!;
const linkOf = (r: Out['result']): string | undefined => said(r).match(/(https:\/\/\S+\?p=pg_\S+)/)?.[1];

async function published(w: Awaited<ReturnType<typeof world>>) {
  const r = await w.one('publish_page', { subject: 'Tide tables', title: 'Low tide', html: floorPage('<p>first</p>'), assets: [{ name: 'a.png', base64: PNG }], data: { tide: 1 } });
  expect(r.isError).toBeFalsy();
  return { id: idOf(r), link: linkOf(r) };
}

describe('update_page changes a page under the same id and link', () => {
  it('keeps the id, the link and the row; the new html plays; the files it had stay, new ones join', async () => {
    const w = await world();
    const { id, link } = await published(w);
    const r = await w.one('update_page', { id, html: floorPage('<p>second</p>'), assets: [{ name: 'b.png', base64: PNG }], change_description: 'Second line instead of first' });
    expect(r.isError).toBeFalsy();
    expect(idOf(r)).toBe(id);
    expect(linkOf(r)).toBe(link);
    // A change to a page others can reach lands by itself once it passes (2026-12-28, opt-out); no press to approve it.
    expect(said(r)).toMatch(/is changed under the same link/);
    expect(said(r)).not.toMatch(/press Everyone/);
    expect(dec(w.kept.get(`pages/${id}/index.html`))).toContain('second');
    await pressKeep(w.env, id);
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM pages').get()).toEqual({ n: 1 });
    expect(dec(w.kept.get(`pages/${id}/index.html`))).toContain('second');
    expect(w.kept.has(`pages/${id}/assets/a.png`)).toBe(true);
    expect(w.kept.has(`pages/${id}/assets/b.png`)).toBe(true);
    // Its data stays as it was when none is sent.
    expect(JSON.parse(dec(w.kept.get(`pages/${id}/data.json`)))).toEqual({ tide: 1 });
  });

  it('takes a new title and data when sent, and keeps the old ones when not', async () => {
    const w = await world();
    const { id } = await published(w);
    await w.one('update_page', { id, html: floorPage('<p>x</p>'), title: 'High tide', data: { tide: 2 }, change_description: 'High tide now' }); await pressKeep(w.env, id);
    expect(w.raw.prepare('SELECT title FROM pages WHERE id = ?').get(id)).toEqual({ title: 'High tide' });
    expect(JSON.parse(dec(w.kept.get(`pages/${id}/data.json`)))).toEqual({ tide: 2 });
    await w.one('update_page', { id, html: floorPage('<p>y</p>'), change_description: 'Wording' }); await pressKeep(w.env, id);
    expect(w.raw.prepare('SELECT title FROM pages WHERE id = ?').get(id)).toEqual({ title: 'High tide' });
  });

  it('says how long the phones it played on stood still as it started, where they told of a long start', async () => {
    const w = await world(), { id } = await published(w), change = async (n: number): Promise<string> => said(await w.one('update_page', { id, html: floorPage(`<p>try ${n}</p>`), change_description: 'try again' }));
    expect(await change(1)).not.toContain('START_LONG');
    w.raw.prepare('UPDATE pages SET start_ms = 3400 WHERE id = ?').run(id);
    expect(await change(2)).toContain('START_LONG: on the phones it has played on, everything stood still for about 3.4 s');
  });
  it('is refused for someone else\'s page, a page that is not there, html that is not a page, and with no word on what changed', async () => {
    const w = await world();
    const { id } = await published(w);
    const theirs = await w.two('update_page', { id, html: floorPage('<p>mine now</p>'), change_description: 'x' });
    expect([theirs.isError, said(theirs)]).toEqual([true, 'Only the person a page was made for can change it.']);
    expect(dec(w.kept.get(`pages/${id}/index.html`))).toContain('first');
    expect((await w.one('update_page', { id: 'pg_nothere', html: floorPage(), change_description: 'x' })).isError).toBe(true);
    const blank = await w.one('update_page', { id, html: '   ', change_description: 'x' });
    expect(blank.isError).toBe(true);
    const silent = await w.one('update_page', { id, html: floorPage('<p>z</p>') });
    expect(silent.isError).toBe(true);
    expect(said(silent)).toMatch(/change_description/);
    expect(dec(w.kept.get(`pages/${id}/index.html`))).toContain('first');
  });

  it('leaves the Lounge copy as it was shared; the owner shares again to bring it up to date', async () => {
    const w = await world();
    const { id } = await published(w);
    await shareCopy({ ...w.env, PLACE: '' } as never, 'p1', id);
    const copy = await copyIdOf(id);
    await w.one('update_page', { id, html: floorPage('<p>second</p>'), change_description: 'x' });
    expect(dec(w.kept.get(`pages/${copy}/index.html`))).toContain('first');
  });

  it('is listed as a tool that writes but keeps every version, and publish_page points to it', async () => {
    const w = await world();
    let n = 0;
    const list = ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T1, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method: 'tools/list' }) }), w.env as never)).json()) as Out).result.tools!;
    const up = list.find((t) => t.name === 'update_page')!;
    expect(up.annotations).toMatchObject({ readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false });
    expect(up.description).toMatch(/same link/);
    expect(up.description).toMatch(/whole html/);
    expect(list.find((t) => t.name === 'publish_page')!.description).toMatch(/update_page/);
  });
});
