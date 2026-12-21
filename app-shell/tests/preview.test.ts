import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { FLAT_CHARS, DRAG, FRAMES, ERRS } from '../src/make/critic.js';
import { DEFAULT_AT, FRAMES_AT_MOST, REAL_S, secondsOf } from '../src/make/preview.js';
import { d1 } from './d1.js';

/*
 * preview_page (owner 12-21, "expand what AI can create"): a connected agent sees its own page as a phone plays it, frame
 * by frame at the seconds it names, before it publishes, so it can judge it and make it again. The box here is a stand-in
 * that answers each step the way C-Side does: it proves the plumbing (what is sent, what comes back), not what a page
 * looks like; that is checked on staging's real box.
 */
const ORIGIN = 'https://staging.tiffin.club', TOKEN = 'a'.repeat(32);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');
/** A frame with something drawn on it (past FLAT_CHARS), told apart by its last letter; and one of one colour. */
const DRAWN = (c: string): string => '/9j/' + 'A'.repeat(FLAT_CHARS) + c + 'AAA', FLAT = '/9j/AAAA';

function bucket() {
  const kept = new Map<string, { bytes: Uint8Array; type?: string }>();
  const r2 = {
    put: async (k: string, v: unknown, o?: { httpMetadata?: { contentType?: string } }) => { kept.set(k, { bytes: v instanceof Uint8Array ? v : typeof v === 'string' ? new TextEncoder().encode(v) : new Uint8Array(v as ArrayBuffer), type: o?.httpMetadata?.contentType }); return {}; },
    get: async (k: string) => { const o = kept.get(k); return o ? { size: o.bytes.length, httpMetadata: { contentType: o.type }, arrayBuffer: async () => o.bytes.buffer.slice(o.bytes.byteOffset, o.bytes.byteOffset + o.bytes.byteLength), text: async () => new TextDecoder().decode(o.bytes), body: new Blob([o.bytes]).stream() } : null; },
    list: async (o: { prefix: string }) => ({ objects: [...kept.entries()].filter(([k]) => k.startsWith(o.prefix)).map(([key, v]) => ({ key, size: v.bytes.length })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  } as unknown as R2Bucket;
  return { kept, r2 };
}

interface Sent { page: string; files: { name: string; type: string; base64: string }[]; loads: { viewport: { width: number; height: number }; steps: Record<string, unknown>[] }[] }
/** C-Side's /load, played step by step: a seek answers the milliseconds played, a shot the next of `shots`. */
const box = (shots: string[], sent: Sent[] = [], over: { status?: number; thrown?: unknown } = {}): Fetcher => ({ fetch: async (_u: string, init: RequestInit) => {
  const body = JSON.parse(String(init.body)) as Sent;
  sent.push(body);
  if (over.status) return new Response('busy', { status: over.status });
  let i = 0;
  const outputs = body.loads[0]!.steps.map((s) => {
    if ('shot' in s) return shots[i++] ?? null;
    const e = String(s.eval);
    const t = /detail:\{t:([\d.]+)\}/.exec(e);
    if (t) return Math.min(Number(t[1]) * 1000, REAL_S * 1000) + 40;
    if (e === DRAG) return true;
    if (e === FRAMES) return 14.24;
    if (e === ERRS) return over.thrown ?? [];
    return 9000;
  });
  return Response.json({ outs: [{ ok: true, outputs, errors: [], asked: ['https://look.tiffin.invalid/play/look/a.js', 'https://api.example.com/q'] }] });
} }) as unknown as Fetcher;

async function world(over: { CSIDE?: Fetcher } = {}) {
  const { db, raw } = d1(), { r2, kept } = bucket();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p2', 'b@x', 'B', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p1', 'c_1', ?)").run(await sha(TOKEN), Date.now() + 3_600_000);
  const env = { DB: db, R2: r2, APP_ORIGIN: ORIGIN, ...over };
  let n = 0;
  const call = async (method: string, params?: unknown) => (await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + TOKEN, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method, ...(params ? { params } : {}) }) }), env as never)).json()) as { result: { tools?: { name: string; annotations: Record<string, unknown> }[]; content?: { type: string; text?: string; data?: string }[]; structuredContent?: Record<string, unknown>; isError?: boolean } };
  const tool = (name: string, args: unknown) => call('tools/call', { name, arguments: args });
  return { call, tool, kept, raw, r2 };
}

