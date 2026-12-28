import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { hold, looksADay, take, HELD_MS, LOOKS_PER_DAY } from '../src/make/held.js';
import { d1 } from './d1.js';
import { floorPage, stated } from './floor.js';
import { rememberPreview } from '../src/page/previewed.js';

/*
 * The eyes tiffin lends a connected agent where C-Side is set up: look at a page, watch a clip, then
 * publish with what was captured. The agent is signed in by a token row, as the connect flow leaves one.
 */
const ORIGIN = 'https://staging.tiffin.club', TOKEN = 'a'.repeat(32), ID = 'dQw4w9WgXcQ';
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');
const JPEG = btoa(String.fromCharCode(0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4));

function bucket() {
  const kept = new Map<string, { bytes: Uint8Array; type?: string }>();
  const r2 = {
    put: async (k: string, v: unknown, o?: { httpMetadata?: { contentType?: string } }) => { kept.set(k, { bytes: v instanceof Uint8Array ? v : new TextEncoder().encode(String(v)), type: o?.httpMetadata?.contentType }); return {}; },
    get: async (k: string) => { const o = kept.get(k); return o ? { httpMetadata: { contentType: o.type }, arrayBuffer: async () => o.bytes.buffer.slice(o.bytes.byteOffset, o.bytes.byteOffset + o.bytes.byteLength), text: async () => new TextDecoder().decode(o.bytes), body: new Blob([o.bytes]).stream() } : null; },
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  } as unknown as R2Bucket;
  return { kept, r2 };
}

/** C-Side, answering /load (a page's pictures, or a clip's stills) and /captions. */
const cside = (seen: { path: string }[] = []): Fetcher => ({ fetch: async (u: string, init: RequestInit) => {
  const path = new URL(u).pathname, body = JSON.parse(String(init.body));
  seen.push({ path });
  if (path === '/captions') return Response.json({ clips: [{ id: ID, lang: 'en', lines: [[0, 'Welcome to the grid.'], [65, 'Lights out.']] }] });
  const step = body.loads[0].steps[0];
  return Response.json({ outs: [{ ok: true, outputs: [step.frames ? step.frames.at.map((t: number) => ({ t, type: 'image/jpeg', b64: JPEG })) : [{ src: 'https://f1.example/a.jpg', alt: 'Kimi Antonelli', w: 1600, h: 900, type: 'image/jpeg', b64: JPEG }]] }] });
} }) as unknown as Fetcher;

async function world(over: { CSIDE?: Fetcher; LOOKS_PER_DAY?: string } = {}) {
  const { db, raw } = d1(), { r2, kept } = bucket();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p2', 'b@x', 'B', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p1', 'c_1', ?)").run(await sha(TOKEN), Date.now() + 3_600_000);
  const env = { DB: db, R2: r2, APP_ORIGIN: ORIGIN, ...over };
  let n = 0;
  const call = async (method: string, params?: unknown) => (await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + TOKEN, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method, ...(params ? { params } : {}) }) }), env as never)).json()) as { result: { tools?: { name: string }[]; content?: { type: string; text?: string; data?: string }[]; isError?: boolean } };
  const tool = (name: string, args: unknown) => call('tools/call', { name, arguments: stated(name, args) });
  return { call, tool, kept, raw, r2, env };
}

