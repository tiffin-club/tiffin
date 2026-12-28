import { describe, expect, it } from 'vitest';
import { deflateRawSync } from 'node:zlib';
import { mcp } from '../src/connector/mcp.js';
import { connector } from '../src/connector/routes.js';
import { pages } from '../src/page/bundle.js';
import { PAGE_FILES_MAX } from '../src/page/limits.js';
import { unzip } from '../src/page/unzip.js';
import { zip } from '../src/page/export.js';
import { d1 } from './d1.js';
import { floorPage, stated } from './floor.js';

/*
 * A built web app with many files (owner, 12-21: 46 works from claude.ai hit a cap of 40 files; a Vite or three.js build
 * has 250 and more: code-split chunks, sprites, textures, fonts). It goes up whole, either as its files in one call or as
 * one zip of its built folder sent to an upload's put_url, and every file it names is served where the browser asks.
 */
const ORIGIN = 'https://staging.tiffin.club', T1 = 'a'.repeat(32);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');
const enc = (s: string): Uint8Array => new TextEncoder().encode(s);
const dec = (b: Uint8Array | undefined): string => new TextDecoder().decode(b);

function bucket() {
  const kept = new Map<string, Uint8Array>();
  const r2 = {
    put: async (k: string, v: unknown) => { kept.set(k, v instanceof Uint8Array ? v : enc(String(v))); return {}; },
    get: async (k: string) => { const o = kept.get(k); return o ? { size: o.byteLength, httpMetadata: {}, arrayBuffer: async () => o.buffer.slice(o.byteOffset, o.byteOffset + o.byteLength), text: async () => dec(o), body: new Blob([o]).stream() } : null; },
    list: async (o: { prefix: string }) => ({ objects: [...kept.entries()].filter(([k]) => k.startsWith(o.prefix)).map(([key, v]) => ({ key, size: v.byteLength })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  } as unknown as R2Bucket;
  return { kept, r2 };
}

type Out = { result: { tools?: { name: string; description: string; inputSchema: { properties: Record<string, { maxItems?: number; enum?: string[]; description?: string }> } }[]; content?: { type: string; text?: string }[]; isError?: boolean } };
async function world() {
  const { db, raw } = d1(), { r2, kept } = bucket();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p1', 'c_1', ?)").run(await sha(T1), Date.now() + 3_600_000);
  const env = { DB: db, R2: r2, APP_ORIGIN: ORIGIN };
  let n = 0;
  const rpc = async (method: string, params: unknown) => (await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T1, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method, params }) }), env as never)).json() as Out).result;
  const mine = (name: string, args: unknown) => rpc('tools/call', { name, arguments: stated(name, args) });
  const put = (url: string, body: Uint8Array) => connector(new Request(url, { method: 'PUT', body, headers: { 'content-length': String(body.length) } }), env as never).then((r) => r!);
  // What the browser asks for as the page plays, signed out: a page's files are served to anyone it plays for.
  const fetchPlay = async (path: string) => (await pages(new Request(ORIGIN + path), env as never))!;
  return { mine, put, kept, fetchPlay, tools: async () => (await rpc('tools/list', {})).tools! };
}
const said = (r: Out['result']): string => r.content![0]!.text!;
const pageOf = (r: Out['result']): string => said(r).match(/id: (pg_[a-z0-9]+)/)![1]!;

/** A Vite-like build: one entry that imports many chunks, each with its own picture. */
function build(n: number): { html: string; files: { name: string; bytes: Uint8Array }[] } {
  const files: { name: string; bytes: Uint8Array }[] = [];
  for (let i = 0; i < n / 2; i++) {
    files.push({ name: `assets/part${i}-x${i}.js`, bytes: enc(`export const pic = new URL('p${i}-y.png', import.meta.url).href; export const n = ${i};`) });
    files.push({ name: `assets/p${i}-y.png`, bytes: Uint8Array.from([0x89, 0x50, 0x4e, 0x47, i % 256, (i >> 8) % 256]) });
  }
  const html = floorPage('<div id="grid"></div>', '<script type="module" crossorigin src="./assets/index-main.js"></script>');
  files.push({ name: 'assets/index-main.js', bytes: enc(Array.from({ length: n / 2 }, (_, i) => `import('./part${i}-x${i}.js');`).join('\n')) });
  return { html, files };
}

