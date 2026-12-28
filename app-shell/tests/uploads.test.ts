import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { connector } from '../src/connector/routes.js';
import { CHUNK_MAX, startUpload, UPLOAD_HELD_MS } from '../src/connector/uploads.js';
import { d1 } from './d1.js';
import { floorPage, stated } from './floor.js';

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
  const as = (token: string) => async (name: string, args: unknown) => (await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method: 'tools/call', params: { name, arguments: stated(name, args) } }) }), env as never)).json() as Out).result;
  const list = async () => (await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T1, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method: 'tools/list' }) }), env as never)).json() as Out).result.tools!;
  const req = (url: string, init: RequestInit) => connector(new Request(url, init), env as never).then((r) => r!);
  const put = (url: string, body: Uint8Array) => req(url, { method: 'PUT', body, headers: { 'content-length': String(body.length) } });
  return { raw, mine: as(T1), theirs: as(T2), list, kept, req, put };
}

const said = (r: Out['result']): string => r.content![0]!.text!;
const idOf = (r: Out['result']): string => said(r).match(/up_[0-9a-z]+/)![0];
/** Cuts a string into pieces of n characters. */
const cut = (s: string, n: number): string[] => Array.from({ length: Math.ceil(s.length / n) }, (_, i) => s.slice(i * n, (i + 1) * n));