describe('the eyes tiffin lends a connected agent', () => {
  it('are named only where C-Side is set up: preview_page listed, look_at_page, watch_video and read_brand_kit on demand', async () => {
    const names = async (w: Awaited<ReturnType<typeof world>>) => ((await w.call('tools/list')).result.tools ?? []).map((t) => t.name);
    const asked = async (w: Awaited<ReturnType<typeof world>>, about: string) => (await w.call('tools/call', { name: 'find_capabilities', arguments: { kind: 'tools', about } })).result.content![0]!.text!;
    const ar = (t: string): { name?: string; listed?: string[]; on_demand?: { name: string }[]; error?: string } => JSON.parse(t);
    const EYES = ['preview_page', 'look_at_page', 'watch_video', 'read_brand_kit'];
    // Without C-Side none of the four is there: not listed, not in the catalogue, not answered.
    const off = await world(), offTools = await names(off), offCat = ar(await asked(off, ''));
    for (const n of EYES) expect(offTools).not.toContain(n);
    const offAll = [...offCat.listed!, ...offCat.on_demand!.map((x) => x.name)];
    for (const n of EYES) expect(offAll).not.toContain(n);
    // With C-Side: preview_page is in the list (it is the step before publish_page); the eyes are on demand, with their schema on ask.
    const w = await world({ CSIDE: cside() }), onTools = await names(w), onCat = ar(await asked(w, ''));
    expect(onTools).toContain('preview_page');
    expect(onTools).not.toContain('look_at_page');
    expect(onCat.on_demand!.map((x) => x.name)).toEqual(expect.arrayContaining(['look_at_page', 'watch_video', 'read_brand_kit']));
    expect(ar(await asked(w, 'look_at_page')).name).toBe('look_at_page');
    expect(ar(await asked(off, 'look_at_page')).error).toMatch(/no tool named/i);
    expect((await (await world()).tool('look_at_page', { url: 'https://f1.example/' })).result).toBeUndefined();
  });

  it('look_at_page keeps the photographs of a page and hands back an id for each, with the picture where it is small', async () => {
    const w = await world({ CSIDE: cside() });
    const r = (await w.tool('look_at_page', { url: 'https://f1.example/miami' })).result;
    expect(r.isError).toBeUndefined();
    expect(r.content![0]!.text).toContain('1 photograph kept');
    const line = r.content![1]!.text!;
    expect(line).toMatch(/^cap_[0-9a-z]{21}: "Kimi Antonelli" \(1600x900\), from f1\.example$/);
    expect(r.content![2]).toMatchObject({ type: 'image', data: JPEG });
    expect([...w.kept.keys()].every((k) => k.startsWith('captures/p1/'))).toBe(true);
  });

  it('watch_video gives what the clip says by time, and stills only where seconds were asked', async () => {
    const seen: { path: string }[] = [];
    const w = await world({ CSIDE: cside(seen) });
    const words = (await w.tool('watch_video', { url: `https://youtu.be/${ID}` })).result.content!;
    expect(words).toHaveLength(1);
    expect(words[0]!.text).toContain('[0:00] "Welcome to the grid."');
    expect(words[0]!.text).toContain('[1:05] "Lights out."');
    expect(seen.map((s) => s.path)).toEqual(['/captions']);
    const stills = (await w.tool('watch_video', { url: `https://youtu.be/${ID}`, at: [65] })).result.content!;
    expect(stills.some((c) => c.text?.match(/^cap_[0-9a-z]{21}: still at 1:05/))).toBe(true);
    expect((await w.tool('watch_video', { url: 'https://example.com/x' })).result.isError).toBe(true);
  });

  it('a captured id is an asset: publish_page takes it in, for the person who captured it and within the hour', async () => {
    const w = await world({ CSIDE: cside() });
    const id = (await w.tool('look_at_page', { url: 'https://f1.example/' })).result.content![1]!.text!.slice(0, 25);
    const html = floorPage('<img src="assets/lake.jpg">');
    await rememberPreview(w.env.DB, 'p1', { html, assets: [{ name: 'lake.jpg', capture: id }] });
    const out = (await w.tool('publish_page', { subject: 'F1', title: 'Miami', html, assets: [{ name: 'lake.jpg', capture: id }], cover: 'lake.jpg' })).result;
    expect(out.isError).toBeUndefined();
    const page = out.content![0]!.text!.match(/id: (pg_[a-z0-9]+)/)![1]!;
    expect(w.kept.has(`pages/${page}/assets/lake.jpg`)).toBe(true);
    // An id nobody holds is not an asset.
    await rememberPreview(w.env.DB, 'p1', { html, assets: [{ name: 'lake.jpg', capture: 'cap_000000000aaaaaaaaaaaa' }] });
    const gone = (await w.tool('publish_page', { subject: 'F1', title: 'Miami 2', html, assets: [{ name: 'lake.jpg', capture: 'cap_000000000aaaaaaaaaaaa' }] })).result;
    expect(gone.isError).toBe(true);
    expect(gone.content![0]!.text).toContain('not held any more');
  });

  it('holds a capture for one person and for an hour, and lets go of the old ones when new are held', async () => {
    const { r2, kept } = bucket();
    const t0 = Date.now();
    const [a] = await hold(r2, 'p1', [{ type: 'image/jpeg', base64: JPEG }], t0);
    expect((await take(r2, 'p1', a, t0 + 1000))!.type).toBe('image/jpeg');
    expect(await take(r2, 'p2', a, t0 + 1000)).toBeNull();
    expect(await take(r2, 'p1', a, t0 + HELD_MS + 1)).toBeNull();
    expect(await take(r2, 'p1', '../../pages/x', t0)).toBeNull();
    await hold(r2, 'p1', [{ type: 'image/jpeg', base64: JPEG }], t0 + HELD_MS + 5);
    expect([...kept.keys()].filter((k) => k.endsWith(a!))).toEqual([]);
  });

  it('counts each look against the person\'s day', async () => {
    const w = await world({ CSIDE: cside() });
    w.raw.prepare("INSERT INTO spend (key, day, n) VALUES ('look:p1', ?, ?)").run(new Date().toISOString().slice(0, 10), LOOKS_PER_DAY);
    const r = (await w.tool('look_at_page', { url: 'https://f1.example/' })).result;
    expect(r.isError).toBe(true);
    expect(r.content![0]!.text).toContain('Enough pages and clips');
  });

  it('takes the day\'s number from the env where it says one, else the code\'s', async () => {
    expect([looksADay({}), looksADay({ LOOKS_PER_DAY: '7' }), looksADay({ LOOKS_PER_DAY: '0' }), looksADay({ LOOKS_PER_DAY: 'many' })]).toEqual([LOOKS_PER_DAY, 7, LOOKS_PER_DAY, LOOKS_PER_DAY]);
    const w = await world({ CSIDE: cside(), LOOKS_PER_DAY: '2' });
    w.raw.prepare("INSERT INTO spend (key, day, n) VALUES ('look:p1', ?, 2)").run(new Date().toISOString().slice(0, 10));
    expect((await w.tool('look_at_page', { url: 'https://f1.example/' })).result.isError).toBe(true);
  });

  it('does not say a clip has no captions when they may only have failed to come', async () => {
    const w = await world({ CSIDE: { fetch: async () => new Response('', { status: 503 }) } as unknown as Fetcher });
    expect((await w.tool('watch_video', { url: `https://youtu.be/${ID}` })).result.content![0]!.text).toMatch(/may have none, or they could not be read/);
  });
});
