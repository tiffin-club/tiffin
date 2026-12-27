import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { connector } from '../src/connector/routes.js';
import { d1 } from './d1.js';
import { floorPage, SAID, stated } from './floor.js';
import { pressKeep } from './press-keep.js';

/*
 * One approval for one page (owner 12-21: claude.ai asked to allow start_page_upload, then asked again for update_page).
 * start_page_upload takes `then`, the publish_page or update_page call to make, and the put_url makes it once the file
 * arrives: the app sees one tool call, and curl gets the answer that call would have given, link and all.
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
    head: async (k: string) => (kept.has(k) ? { size: kept.get(k)!.length } : null),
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
  return { env, mine, put, kept, tools: async () => (await rpc('tools/list', {})).tools! };
}
const said = (r: Out['result']): string => r.content![0]!.text!;
const pageOf = (t: string): string => t.match(/id: (pg_[a-z0-9]+)/)![1]!;
const putOf = (r: Out['result']): string => said(r).match(/put_url: (\S+)/)![1]!;
type Put = { bytes: number; then?: { tool: string; ok: boolean; said: string } };

describe('an upload that publishes itself when its file arrives', () => {
  it('lists then on start_page_upload, publish_page or update_page only', async () => {
    const w = await world();
    const start = (await w.tools()).find((t) => t.name === 'start_page_upload')!;
    expect(start.inputSchema.properties.then).toBeDefined();
    const bad = await w.mine('start_page_upload', { kind: 'html', then: { tool: 'delete_page', arguments: { id: 'pg_x' } } });
    expect(bad.isError).toBe(true);
    expect(said(bad)).toMatch(/publish_page.*update_page/);
  });

  it('publishes on the PUT, from one tool call, and answers the link to curl', async () => {
    const w = await world();
    const start = await w.mine('start_page_upload', { kind: 'html', then: { tool: 'publish_page', arguments: { ...SAID, subject: 'Light', title: 'The shortest day' } } });
    expect(start.isError, said(start)).toBeUndefined();
    expect(said(start)).toMatch(/makes the publish_page call itself/);
    const r = await w.put(putOf(start), new TextEncoder().encode(floorPage('<p>Solstice</p>')));
    expect(r.status).toBe(200);
    const out = (await r.json()) as Put;
    expect(out.then, JSON.stringify(out)).toMatchObject({ tool: 'publish_page', ok: true });
    expect(out.then!.said).toMatch(/The shortest day is in their Mine/);
    const id = pageOf(out.then!.said);
    expect(new TextDecoder().decode(w.kept.get(`pages/${id}/index.html`))).toContain('Solstice');
    expect([...w.kept.keys()].filter((k) => k.startsWith('tmp/mcp-upload'))).toEqual([]);
  });

  it('updates a page with one new file on the PUT, as the screenshot\'s cover.jpg', async () => {
    const w = await world();
    const first = await w.mine('publish_page', { subject: 'Light', title: 'The shortest day', html: floorPage('<p>one</p>') });
    const id = pageOf(said(first));
    const start = await w.mine('start_page_upload', { kind: 'asset', name: 'cover.jpg', then: { tool: 'update_page', arguments: { ...SAID, id, change_description: 'A new cover', cover: 'cover.jpg', html: floorPage('<p>one</p>') } } });
    const jpg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1, 0xff, 0xd9]);
    const out = (await (await w.put(putOf(start), jpg)).json()) as Put;
    expect(out.then, JSON.stringify(out)).toMatchObject({ tool: 'update_page', ok: true });
    expect(out.then!.said).toMatch(/they alone see it until they press Show everyone/); await pressKeep(w.env, id);
    expect(w.kept.get(`pages/${id}/assets/cover.jpg`)).toEqual(jpg);
  });

  it('keeps the upload when the call is refused, so it can be fixed and called again', async () => {
    const w = await world();
    const start = await w.mine('start_page_upload', { kind: 'html', then: { tool: 'update_page', arguments: { ...SAID, id: 'pg_none', change_description: 'x' } } });
    const out = (await (await w.put(putOf(start), new TextEncoder().encode(floorPage('<p>two</p>')))).json()) as Put;
    expect(out.then).toMatchObject({ tool: 'update_page', ok: false });
    const up = said(start).match(/up_[0-9a-z]+/)![0];
    const again = await w.mine('publish_page', { subject: 'Light', title: 'Kept', upload_id: up });
    expect(again.isError, said(again)).toBeUndefined();
  });

  it('answers as before with no then', async () => {
    const w = await world();
    const start = await w.mine('start_page_upload', { kind: 'html' });
    expect(said(start)).toMatch(/Then give upload_id to publish_page/);
    const out = (await (await w.put(putOf(start), new TextEncoder().encode('<p>x</p>'))).json()) as Put;
    expect(out.then).toBeUndefined();
    expect(out.bytes).toBe(8);
  });
});