describe('a page sent in chunks', () => {
  it('lists the two tools beside publish_page, and publish_page no longer requires html', async () => {
    const w = await world();
    const tools = await w.list();
    expect(tools.map((t) => t.name)).toContain('start_page_upload');
    expect(tools.find((t) => t.name === 'publish_page')!.inputSchema.required).toEqual(['title']);
    // The tool that sends the pieces is off the list (2026-12-28): find_capabilities kind tools names it, with its schema on ask.
    const cat = await w.mine('find_capabilities', { kind: 'tools' }) as unknown as { content: { text: string }[] };
    expect(JSON.parse(cat.content[0]!.text).on_demand.map((t: { name: string }) => t.name)).toContain('append_page_chunk');
  });

  it('answers each piece with its own sha256 and the sha256 of all pieces so far, and keeps a newline that ends a piece', async () => {
    // 12-21: an agent saw a piece ending in a newline come out one byte short, and with only a byte count it could not
    // tell which piece, or catch a change of the same length. Each answer now names what arrived, so the sender checks it.
    const w = await world();
    const hex = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), (x) => x.toString(16).padStart(2, '0')).join('');
    const html = floorPage('<main>\n<p>line one</p>\r\n<p>한글 줄</p>\n</main>\n');
    const at = html.indexOf('\n') + 1, parts = [html.slice(0, at), html.slice(at)];
    expect(parts[0]!.endsWith('\n')).toBe(true);
    const up = idOf(await w.mine('start_page_upload', { kind: 'html' }));
    const first = said(await w.mine('append_page_chunk', { upload_id: up, index: 0, chunk: parts[0] }));
    expect(first).toContain(`piece 0: ${new TextEncoder().encode(parts[0]!).length} bytes, sha256 ${await hex(parts[0]!)}`);
    const second = said(await w.mine('append_page_chunk', { upload_id: up, index: 1, chunk: parts[1] }));
    expect(second).toContain(`pieces 0 to 1 together: ${new TextEncoder().encode(html).length} bytes, sha256 ${await hex(html)}`);
    const out = await w.mine('publish_page', { subject: 'Newline', title: 'Newline', upload_id: up });
    const page = said(out).match(/id: (pg_[a-z0-9]+)/)![1]!;
    expect(new TextDecoder().decode(w.kept.get(`pages/${page}/index.html`))).toContain('<p>line one</p>\r\n<p>한글 줄</p>');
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
    expect([...w.kept.keys()].filter((k) => k.startsWith('tmp/mcp-upload'))).toEqual([]);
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
    expect([...w.kept.keys()].filter((k) => k.startsWith('tmp/mcp-upload'))).toEqual([]);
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
    expect([...w.kept.keys()].filter((k) => k.startsWith('tmp/mcp-uploads/') && k.includes(holes)).length).toBe(4);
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
    // With no page at all it is a link for the person's own hand (tests/link-instead.test.ts).
    expect((await w.mine('publish_page', { subject: 'S', title: 'T' })).isError).toBeFalsy();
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

/*
 * A file sent whole from a code sandbox (claude.ai's): start_page_upload gives a put_url the sandbox sends the file to
 * with curl, so the bytes never pass through the model, and publish_page takes the upload as before.
 */
describe('a file sent whole to its put_url', () => {
  const putOf = (r: Out['result']): string => said(r).match(/put_url: (\S+)/)![1]!;
  const sha256 = async (b: Uint8Array): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b)), (x) => x.toString(16).padStart(2, '0')).join('');

  it('takes an html of more than 1 MB as it is, answers its sha256, and publish_page uses it', async () => {
    const w = await world();
    const html = floorPage('<main>' + '<p>Sent from a sandbox, byte for byte. 한글 — 끝.</p>'.repeat(25_000) + '</main>');
    const bytes = new TextEncoder().encode(html);
    expect(bytes.length).toBeGreaterThan(1_000_000);
    const start = await w.mine('start_page_upload', { kind: 'html' });
    const up = idOf(start), url = putOf(start);
    expect(url).toMatch(new RegExp(`^${ORIGIN}/mcp/upload/${up}\\?k=[A-Za-z0-9_-]{32,}$`));
    expect(said(start)).toContain('curl -sS --fail-with-body -T <file>');
    const r = await w.put(url, bytes);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ upload_id: up, bytes: bytes.length, sha256: await sha256(bytes) });
    const out = await w.mine('publish_page', { subject: 'Sandbox', title: 'Sent whole', upload_id: up });
    expect(out.isError).toBeUndefined();
    const page = said(out).match(/id: (pg_[a-z0-9]+)/)![1]!;
    expect(new TextDecoder().decode(w.kept.get(`pages/${page}/index.html`))).toContain('한글 — 끝.');
    expect([...w.kept.keys()].filter((k) => k.startsWith('tmp/mcp-upload'))).toEqual([]);
    // Spent: the address opens nothing once the page is up.
    expect((await w.put(url, bytes)).status).toBe(404);
  });

  it('takes a file as its raw bytes, kept byte for byte', async () => {
    const w = await world();
    const bytes = new Uint8Array(2_000_000);
    bytes.set([0xff, 0xd8, 0xff, 0xe0]);
    for (let i = 4; i < bytes.length; i++) bytes[i] = (i * 31) % 251;
    const start = await w.mine('start_page_upload', { kind: 'asset', name: 'lake.jpg' });
    expect((await w.put(putOf(start), bytes)).status).toBe(200);
    const out = await w.mine('publish_page', { subject: 'Lakes', title: 'Lake', html: floorPage('<img src="assets/lake.jpg">'), assets: [{ name: 'lake.jpg', upload_id: idOf(start) }], cover: 'lake.jpg' });
    expect(out.isError).toBeUndefined();
    const page = said(out).match(/id: (pg_[a-z0-9]+)/)![1]!;
    // Compared by digest: a deep compare of 2 MB is what took the time.
    expect(await sha256(w.kept.get(`pages/${page}/assets/lake.jpg`)!)).toBe(await sha256(bytes));
  });

  it('takes a file named by its folder path, and refuses one that climbs out', async () => {
    const w = await world();
    const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 9, 9]);
    const start = await w.mine('start_page_upload', { kind: 'asset', name: 'img/lake.jpg' });
    expect(start.isError).toBeUndefined();
    expect((await w.put(putOf(start), bytes)).status).toBe(200);
    const out = await w.mine('publish_page', { subject: 'Lakes', title: 'Lake', html: floorPage('<img src="img/lake.jpg">'), assets: [{ upload_id: idOf(start) }], cover: 'img/lake.jpg' });
    expect(out.isError).toBeUndefined();
    const page = said(out).match(/id: (pg_[a-z0-9]+)/)![1]!;
    expect(w.kept.get(`pages/${page}/assets/img/lake.jpg`)).toEqual(bytes);
    for (const name of ['../lake.jpg', '/lake.jpg', 'img//lake.jpg', 'img\\lake.jpg']) expect((await w.mine('start_page_upload', { kind: 'asset', name })).isError, name).toBe(true);
  });

  it('opens only with its own key, for its own upload, within its size, and takes a file only by PUT or POST', async () => {
    const w = await world();
    const start = await w.mine('start_page_upload', { kind: 'html' });
    const url = new URL(putOf(start)), body = new TextEncoder().encode(floorPage());
    expect((await w.put(url.origin + url.pathname, body)).status).toBe(403);
    expect((await w.put(url.origin + url.pathname + '?k=' + 'x'.repeat(43), body)).status).toBe(403);
    // A key left empty, cut short, run long, or of its own length with one place wrong is refused the same way (security
    // audit 12-23: compared in time that does not depend on where the two first differ).
    const k = url.searchParams.get('k')!;
    const guess = (q: string): Promise<number> => w.put(url.origin + url.pathname + q, body).then((r) => r.status);
    expect(await guess('?k=')).toBe(403);
    expect(await guess('?k=' + k.slice(0, -1))).toBe(403);
    expect(await guess('?k=' + k + 'x')).toBe(403);
    expect(await guess('?k=' + k.slice(0, -1) + (k.endsWith('a') ? 'b' : 'a'))).toBe(403);
    expect(await guess('?k=' + k.slice(1) + k.slice(0, 1))).toBe(403);
    const other = new URL(putOf(await w.theirs('start_page_upload', { kind: 'html' })));
    expect((await w.put(url.origin + other.pathname + url.search, body)).status).toBe(403);
    expect((await w.put(url.origin + '/mcp/upload/up_nothing' + url.search, body)).status).toBe(404);
    expect((await w.put(url.href, new Uint8Array(10_000_001))).status).toBe(413);
    expect((await w.put(url.href, new Uint8Array(0))).status).toBe(400);
    expect((await w.req(url.href, { method: 'DELETE' })).status).toBe(405);
    expect((await w.req(url.href, { method: 'POST', body })).status).toBe(200);
    // Sent whole, it takes the place of any chunks sent before.
    expect((await w.mine('publish_page', { subject: 'S', title: 'T', upload_id: idOf(start) })).isError).toBeUndefined();
  });
});

