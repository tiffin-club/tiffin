import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { CHUNK_MAX, UPLOAD_HELD_MS } from '../src/connector/uploads.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';

/*
 * A page sent in pieces: an app whose tool calls are capped near 64 KB (claude.ai) cannot hand publish_page a large html
 * or file in one argument, so it starts an upload, appends its chunks, and publishes by the upload's id.
 */
const ORIGIN = 'https://staging.tiffin.club', T1 = 'a'.repeat(32), T2 = 'b'.repeat(32);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');

function bucket() {
  const kept = new Map<string, Uint8Array>();
  const r2 = {
    put: async (k: string, v: unknown) => { kept.set(k, v instanceof Uint8Array ? v : new TextEncoder().encode(String(v))); return {}; },
    get: async (k: string) => { const o = kept.get(k); return o ? { httpMetadata: {}, arrayBuffer: async () => o.buffer.slice(o.byteOffset, o.byteOffset + o.byteLength), text: async () => new TextDecoder().decode(o), body: new Blob([o]).stream() } : null; },
    list: async (o: { prefix: string }) => ({ objects: [...kept.entries()].filter(([k]) => k.startsWith(o.prefix)).map(([key, v]) => ({ key, size: v.byteLength })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  } as unknown as R2Bucket;
  return { kept, r2 };
}

type Out = { result: { tools?: { name: string; inputSchema: { required?: string[] } }[]; content?: { type: string; text?: string }[]; isError?: boolean } };
async function world() {
  const { db, raw } = d1(), { r2, kept } = bucket();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p2', 'b@x', 'B', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  for (const [t, p] of [[T1, 'p1'], [T2, 'p2']] as const) raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', ?, 'c_1', ?)").run(await sha(t), p, Date.now() + 3_600_000);
  const env = { DB: db, R2: r2, APP_ORIGIN: ORIGIN };
  let n = 0;
  const as = (token: string) => async (name: string, args: unknown) => (await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method: 'tools/call', params: { name, arguments: args } }) }), env as never)).json() as Out).result;
  const list = async () => (await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T1, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method: 'tools/list' }) }), env as never)).json() as Out).result.tools!;
  return { mine: as(T1), theirs: as(T2), list, kept };
}

const said = (r: Out['result']): string => r.content![0]!.text!;
const idOf = (r: Out['result']): string => said(r).match(/up_[0-9a-z]+/)![0];
/** Cuts a string into pieces of n characters. */
const cut = (s: string, n: number): string[] => Array.from({ length: Math.ceil(s.length / n) }, (_, i) => s.slice(i * n, (i + 1) * n));