describe('a built app with many files', () => {
  it('takes up to a thousand files, and the connector says so', async () => {
    expect(PAGE_FILES_MAX).toBe(1000);
    const w = await world();
    const pub = (await w.tools()).find((t) => t.name === 'publish_page')!;
    expect(pub.inputSchema.properties.assets!.maxItems).toBe(PAGE_FILES_MAX);
  });

  it('publishes 200 files in one call and serves every one where the page asks for it', async () => {
    const w = await world();
    const { html, files } = build(200);
    expect(files.length).toBeGreaterThan(200);
    const out = await w.mine('publish_page', { subject: 'Builds', title: 'Two hundred', html, assets: files.map((f) => ({ name: f.name.replace(/^assets\//, ''), base64: Buffer.from(f.bytes).toString('base64') })) });
    expect(out.isError, said(out)).toBeUndefined();
    const id = pageOf(out);
    for (const f of files) {
      const r = await w.fetchPlay(`/play/${id}/${f.name}`);
      expect(r.status, f.name).toBe(200);
      expect(new Uint8Array(await r.arrayBuffer())).toEqual(f.bytes);
    }
  });

  it('refuses more than a thousand, saying how many it takes', async () => {
    const w = await world();
    const assets = Array.from({ length: PAGE_FILES_MAX + 1 }, (_, i) => ({ name: `f${i}.json`, base64: 'e30=' }));
    const out = await w.mine('publish_page', { subject: 'Builds', title: 'Too many', html: floorPage(), assets });
    expect(out.isError).toBe(true);
    expect(said(out)).toContain(String(PAGE_FILES_MAX));
  });
});

/** A zip as `zip -r` makes it: entries deflated, and one written with its sizes after its data (flag bit 3), as Finder does. */
function deflatedZip(entries: { name: string; bytes: Uint8Array }[]): Uint8Array {
  const stored = zip(entries);
  // Rebuild with deflate: the same layout as export.ts's zip, each body compressed and its header saying so.
  const parts: Uint8Array[] = [], central: Uint8Array[] = [];
  let at = 0;
  const view = new DataView(stored.buffer, stored.byteOffset, stored.byteLength);
  let o = 0;
  entries.forEach((e, i) => {
    const crc = view.getUint32(o + 14, true), nameLen = view.getUint16(o + 26, true);
    const name = stored.slice(o + 30, o + 30 + nameLen);
    o += 30 + nameLen + e.bytes.length;
    const body = new Uint8Array(deflateRawSync(e.bytes)), late = i % 2 === 1;
    const head = new DataView(new ArrayBuffer(30));
    [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800 | (late ? 8 : 0), 2], [8, 8, 2], [10, 0, 2], [12, 0, 2], [14, late ? 0 : crc, 4], [18, late ? 0 : body.length, 4], [22, late ? 0 : e.bytes.length, 4], [26, name.length, 2], [28, 0, 2]]
      .forEach(([p, v, w]) => (w === 4 ? head.setUint32(p!, v!, true) : head.setUint16(p!, v!, true)));
    const tail = new DataView(new ArrayBuffer(late ? 16 : 0));
    if (late) { tail.setUint32(0, 0x08074b50, true); tail.setUint32(4, crc, true); tail.setUint32(8, body.length, true); tail.setUint32(12, e.bytes.length, true); }
    const dir = new DataView(new ArrayBuffer(46));
    [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800 | (late ? 8 : 0), 2], [10, 8, 2], [12, 0, 2], [14, 0, 2], [16, crc, 4], [20, body.length, 4], [24, e.bytes.length, 4], [28, name.length, 2], [30, 0, 2], [32, 0, 2], [34, 0, 2], [36, 0, 2], [38, 0, 4], [42, at, 4]]
      .forEach(([p, v, w]) => (w === 4 ? dir.setUint32(p!, v!, true) : dir.setUint16(p!, v!, true)));
    parts.push(new Uint8Array(head.buffer), name, body, new Uint8Array(tail.buffer));
    central.push(new Uint8Array(dir.buffer), name);
    at += 30 + name.length + body.length + tail.byteLength;
  });
  const size = central.reduce((s, c) => s + c.length, 0), end = new DataView(new ArrayBuffer(22));
  [[0, 0x06054b50, 4], [4, 0, 2], [6, 0, 2], [8, entries.length, 2], [10, entries.length, 2], [12, size, 4], [16, at, 4], [20, 0, 2]]
    .forEach(([p, v, w]) => (w === 4 ? end.setUint32(p!, v!, true) : end.setUint16(p!, v!, true)));
  return new Uint8Array(Buffer.concat([...parts, ...central, new Uint8Array(end.buffer)]));
}

describe('a zip of a built folder', () => {
  it('reads stored and deflated entries, sizes in the header or after the data, byte for byte', async () => {
    const entries = [{ name: 'a.txt', bytes: enc('hello '.repeat(500)) }, { name: 'dir/b.bin', bytes: Uint8Array.from({ length: 3000 }, (_, i) => (i * 7) % 256) }, { name: 'c.js', bytes: enc('export {}') }];
    for (const z of [zip(entries), deflatedZip(entries)]) {
      const got = await unzip(z, 1_000_000);
      expect('error' in got, JSON.stringify(got)).toBe(false);
      if ('error' in got) return;
      expect(got.map((e) => e.name)).toEqual(entries.map((e) => e.name));
      got.forEach((e, i) => expect(e.bytes).toEqual(entries[i]!.bytes));
    }
  });

  it('refuses what is not a zip, and stops a file that inflates past the size allowed', async () => {
    expect(await unzip(enc('not a zip at all'), 1000)).toEqual({ error: 'BAD_BUNDLE' });
    const bomb = deflatedZip([{ name: 'big.json', bytes: new Uint8Array(2_000_000) }]);
    expect(bomb.length).toBeLessThan(10_000);
    expect(await unzip(bomb, 1_000_000)).toEqual({ error: 'UPLOAD_TOO_BIG' });
  });

  it('publishes a dist folder sent as one zip to the put_url, with its paths, and says what it left out', async () => {
    const w = await world();
    const { html, files } = build(240);
    // As `zip -r site.zip dist` makes it: everything under dist/, with a source map and a favicon tiffin keeps no kind of.
    // A file of Vite's public/ folder keeps its own folder (img/logo.png), as the page asks for it there.
    files.push({ name: 'img/logo.png', bytes: Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 7]) });
    const entries = [{ name: 'dist/index.html', bytes: enc(html) }, ...files.map((f) => ({ ...f, name: 'dist/' + f.name })), { name: 'dist/assets/index-main.js.map', bytes: enc('{}') }, { name: 'dist/favicon.ico', bytes: new Uint8Array(4) }, { name: '__MACOSX/dist/._index.html', bytes: new Uint8Array(4) }];
    const body = deflatedZip(entries);
    const start = await w.mine('start_page_upload', { kind: 'bundle' });
    expect(start.isError, said(start)).toBeUndefined();
    const up = said(start).match(/up_[0-9a-z]+/)![0], url = said(start).match(/put_url: (\S+)/)![1]!;
    expect((await w.put(url, body)).status).toBe(200);
    const out = await w.mine('publish_page', { subject: 'Builds', title: 'From a zip', upload_id: up });
    expect(out.isError, said(out)).toBeUndefined();
    expect(said(out)).toMatch(/left out[^\n]*favicon\.ico/i);
    expect(said(out)).toContain('index-main.js.map');
    const id = pageOf(out);
    expect(dec(w.kept.get(`pages/${id}/index.html`))).toContain('index-main.js');
    for (const f of files) {
      const r = await w.fetchPlay(`/play/${id}/${f.name}`);
      expect(r.status, f.name).toBe(200);
      expect(new Uint8Array(await r.arrayBuffer())).toEqual(f.bytes);
    }
    expect([...w.kept.keys()].filter((k) => k.startsWith('tmp/mcp-upload'))).toEqual([]);
  });

  it('takes a zip made inside the folder too, and refuses one with no index.html', async () => {
    const w = await world();
    const send = async (entries: { name: string; bytes: Uint8Array }[]) => {
      const start = await w.mine('start_page_upload', { kind: 'bundle' });
      await w.put(said(start).match(/put_url: (\S+)/)![1]!, zip(entries));
      return w.mine('publish_page', { subject: 'Builds', title: 'Zip', upload_id: said(start).match(/up_[0-9a-z]+/)![0] });
    };
    const ok = await send([{ name: 'index.html', bytes: enc(floorPage('<img src="assets/a.png">')) }, { name: 'assets/a.png', bytes: Uint8Array.from([0x89, 0x50, 0x4e, 0x47]) }]);
    expect(ok.isError, said(ok)).toBeUndefined();
    expect((await w.fetchPlay(`/play/${pageOf(ok)}/assets/a.png`)).status).toBe(200);
    const none = await send([{ name: 'main.js', bytes: enc('1') }]);
    expect(none.isError).toBe(true);
    expect(said(none)).toMatch(/index\.html/);
  });

  // 12-21: Draw Anything went up as its zip, then again with its four scripts sent beside it by upload_id, and was
  // refused as a name sent twice. A file sent beside a zip takes the place of the zip's own copy.
  it('lets a file sent beside a zip take the place of the zip\'s own copy, at any of its paths', async () => {
    const w = await world();
    const start = await w.mine('start_page_upload', { kind: 'bundle' });
    await w.put(said(start).match(/put_url: (\S+)/)![1]!, zip([{ name: 'index.html', bytes: enc(floorPage('<p>Draw</p>')) }, { name: 'js/fonts.js', bytes: enc('var old=1') }, { name: 'js/ui.js', bytes: enc('var ui=1') }]));
    const one = await w.mine('start_page_upload', { kind: 'asset', name: 'js/fonts.js' });
    await w.put(said(one).match(/put_url: (\S+)/)![1]!, enc('var fresh=1'));
    const out = await w.mine('publish_page', { subject: 'Builds', title: 'Zip and one more', upload_id: said(start).match(/up_[0-9a-z]+/)![0], assets: [{ upload_id: said(one).match(/up_[0-9a-z]+/)![0] }, { name: 'assets/js/ui.js', base64: btoa('var ui=2') }] });
    expect(out.isError, said(out)).toBeUndefined();
    const id = pageOf(out);
    expect(dec(new Uint8Array(await (await w.fetchPlay(`/play/${id}/js/fonts.js`)).arrayBuffer()))).toBe('var fresh=1');
    expect(dec(new Uint8Array(await (await w.fetchPlay(`/play/${id}/js/ui.js`)).arrayBuffer()))).toBe('var ui=2');
  });

  it('tells the agent to send a built folder as one zip', async () => {
    const w = await world();
    const tools = await w.tools();
    const start = tools.find((t) => t.name === 'start_page_upload')!;
    expect(start.inputSchema.properties.kind!.enum).toContain('bundle');
    const pub = tools.find((t) => t.name === 'publish_page')!;
    expect(pub.description).toMatch(/zip/);
    const src = (await import('node:fs')).readFileSync(new URL('../src/connector/mcp.ts', import.meta.url), 'utf8');
    const { DIRECTIVES_TEXT } = await import('../src/connector/directives.js');
    expect(src).toMatch(/const INSTRUCTIONS = [^\n]*DIRECTIVES_TEXT/);
    expect(DIRECTIVES_TEXT).toMatch(/start_page_upload \(kind bundle: one zip\)/);
  });
});