/*
 * 12-21: an Explore work uploaded whole (Exploded View) needs a desktop browser's feature, and on the owner's iPhone it
 * showed only its own "open this on a computer" screen. The C-Side look plays in Chromium, so it cannot see this:
 * the agent is told before it uploads where tiffin plays.
 */
describe('what the agent is told about where a page plays', () => {
  it('says pages play on phones in Safari, and a work that falls back to "open on a computer" is to be made to play there', async () => {
    const w = await world();
    const pub = (await w.list()).find((t) => t.name === 'publish_page') as unknown as { description: string };
    expect(pub.description).toMatch(/iPhone[^.]*Safari/);
    expect(pub.description).toMatch(/open (it|this) on a computer/i);
    expect(pub.description).toContain('loop.mp4');
    // A built app's files go by their paths, folders and all (probe 12-21): nothing tells the agent to flatten them.
    expect(JSON.stringify(await w.list())).not.toMatch(/no folders|flat,|plain file name/);
    expect(pub.description).toMatch(/img\/pic\.jpg/);
    const src = (await import('node:fs')).readFileSync(new URL('../src/connector/mcp.ts', import.meta.url), 'utf8');
    const { DIRECTIVES_TEXT } = await import('../src/connector/directives.js');
    expect(src).toMatch(/const INSTRUCTIONS = [^\n]*DIRECTIVES_TEXT/);
    expect(DIRECTIVES_TEXT).toMatch(/play on iPhone Safari at 390x844 by touch/);
  });
});