const PAGE = '<!doctype html><html><head><title>t</title></head><body><canvas></canvas><script src="app.js"></script></body></html>';

describe('preview_page shows an agent its own page as a phone plays it', () => {
  it('is listed beside the eyes, only where tiffin\'s browser is, and only reads', async () => {
    expect((await (await world()).call('tools/list')).result.tools!.map((t) => t.name)).not.toContain('preview_page');
    const t = (await (await world({ CSIDE: box([]) })).call('tools/list')).result.tools!.find((x) => x.name === 'preview_page')!;
    expect(t.annotations).toMatchObject({ readOnlyHint: true, openWorldHint: false });
  });

  it('plays the html on a phone, shoots it at the seconds asked, in order, and hands each frame back as a picture with an id', async () => {
    const sent: Sent[] = [];
    const w = await world({ CSIDE: box([DRAWN('a'), DRAWN('b'), DRAWN('c')], sent) });
    const r = (await w.tool('preview_page', { html: PAGE, assets: [{ name: 'app.js', base64: btoa('draw()') }], at: [12, 0.5, 4] })).result;
    expect(r.isError).toBeUndefined();
    const load = sent[0]!.loads[0]!;
    expect(load.viewport).toMatchObject({ width: 390, height: 844 });
    expect(sent[0]!.page).toContain('<canvas>');
    expect(sent[0]!.files).toEqual([{ name: 'app.js', base64: btoa('draw()'), type: 'text/javascript' }]);
    const seeks = load.steps.map((s) => /detail:\{t:([\d.]+)\}/.exec(String(s.eval))?.[1]).filter(Boolean);
    expect(seeks).toEqual(['0.5', '4', '12']);
    const c = r.content!;
    expect(c[0]!.text).toContain('Nothing was published');
    expect(c.filter((x) => x.type === 'image').map((x) => x.data)).toEqual([DRAWN('a'), DRAWN('b'), DRAWN('c')]);
    expect(c.filter((x) => x.text?.startsWith('cap_')).map((x) => x.text)).toEqual([
      expect.stringMatching(/^cap_[0-9a-z]{21}: at 0\.5 s, played 0\.5 s$/), expect.stringMatching(/: at 4 s, played 4\.0 s$/), expect.stringMatching(/: at 12 s, played 12\.0 s$/)]);
    // Nothing is published: no page row and no page files, only the frames held as captures.
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM pages').get()).toEqual({ n: 0 });
    expect([...w.kept.keys()].every((k) => k.startsWith('captures/p1/'))).toBe(true);
    expect([...w.kept.keys()]).toHaveLength(3);
  });

  it('says where a frame is one colour or the same as the one before, what it threw and reached for, and its slowest frame', async () => {
    const w = await world({ CSIDE: box([FLAT, DRAWN('a'), DRAWN('a')], [], { thrown: [['TypeError: scene is undefined', 'at index.html:9']] }) });
    const r = (await w.tool('preview_page', { html: PAGE })).result;
    const said = r.content!.filter((x) => x.type === 'text').map((x) => x.text).join('\n');
    expect(said).toMatch(/at 1\.5 s, played 1\.5 s: ONE COLOUR/);
    expect(said).toMatch(/at its end, played 20\.0 s: THE SAME as the frame before/);
    expect(said).toContain('It threw: TypeError: scene is undefined');
    expect(said).toContain('It reached for api.example.com');
    expect(said).not.toContain('look.tiffin.invalid');
    expect(said).toContain('slowest frames took 14.2 ms');
    // What ChatGPT's model reads where a tool's pictures do not reach it.
    expect(r.structuredContent).toMatchObject({ frames: [{ at: 1.5, blank: true }, { at: 6, blank: false, same_as_before: false }, { at: 999, same_as_before: true }], reached: ['api.example.com'], slowest_frame_ms: 14.2 });
  });

  it('drags a finger across it when asked, and shoots what that did', async () => {
    const sent: Sent[] = [];
    const w = await world({ CSIDE: box([DRAWN('a'), DRAWN('b')], sent) });
    const r = (await w.tool('preview_page', { html: PAGE, at: [3], touch: true })).result;
    expect(sent[0]!.loads[0]!.steps.some((s) => s.eval === DRAG)).toBe(true);
    expect(r.content!.some((x) => /after a finger dragged across it/.test(x.text ?? ''))).toBe(true);
  });

  it('plays a page of theirs already up, as it is kept, and no one else\'s', async () => {
    const sent: Sent[] = [];
    const w = await world({ CSIDE: box([DRAWN('a')], sent) });
    w.raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_1', 'p1', 'mine', 'Mine', 1, 1)").run();
    w.raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_2', 'p2', 'theirs', 'Theirs', 1, 1)").run();
    w.raw.prepare("INSERT INTO pages (id, track_id, made_by, title, made_at, updated_at) VALUES ('pg_aaaaaaaaaaaa', 'tr_1', 'p1', 'Mine', 1, 1)").run();
    w.raw.prepare("INSERT INTO pages (id, track_id, made_by, title, made_at, updated_at) VALUES ('pg_bbbbbbbbbbbb', 'tr_2', 'p2', 'Theirs', 1, 1)").run();
    await w.r2.put('pages/pg_aaaaaaaaaaaa/index.html', '<html><body>kept page</body></html>');
    await w.r2.put('pages/pg_aaaaaaaaaaaa/assets/lake.jpg', new Uint8Array([0xff, 0xd8]), { httpMetadata: { contentType: 'image/jpeg' } });
    expect((await w.tool('preview_page', { id: 'pg_aaaaaaaaaaaa', at: [2] })).result.isError).toBeUndefined();
    expect(sent[0]!.page).toContain('kept page');
    expect(sent[0]!.files.map((f) => f.name)).toEqual(['lake.jpg']);
    expect((await w.tool('preview_page', { id: 'pg_bbbbbbbbbbbb' })).result.isError).toBe(true);
    expect(sent).toHaveLength(1);
  });

  it('plays an upload and leaves it for publish_page', async () => {
    const sent: Sent[] = [];
    const w = await world({ CSIDE: box([DRAWN('a')], sent) });
    const up = (await w.tool('start_page_upload', { kind: 'html' })).result.content![0]!.text!;
    const id = /up_[0-9a-z]+/.exec(up)![0];
    await w.tool('append_page_chunk', { upload_id: id, index: 0, chunk: '<html><body>sent in pieces</body></html>' });
    expect((await w.tool('preview_page', { upload_id: id, at: [1] })).result.isError).toBeUndefined();
    expect(sent[0]!.page).toContain('sent in pieces');
    const pub = (await w.tool('publish_page', { upload_id: id, title: 'After the preview', subject: 'tests' })).result;
    // The upload is still there to publish (the stand-in box then holds the page to the gate; that is not this test's).
    expect(pub.content![0]!.text).not.toMatch(/no upload|upload is not whole/i);
  });

  it('says it is the browser, not the page, when the box does not answer', async () => {
    const w = await world({ CSIDE: box([], [], { status: 503 }) });
    const r = (await w.tool('preview_page', { html: PAGE })).result;
    expect(r.isError).toBe(true);
    expect(r.content![0]!.text).toMatch(/call preview_page again in a minute\. This is the browser, not a fault found in the page/);
  });

  it('shoots at most a few seconds, each 0 to 600, and the arrival, the settled page and the end when none are asked', () => {
    expect(secondsOf(undefined)).toEqual([...DEFAULT_AT]);
    expect(secondsOf([-1, 'x', 700, 3, 3])).toEqual([3, 600]);
    expect(secondsOf(Array.from({ length: 20 }, (_, i) => i))).toHaveLength(FRAMES_AT_MOST);
  });
});