describe('a page sent in chunks', () => {
  it('lists the two tools beside publish_page, and publish_page no longer requires html', async () => {
    const w = await world();
    const tools = await w.list();
    expect(tools.map((t) => t.name)).toEqual(expect.arrayContaining(['start_page_upload', 'append_page_chunk']));
    expect(tools.find((t) => t.name === 'publish_page')!.inputSchema.required).toEqual(['title']);
  });

  it('puts together an html of more than 1 MB from many chunks, in any order, and publishes it as one page', async () => {
    const w = await world();
    const html = floorPage('<main>' + '<p>A long and quiet line of the story, set in plain words. 한글도 함께 — 끝.</p>'.repeat(14_000) + '</main>');
    expect(new TextEncoder().encode(html).length).toBeGreaterThan(1_000_000);
    const up = idOf(await w.mine('start_page_upload', { kind: 'html' }));
    const parts = cut(html, 45_000);
    expect(parts.length).toBeGreaterThan(20);
    // Sent out of order, and one sent twice (a retry): the index decides where it goes, and a retry is not counted twice.
    for (const i of [...parts.keys()].reverse()) expect((await w.mine('append_page_chunk', { upload_id: up, index: i, chunk: parts[i] })).isError).toBeUndefined();
    expect((await w.mine('append_page_chunk', { upload_id: up, index: 3, chunk: parts[3] })).isError).toBeUndefined();
    const out = await w.mine('publish_page', { subject: 'Long story', title: 'The long one', upload_id: up });
    expect(out.isError).toBeUndefined();
    const page = said(out).match(/id: (pg_[a-z0-9]+)/)![1]!;
    expect(new TextDecoder().decode(w.kept.get(`pages/${page}/index.html`))).toContain('한글도 함께');
    expect([...w.kept.get(`pages/${page}/index.html`)!].length).toBeGreaterThan(1_000_000);
    // The chunks are let go once the page is up.
    expect([...w.kept.keys()].filter((k) => k.startsWith('tmp/mcp-uploads/'))).toEqual([]);
  });

  it('takes an asset by its upload, its base64 cut anywhere', async () => {
    const w = await world();
    const bytes = new Uint8Array(300_000);
    bytes.set([0xff, 0xd8, 0xff, 0xe0]);
    for (let i = 4; i < bytes.length; i++) bytes[i] = (i * 31) % 251;
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    const b64 = btoa(bin);
    const up = idOf(await w.mine('start_page_upload', { kind: 'asset', name: 'lake.jpg' }));
    // 40,001 characters a chunk: not a multiple of four, so no chunk is base64 on its own.
    const parts = cut(b64, 40_001);
    for (const [i, c] of parts.entries()) expect((await w.mine('append_page_chunk', { upload_id: up, index: i, chunk: c })).isError).toBeUndefined();
    const out = await w.mine('publish_page', { subject: 'Lakes', title: 'Lake', html: floorPage('<img src="assets/lake.jpg">'), assets: [{ name: 'lake.jpg', upload_id: up }], cover: 'lake.jpg' });
    expect(out.isError).toBeUndefined();
    const page = said(out).match(/id: (pg_[a-z0-9]+)/)![1]!;
    expect(w.kept.get(`pages/${page}/assets/lake.jpg`)).toEqual(bytes);
    expect([...w.kept.keys()].filter((k) => k.startsWith('tmp/mcp-uploads/'))).toEqual([]);
  });

  it('is for the person who started it alone', async () => {
    const w = await world();
    const up = idOf(await w.mine('start_page_upload', { kind: 'html' }));
    await w.mine('append_page_chunk', { upload_id: up, index: 0, chunk: floorPage() });
    const add = await w.theirs('append_page_chunk', { upload_id: up, index: 1, chunk: '<p>mine now</p>' });
    expect(add.isError).toBe(true);
    expect(said(add)).toContain('no upload');
    const pub = await w.theirs('publish_page', { subject: 'Taken', title: 'Taken', upload_id: up });
    expect(pub.isError).toBe(true);
    expect(said(pub)).toContain('no upload');
    // Still whole for its owner.
    expect((await w.mine('publish_page', { subject: 'Mine', title: 'Mine', upload_id: up })).isError).toBeUndefined();
  });

  it('never guesses: an empty upload, or one with a chunk missing, is refused and names what is missing', async () => {
    const w = await world();
    const empty = idOf(await w.mine('start_page_upload', { kind: 'html' }));
    const none = await w.mine('publish_page', { subject: 'S', title: 'T', upload_id: empty });
    expect(none.isError).toBe(true);
    expect(said(none)).toContain('no chunks');
    const holes = idOf(await w.mine('start_page_upload', { kind: 'html' }));
    for (const i of [0, 2, 5]) await w.mine('append_page_chunk', { upload_id: holes, index: i, chunk: '<p>x</p>' });
    const missing = await w.mine('publish_page', { subject: 'S', title: 'T', upload_id: holes });
    expect(missing.isError).toBe(true);
    expect(said(missing)).toContain('1, 3, 4');
    // Nothing was let go: the missing chunks can still be sent.
    expect([...w.kept.keys()].filter((k) => k.includes(holes)).length).toBe(4);
  });

  it('refuses a chunk too large, a bad index, an upload past its limit, the wrong kind, and html given twice', async () => {
    const w = await world();
    const up = idOf(await w.mine('start_page_upload', { kind: 'html' }));
    expect((await w.mine('append_page_chunk', { upload_id: up, index: 0, chunk: 'x'.repeat(CHUNK_MAX + 1) })).isError).toBe(true);
    expect((await w.mine('append_page_chunk', { upload_id: up, index: -1, chunk: 'x' })).isError).toBe(true);
    expect((await w.mine('append_page_chunk', { upload_id: up, index: 1.5, chunk: 'x' })).isError).toBe(true);
    expect((await w.mine('append_page_chunk', { upload_id: 'up_../../pages', index: 0, chunk: 'x' })).isError).toBe(true);
    // Past 10 MB of html, at the chunk that crosses it.
    const big = 'x'.repeat(CHUNK_MAX);
    let crossed = -1;
    for (let i = 0; i < 200 && crossed < 0; i++) if ((await w.mine('append_page_chunk', { upload_id: up, index: i, chunk: big })).isError) crossed = i;
    expect(crossed).toBe(Math.floor(10_000_000 / CHUNK_MAX));
    // An asset's upload is not a page's html, nor the other way round.
    const asset = idOf(await w.mine('start_page_upload', { kind: 'asset', name: 'a.png' }));
    await w.mine('append_page_chunk', { upload_id: asset, index: 0, chunk: 'iVBORw0KGgo=' });
    expect(said(await w.mine('publish_page', { subject: 'S', title: 'T', upload_id: asset }))).toContain('not a page');
    const page = idOf(await w.mine('start_page_upload', { kind: 'html' }));
    await w.mine('append_page_chunk', { upload_id: page, index: 0, chunk: floorPage() });
    expect(said(await w.mine('publish_page', { subject: 'S', title: 'T', html: floorPage(), assets: [{ name: 'a.png', upload_id: page }] }))).toContain('not a file');
    expect((await w.mine('publish_page', { subject: 'S', title: 'T', html: floorPage(), upload_id: page })).isError).toBe(true);
    expect((await w.mine('publish_page', { subject: 'S', title: 'T' })).isError).toBe(true);
    expect((await w.mine('append_page_chunk', { upload_id: asset, index: 1, chunk: 'not base64!' })).isError).toBe(true);
  });

  it('lets go of this person\'s uploads left longer than it holds them', async () => {
    const w = await world();
    const old = 'up_' + (Date.now() - UPLOAD_HELD_MS - 1000).toString(36).padStart(9, '0') + 'a'.repeat(16);
    w.kept.set(`tmp/mcp-uploads/p1/${old}/meta.json`, new TextEncoder().encode('{"kind":"html"}'));
    w.kept.set(`tmp/mcp-uploads/p1/${old}/part_0`, new TextEncoder().encode('<p>x</p>'));
    await w.mine('start_page_upload', { kind: 'html' });
    expect([...w.kept.keys()].filter((k) => k.includes(old))).toEqual([]);
    expect((await w.mine('append_page_chunk', { upload_id: old, index: 1, chunk: 'x' })).isError).toBe(true);
  });
});