describe('my_tiffins names the tiffins publish_page files into', () => {
  it('lists every tiffin and every page of one: past fifty, none is left out without a word', async () => {
    // Owner 12-21: the person kept 121 tiffins, fifty were listed, and an agent took the rest for not theirs.
    const w = await world();
    for (let i = 0; i < 120; i++) {
      w.raw.prepare('INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES (?, ?, ?, ?, 1, 1)').run(`tr_${String(i).padStart(18, '0')}`, 'p1', `k${i}`, `S${i}`);
      w.raw.prepare("INSERT INTO pages (id, track_id, made_by, title, made_at, updated_at) VALUES (?, 'tr_000000000000000000', ?, 'T', 1, 1)").run(`pg_${String(i).padStart(18, '0')}`, 'p1');
    }
    // 12-24: forty at a time, each answer saying how many there are and how to go on, so walking them gives every one.
    const seen = new Set<string>();
    for (let offset = 0; offset < 120; offset += 40) {
      const page = said(await w.mine('my_tiffins', offset ? { offset } : {}));
      expect(page).toContain(`${offset + 1} to ${offset + 40} of 120`);
      for (const id of page.match(/tr_\d+/g)!) seen.add(id);
    }
    expect(seen.size).toBe(120);
    expect(said(await w.mine('my_tiffins', { about: 's119' })).match(/\(tr_/g)).toHaveLength(1);
    expect(said(await w.mine('my_tiffins', { about: 'volcano' }))).toContain('None of the 120');
    expect((await w.mine('my_tiffins', { offset: 500 })).isError).toBe(true);
    // An app that keeps the old tool list can send neither, and still reaches the oldest by its subject.
    expect(said(await w.mine('tiffin_pages', { tiffin: 'S0' }))).toContain('(pg_');
    expect(said(await w.mine('tiffin_pages', { tiffin: 'tr_000000000000000000' })).match(/\(pg_/g)).toHaveLength(120);
  });
  it('lists each subject with its id (tr_...), and that id puts the next page into the same tiffin', async () => {
    // 12-21: an agent read my_tiffins for the id publish_page asks for, and found only links to store tiffins.
    const w = await world();
    const first = await w.mine('publish_page', { subject: 'Deep Time', title: 'Chapter one', html: floorPage('<main>one</main>') });
    expect(first.isError).toBeUndefined();
    const listed = said(await w.mine('my_tiffins', {}));
    const id = listed.match(/^Deep Time \((tr_[a-z0-9]+)\): 1 page/m)?.[1];
    expect(id).toBeTruthy();
    expect((await w.mine('publish_page', { tiffin: id, title: 'Chapter two', html: floorPage('<main>two</main>') })).isError).toBeUndefined();
    expect(said(await w.mine('my_tiffins', {}))).toMatch(new RegExp(`^Deep Time \\(${id}\\): 2 pages`, 'm'));
    // Another person's list holds none of it.
    expect(said(await w.theirs('my_tiffins', {}))).not.toContain(id!);
  });
});

describe('an upload costs no more than it may (security audit 12-23)', () => {
  it('is read no further than its limit when its body says no length', async () => {
    const w = await world(), url = said(await w.mine('start_page_upload', { kind: 'asset', name: 'a.png' })).match(/put_url: (\S+)/)![1]!;
    const taken = { bytes: 0, stopped: false };
    const body = new ReadableStream<Uint8Array>({ pull(c) { if (taken.bytes >= 64 << 20) return c.close(); taken.bytes += 1 << 20; c.enqueue(new Uint8Array(1 << 20)); }, cancel() { taken.stopped = true; } });
    const r = await w.req(url, { method: 'PUT', body, duplex: 'half' } as RequestInit);
    expect([r.status, await r.json()]).toMatchObject([413, { error: 'UPLOAD_TOO_BIG', max: 16 << 20 }]);
    expect(taken.stopped).toBe(true);
    expect(taken.bytes).toBeLessThan(20 << 20);
    expect([...w.kept.keys()].filter((k) => k.endsWith('/whole'))).toEqual([]);
  });

  it('lets go of the old keys of everyone\'s uploads from the first page alone, however many are waiting', async () => {
    const now = Date.now(), id = (at: number, n: number): string => 'up_' + at.toString(36).padStart(9, '0') + n.toString(36).padStart(16, '0');
    const names = new Set([...Array.from({ length: 3 }, (_, n) => id(now - UPLOAD_HELD_MS - 1000, n)), ...Array.from({ length: 5000 }, (_, n) => id(now - 1000, n))].flatMap((x) => ['tmp/mcp-upload-keys/' + x, 'tmp/mcp-drops/' + x]));
    const asked: string[] = [], gone: string[] = [];
    // As R2 lists: in order, a thousand at a time.
    const r2 = {
      put: async () => ({}), delete: async (ks: string[]) => { gone.push(...ks); },
      list: async (o: { prefix: string; cursor?: string }) => { asked.push(o.prefix); const all = [...names].filter((k) => k.startsWith(o.prefix)).sort(), at = Number(o.cursor ?? 0); return { objects: all.slice(at, at + 1000).map((key) => ({ key, size: 1 })), truncated: at + 1000 < all.length, cursor: String(at + 1000) }; },
    } as unknown as R2Bucket;
    expect(await startUpload(r2, 'p1', { kind: 'html' }, now)).toHaveProperty('id');
    expect(asked).toEqual(['tmp/mcp-uploads/p1/', 'tmp/mcp-upload-keys/', 'tmp/mcp-drops/']);
    expect(gone).toHaveLength(6);
  });
});
